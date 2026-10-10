import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/timestamp_comment.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/provider/interactive_video_provider.dart';
import 'package:jahat/provider/offline_media_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/media/local_media_server.dart';
import 'package:jahat/utils/bidi.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/player/floating_video_watermark.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:video_player/video_player.dart';
import 'package:video_player_win/video_player_win.dart';

/// Interactive Educational Video Player Page with In-Video Quizzes and Chapter Scrubbing.
class InteractivePlayerPage extends ConsumerStatefulWidget {
  final String lessonId;
  final String? videoUrl;
  final int? startSeconds;
  final int? endSeconds;
  final String? courseId;
  final String? courseTitle;

  const InteractivePlayerPage({
    super.key,
    required this.lessonId,
    this.videoUrl,
    this.startSeconds,
    this.endSeconds,
    this.courseId,
    this.courseTitle,
  });

  @override
  ConsumerState<InteractivePlayerPage> createState() =>
      _InteractivePlayerPageState();
}

class _InteractivePlayerPageState extends ConsumerState<InteractivePlayerPage>
    with SingleTickerProviderStateMixin {
  final GlobalKey<RoadmapPetAgentState> _petAgentKey =
      GlobalKey<RoadmapPetAgentState>();
  VideoPlayerController? _videoController;
  bool _isVideoInitialized = false;
  Timer? _playbackTimer;
  int _currentSeconds = 0;
  final int _totalSeconds = 600; // Default lesson duration fallback
  bool _isPlaying = true;
  double _playbackSpeed = 1.0;
  bool _isQuizModalShowing = false;
  late TabController _tabController;
  bool _isOfflinePlayback = false;
  int _remainingLicenseDays = 7;
  bool _isLicenseExpired = false;

  static const List<double> _availableSpeeds = [0.75, 1.0, 1.25, 1.5, 2.0];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _currentSeconds = widget.startSeconds ?? 0;

    Future.microtask(() {
      _checkAndInitializeSource();
    });
  }

  Future<void> _checkAndInitializeSource() async {
    try {
      final offlineDao = DatabaseService().offlineMediaDao;
      final offlineMedia = await offlineDao.getByLessonId(widget.lessonId);

      if (offlineMedia != null &&
          offlineMedia.status == OfflineMediaStatus.completed) {
        if (!offlineMedia.isExpired) {
          _isOfflinePlayback = true;
          _remainingLicenseDays = offlineMedia.remainingLicenseDays;

          ref
              .read(interactiveVideoProvider.notifier)
              .initLesson(
                lessonId: widget.lessonId,
                videoUrl: offlineMedia.localPlaylistPath,
                chapters: offlineMedia.parsedChapters,
                initialQuizzes: offlineMedia.parsedQuizzes,
              );

          await LocalMediaServer().start();
          final loopbackUrl = LocalMediaServer().getPlaybackUrl(
            widget.lessonId,
          );
          await _initializePlayer(loopbackUrl);
          if (mounted) setState(() {});
          return;
        } else {
          _isLicenseExpired = true;
          if (mounted) setState(() {});
          _showLicenseExpiredDialog(offlineMedia);
          return;
        }
      }
    } catch (e) {
      debugPrint('[InteractivePlayerPage] Error inspecting offline media: $e');
    }

    ref
        .read(interactiveVideoProvider.notifier)
        .initLesson(
          lessonId: widget.lessonId,
          videoUrl: widget.videoUrl ?? '',
          chapters: const [],
        );
    if (widget.videoUrl != null && widget.videoUrl!.isNotEmpty) {
      _initializePlayer(widget.videoUrl!);
    } else {
      _startPlaybackSimulation();
    }
  }

  void _showLicenseExpiredDialog(OfflineMediaModel offlineMedia) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Row(
          children: [
            Icon(Icons.warning_amber_rounded, color: Colors.amber, size: 28),
            SizedBox(width: 8),
            Text(
              'انقضای مجوز آفلاین',
              style: TextStyle(
                fontFamily: 'IRANSans',
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
          ],
        ),
        content: const Text(
          'اعتبار ۷ روزه کلید رمزگشایی این ویدیو به پایان رسیده است. لطفاً جهت تمدید اعتبار و بازپخش، به اینترنت متصل شوید و دکمه زیر را لمس نمایید.',
          style: TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 13,
            color: Color(0xFF94A3B8),
            height: 1.5,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              context.pop();
            },
            child: const Text(
              'بازگشت',
              style: TextStyle(color: Colors.white70),
            ),
          ),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: JahatColors.accent,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(8),
              ),
            ),
            icon: const Icon(Icons.refresh_rounded, size: 18),
            label: const Text(
              'تمدید مجوز',
              style: TextStyle(fontFamily: 'IRANSans'),
            ),
            onPressed: () async {
              Navigator.of(ctx).pop();
              final success = await ref
                  .read(offlineMediaProvider.notifier)
                  .renewLicense(widget.lessonId);
              if (success && mounted) {
                _isLicenseExpired = false;
                await _checkAndInitializeSource();
              } else if (mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text(
                      'خطا در تمدید آنلاین مجوز. لطفاً اتصال اینترنت خود را بررسی نمایید.',
                      style: TextStyle(fontFamily: 'IRANSans'),
                    ),
                    backgroundColor: Colors.redAccent,
                  ),
                );
              }
            },
          ),
        ],
      ),
    );
  }

  Future<void> _initializePlayer(String url) async {
    try {
      if (!kIsWeb && Platform.isWindows) {
        try {
          WindowsVideoPlayer.registerWith();
        } catch (_) {}
      }

      final controller = VideoPlayerController.networkUrl(Uri.parse(url));
      await controller.initialize();
      if (!mounted) {
        controller.dispose();
        return;
      }
      _videoController = controller;
      _isVideoInitialized = true;
      _videoController!.addListener(_videoControllerListener);
      if (widget.startSeconds != null && widget.startSeconds! > 0) {
        await _videoController!.seekTo(Duration(seconds: widget.startSeconds!));
      }
      _videoController!.setPlaybackSpeed(_playbackSpeed);
      _videoController!.play();
      _playbackTimer?.cancel();
      if (mounted) setState(() {});
    } catch (e) {
      debugPrint(
        '[InteractivePlayerPage] Failed to init real video player: $e',
      );
    }
  }

  void _videoControllerListener() {
    if (!mounted || _videoController == null) return;
    final position = _videoController!.value.position;
    final duration = _videoController!.value.duration;
    final isPlaying = _videoController!.value.isPlaying;

    if (isPlaying != _isPlaying) {
      setState(() => _isPlaying = isPlaying);
    }

    _currentSeconds = position.inSeconds;
    ref
        .read(interactiveVideoProvider.notifier)
        .onPositionChangedPrecise(
          positionMs: position.inMilliseconds,
          durationMs: duration.inMilliseconds,
        );

    final activeQuiz = ref.read(interactiveVideoProvider).activePromptQuiz;
    if (activeQuiz != null && !_isQuizModalShowing) {
      _videoController?.pause();
      _pausePlayback();
      _showQuizModal(activeQuiz);
    }

    if (widget.endSeconds != null && position.inSeconds >= widget.endSeconds!) {
      _videoController?.pause();
      _pausePlayback();
    }
  }

  void _startPlaybackSimulation() {
    _playbackTimer?.cancel();
    _playbackTimer = Timer.periodic(
      Duration(milliseconds: (1000 / _playbackSpeed).round()),
      (timer) {
        if (_isPlaying && mounted) {
          setState(() {
            if (_currentSeconds < _totalSeconds) {
              _currentSeconds++;
              if (widget.endSeconds != null &&
                  _currentSeconds >= widget.endSeconds!) {
                _isPlaying = false;
              }
            } else {
              _isPlaying = false;
              ref
                  .read(interactiveVideoProvider.notifier)
                  .syncProgress(completed: true);
            }
          });

          ref
              .read(interactiveVideoProvider.notifier)
              .onPositionChangedPrecise(
                positionMs: _currentSeconds * 1000,
                durationMs: _totalSeconds * 1000,
              );

          final activeQuiz = ref
              .read(interactiveVideoProvider)
              .activePromptQuiz;
          if (activeQuiz != null && !_isQuizModalShowing) {
            _pausePlayback();
            _showQuizModal(activeQuiz);
          }
        }
      },
    );
  }

  void _pausePlayback() {
    if (_videoController != null && _isVideoInitialized) {
      _videoController!.pause();
    }
    if (_isPlaying) {
      setState(() => _isPlaying = false);
      ref.read(interactiveVideoProvider.notifier).pause();
    }
  }

  void _resumePlayback() {
    if (_videoController != null && _isVideoInitialized) {
      _videoController!.play();
    }
    if (!_isPlaying) {
      setState(() => _isPlaying = true);
      ref.read(interactiveVideoProvider.notifier).resume();
    }
  }

  void _seekTo(int seconds) {
    final notifier = ref.read(interactiveVideoProvider.notifier);
    final target = seconds.clamp(0, _totalSeconds);
    if (!notifier.canSeekTo(target)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'رد کردن بخش‌های قبلی این ویدیو مجاز نیست.',
            style: TextStyle(fontFamily: 'IRANSans'),
          ),
          duration: Duration(seconds: 2),
        ),
      );
      return;
    }

    if (_videoController != null && _isVideoInitialized) {
      _videoController!.seekTo(Duration(seconds: target));
    }

    setState(() {
      _currentSeconds = target;
    });
    notifier.onPositionChangedPrecise(
      positionMs: _currentSeconds * 1000,
      durationMs: _totalSeconds * 1000,
    );
  }

  void _jumpToChapter(VideoChapter chapter) {
    final notifier = ref.read(interactiveVideoProvider.notifier);
    if (!notifier.canSeekTo(chapter.startSeconds)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'این سرفصل قفل است و نمی‌توانید بخش قبلی را رد کنید.',
            style: TextStyle(fontFamily: 'IRANSans'),
          ),
          duration: Duration(seconds: 2),
        ),
      );
      return;
    }

    if (_videoController != null && _isVideoInitialized) {
      _videoController!.seekTo(Duration(seconds: chapter.startSeconds));
    }

    notifier.scrubToChapter(chapter);
    setState(() {
      _currentSeconds = chapter.startSeconds;
    });
    _resumePlayback();
  }

  @override
  void dispose() {
    if (_isOfflinePlayback) {
      LocalMediaServer().stop();
    }
    _videoController?.removeListener(_videoControllerListener);
    _videoController?.dispose();
    _playbackTimer?.cancel();
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final videoState = ref.watch(interactiveVideoProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final currentChapter = videoState.currentChapter;

    return MoodScope(
      mood: JahatMood.arena,
      child: Scaffold(
        backgroundColor: Colors.black,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          foregroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.arrow_back_rounded),
            onPressed: () => context.pop(),
          ),
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                currentChapter?.title ?? 'جلسه آموزشی',
                style: const TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: Colors.white,
                ),
              ),
              if (_isOfflinePlayback)
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.offline_pin_rounded,
                        color: Color(0xFF10B981),
                        size: 12,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'پخش آفلاین از حافظه دستگاه ($_remainingLicenseDays روز مانده)',
                        style: const TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 10,
                          color: Color(0xFF10B981),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          actions: [
            Container(
              margin: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
              decoration: BoxDecoration(
                color: JahatColors.accent.withValues(alpha: 0.2),
                borderRadius: BorderRadius.circular(JahatColors.radiusSm),
              ),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.bolt_rounded,
                    color: JahatColors.accent,
                    size: 16,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    '${videoState.totalQuizXpAwarded} XP',
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      color: JahatColors.accent,
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ),
            _buildDownloadActionButton(),
            IconButton(
              icon: const Icon(Icons.pets_rounded, color: JahatColors.accent),
              tooltip: 'گفتگو با جهت‌یار (معلم همراه)',
              onPressed: () => _petAgentKey.currentState?.startVoiceChat(),
            ),
            IconButton(
              icon: const Icon(Icons.speed_rounded, color: Colors.white),
              tooltip: 'سرعت پخش',
              onPressed: _showSpeedSelector,
            ),
            IconButton(
              icon: const Icon(Icons.help_outline_rounded, color: Colors.white),
              tooltip: 'پرسش جدید',
              onPressed: _showQuestionModal,
            ),
          ],
        ),
        body: SafeArea(
          child: Stack(
            children: [
              Column(
                children: [
                  // Video Canvas Viewport
                  Expanded(
                    flex: 5,
                    child: Container(
                      width: double.infinity,
                      color: const Color(0xFF0F172A),
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          if (_isVideoInitialized && _videoController != null)
                            Center(
                              child: AspectRatio(
                                aspectRatio:
                                    _videoController!.value.aspectRatio > 0
                                    ? _videoController!.value.aspectRatio
                                    : 16 / 9,
                                child: VideoPlayer(_videoController!),
                              ),
                            )
                          else if (_isLicenseExpired)
                            Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Icon(
                                  Icons.warning_amber_rounded,
                                  size: 64,
                                  color: Colors.amber,
                                ),
                                const SizedBox(height: 12),
                                const Text(
                                  'اعتبار مجوز پخش آفلاین به پایان رسیده است',
                                  style: TextStyle(
                                    fontFamily: 'IRANSans',
                                    color: Colors.white,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                ElevatedButton.icon(
                                  onPressed: _checkAndInitializeSource,
                                  icon: const Icon(Icons.refresh_rounded),
                                  label: const Text(
                                    'تلاش مجدد / تمدید',
                                    style: TextStyle(fontFamily: 'IRANSans'),
                                  ),
                                ),
                              ],
                            )
                          else
                            // Canvas Placeholder with play indicator
                            Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  _isPlaying
                                      ? Icons.ondemand_video_rounded
                                      : Icons.pause_circle_filled_rounded,
                                  size: 72,
                                  color: Colors.white.withValues(alpha: 0.8),
                                ),
                                const SizedBox(height: 12),
                                Text(
                                  currentChapter != null
                                      ? 'سرفصل: ${currentChapter.title}'
                                      : 'در حال پخش ویدیو آموزشی...',
                                  style: const TextStyle(
                                    fontFamily: 'IRANSans',
                                    color: Colors.white70,
                                    fontSize: 14,
                                  ),
                                ),
                              ],
                            ),

                          // Floating Dynamic Watermark (PRD FR-7)
                          const Positioned.fill(
                            child: FloatingVideoWatermark(
                              userId: 'جهت • دانش‌آموز',
                              opacity: 0.28,
                            ),
                          ),

                          // Center Play/Pause Tap Target
                          Positioned.fill(
                            child: GestureDetector(
                              behavior: HitTestBehavior.opaque,
                              onTap: () {
                                if (_isPlaying) {
                                  _pausePlayback();
                                } else {
                                  _resumePlayback();
                                }
                              },
                            ),
                          ),

                          // Speed Badge overlay
                          if (_playbackSpeed != 1.0)
                            Positioned(
                              top: 12,
                              right: 12,
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.black.withValues(alpha: 0.6),
                                  borderRadius: BorderRadius.circular(
                                    JahatColors.radiusSm,
                                  ),
                                ),
                                child: Text(
                                  '${_playbackSpeed}x',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ),

                          // Video Controls Bar
                          Positioned(
                            bottom: 0,
                            left: 0,
                            right: 0,
                            child: _buildVideoControlsBar(),
                          ),
                        ],
                      ),
                    ),
                  ),

                  // Horizontal Chapters Quick-Jump Bar
                  _buildHorizontalChaptersBar(
                    videoState.chapters,
                    currentChapter,
                  ),

                  // Tabs Section (Chapters & Timestamped Q&A)
                  Expanded(
                    flex: 6,
                    child: Container(
                      decoration: BoxDecoration(
                        color: isDark
                            ? JahatColors.backgroundDark
                            : JahatColors.background,
                        borderRadius: const BorderRadius.vertical(
                          top: Radius.circular(20),
                        ),
                      ),
                      child: Column(
                        children: [
                          _buildTabBar(isDark, videoState.comments.length),
                          Expanded(
                            child: TabBarView(
                              controller: _tabController,
                              children: [
                                _buildChaptersList(videoState.chapters, isDark),
                                _buildQnATab(videoState.comments, isDark),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),

              // Companion Pet Agent in Lesson Page (mini teacher & friend)
              RoadmapPetAgent(
                key: _petAgentKey,
                lessonId: widget.lessonId,
                lessonTitle: currentChapter?.title,
                bottom: 16,
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// Horizontal scrollable bar with chapter chips for rapid scrubbing.
  Widget _buildHorizontalChaptersBar(
    List<VideoChapter> chapters,
    VideoChapter? currentChapter,
  ) {
    if (chapters.isEmpty) return const SizedBox.shrink();

    return Container(
      height: 48,
      color: const Color(0xFF1E293B),
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        scrollDirection: Axis.horizontal,
        itemCount: chapters.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (context, index) {
          final chapter = chapters[index];
          final isCurrent =
              currentChapter?.id == chapter.id ||
              (_currentSeconds >= chapter.startSeconds &&
                  _currentSeconds <= chapter.endSeconds);
          final isCompleted = _currentSeconds > chapter.endSeconds;

          return InkWell(
            borderRadius: BorderRadius.circular(JahatColors.radiusPill),
            onTap: () => _jumpToChapter(chapter),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              decoration: BoxDecoration(
                color: isCurrent
                    ? JahatColors.primary
                    : (isCompleted
                          ? JahatColors.primary.withValues(alpha: 0.2)
                          : Colors.white10),
                borderRadius: BorderRadius.circular(JahatColors.radiusPill),
                border: Border.all(
                  color: isCurrent ? JahatColors.accent : Colors.transparent,
                  width: 1.2,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    isCompleted
                        ? Icons.check_circle_rounded
                        : (isCurrent
                              ? Icons.play_arrow_rounded
                              : Icons.circle_outlined),
                    size: 14,
                    color: isCurrent ? Colors.white : Colors.white70,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    chapter.title,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12,
                      fontWeight: isCurrent ? FontWeight.bold : FontWeight.w500,
                      color: isCurrent ? Colors.white : Colors.white70,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      _formatTime(chapter.startSeconds),
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 10,
                        color: isCurrent ? Colors.white70 : Colors.white38,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildVideoControlsBar() {
    final progress = _totalSeconds > 0
        ? (_currentSeconds / _totalSeconds)
        : 0.0;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      color: Colors.black.withValues(alpha: 0.75),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Scrub slider with thumb
          SliderTheme(
            data: SliderTheme.of(context).copyWith(
              trackHeight: 3.5,
              thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 6),
              overlayShape: const RoundSliderOverlayShape(overlayRadius: 12),
              activeTrackColor: JahatColors.primary,
              inactiveTrackColor: Colors.white24,
              thumbColor: JahatColors.accent,
            ),
            child: Slider(
              value: progress.clamp(0.0, 1.0),
              onChanged: (val) {
                _seekTo((val * _totalSeconds).round());
              },
            ),
          ),

          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              // Play/Pause, Rewind 10s, Forward 10s
              Row(
                children: [
                  IconButton(
                    icon: Icon(
                      _isPlaying
                          ? Icons.pause_rounded
                          : Icons.play_arrow_rounded,
                      color: Colors.white,
                      size: 28,
                    ),
                    onPressed: () {
                      if (_isPlaying) {
                        _pausePlayback();
                      } else {
                        _resumePlayback();
                      }
                    },
                  ),
                  IconButton(
                    icon: const Icon(
                      Icons.replay_10_rounded,
                      color: Colors.white70,
                    ),
                    tooltip: '۱۰ ثانیه به عقب',
                    onPressed: () => _seekTo(_currentSeconds - 10),
                  ),
                  IconButton(
                    icon: const Icon(
                      Icons.forward_10_rounded,
                      color: Colors.white70,
                    ),
                    tooltip: '۱۰ ثانیه به جلو',
                    onPressed: () => _seekTo(_currentSeconds + 10),
                  ),
                ],
              ),

              // Formatted LTR time
              Directionality(
                textDirection: TextDirection.ltr,
                child: Text(
                  '${_formatTime(_currentSeconds)} / ${_formatTime(_totalSeconds)}',
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildTabBar(bool isDark, int commentCount) {
    return Container(
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(
            color: isDark ? JahatColors.borderDark : JahatColors.border,
          ),
        ),
      ),
      child: TabBar(
        controller: _tabController,
        labelColor: JahatColors.primary,
        unselectedLabelColor: isDark
            ? JahatColors.mutedForegroundDark
            : JahatColors.mutedForeground,
        indicatorColor: JahatColors.primary,
        indicatorWeight: 2.5,
        tabs: [
          const Tab(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.format_list_bulleted_rounded, size: 18),
                SizedBox(width: 8),
                Text(
                  'سرفصل‌ها',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),
          Tab(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.question_answer_rounded, size: 18),
                const SizedBox(width: 8),
                Text(
                  'پرسش و پاسخ',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildChaptersList(List<VideoChapter> chapters, bool isDark) {
    if (chapters.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                Icons.video_library_outlined,
                size: 48,
                color: isDark ? Colors.white38 : Colors.black38,
              ),
              const SizedBox(height: 12),
              Text(
                'سرفصلی برای این ویدیو ثبت نشده است.',
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 13,
                  color: isDark
                      ? JahatColors.mutedForegroundDark
                      : JahatColors.mutedForeground,
                ),
              ),
            ],
          ),
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      itemCount: chapters.length,
      separatorBuilder: (_, _) => const SizedBox(height: 8),
      itemBuilder: (context, index) {
        final chapter = chapters[index];
        final isActive =
            _currentSeconds >= chapter.startSeconds &&
            _currentSeconds <= chapter.endSeconds;

        return Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(JahatColors.radiusMd),
            onTap: () => _jumpToChapter(chapter),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: isActive
                    ? JahatColors.primary.withValues(alpha: 0.1)
                    : (isDark ? JahatColors.cardDark : JahatColors.card),
                borderRadius: BorderRadius.circular(JahatColors.radiusMd),
                border: Border.all(
                  color: isActive
                      ? JahatColors.primary
                      : (isDark ? JahatColors.borderDark : JahatColors.border),
                  width: isActive ? 1.5 : 1.0,
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: isActive
                          ? JahatColors.primary
                          : (isDark ? Colors.white10 : Colors.black12),
                      shape: BoxShape.circle,
                    ),
                    child: Center(
                      child: Text(
                        '${index + 1}',
                        style: TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          color: isActive ? Colors.white : null,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              chapter.title,
                              style: TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 14,
                                fontWeight: isActive
                                    ? FontWeight.bold
                                    : FontWeight.w500,
                                color: isActive ? JahatColors.primary : null,
                              ),
                            ),
                            if (!chapter.allowSkip) ...[
                              const SizedBox(width: 6),
                              const Icon(
                                Icons.lock_rounded,
                                size: 14,
                                color: JahatColors.accent,
                              ),
                            ],
                          ],
                        ),
                        if (chapter.description != null) ...[
                          const SizedBox(height: 2),
                          Text(
                            chapter.description!,
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 12,
                              color: isDark
                                  ? JahatColors.mutedForegroundDark
                                  : JahatColors.mutedForeground,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      _formatTime(chapter.startSeconds),
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        color: isActive
                            ? JahatColors.primary
                            : JahatColors.mutedForeground,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildQnATab(List<TimestampComment> comments, bool isDark) {
    return Column(
      children: [
        // Pin question banner
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          color: JahatColors.primary.withValues(alpha: 0.05),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  const Icon(
                    Icons.push_pin_rounded,
                    color: JahatColors.primary,
                    size: 18,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    'لحظه فعلی: ${_formatTime(_currentSeconds)}',
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13,
                      fontWeight: FontWeight.bold,
                      color: JahatColors.primary,
                    ),
                  ),
                ],
              ),
              Wrap(
                spacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: () =>
                        _petAgentKey.currentState?.startVoiceChat(),
                    icon: const Icon(Icons.pets_rounded, size: 16),
                    label: const Text('از جهت‌یار بپرس'),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      textStyle: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                      ),
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: _showQuestionModal,
                    icon: const Icon(Icons.add_comment_rounded, size: 16),
                    label: const Text('ثبت پرسش'),
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      textStyle: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),

        // Comments list
        Expanded(
          child: comments.isEmpty
              ? Center(
                  child: Text(
                    'هنوز پرسشی برای این درس ثبت نشده است.',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13,
                      color: isDark
                          ? JahatColors.mutedForegroundDark
                          : JahatColors.mutedForeground,
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                  itemCount: comments.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, index) {
                    final c = comments[index];
                    return Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: isDark ? JahatColors.cardDark : JahatColors.card,
                        borderRadius: BorderRadius.circular(
                          JahatColors.radiusMd,
                        ),
                        border: Border.all(
                          color: isDark
                              ? JahatColors.borderDark
                              : JahatColors.border,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                c.userName,
                                style: const TextStyle(
                                  fontFamily: 'IRANSans',
                                  fontSize: 13,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              // Timestamp badge - tapping seeks video
                              InkWell(
                                borderRadius: BorderRadius.circular(
                                  JahatColors.radiusSm,
                                ),
                                onTap: () {
                                  _seekTo(c.timestampSeconds);
                                  _resumePlayback();
                                },
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                    vertical: 3,
                                  ),
                                  decoration: BoxDecoration(
                                    color: JahatColors.primary.withValues(
                                      alpha: 0.12,
                                    ),
                                    borderRadius: BorderRadius.circular(
                                      JahatColors.radiusSm,
                                    ),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(
                                        Icons.play_circle_fill_rounded,
                                        size: 13,
                                        color: JahatColors.primary,
                                      ),
                                      const SizedBox(width: 4),
                                      Directionality(
                                        textDirection: TextDirection.ltr,
                                        child: Text(
                                          c.formattedTimestamp,
                                          style: const TextStyle(
                                            fontFamily: 'IRANSans',
                                            fontSize: 11,
                                            fontWeight: FontWeight.bold,
                                            color: JahatColors.primary,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            c.content,
                            style: const TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 13,
                              height: 1.4,
                            ),
                          ),
                          if (c.replyText != null) ...[
                            const SizedBox(height: 8),
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: JahatColors.nodeCompleted.withValues(
                                  alpha: 0.08,
                                ),
                                borderRadius: BorderRadius.circular(
                                  JahatColors.radiusSm,
                                ),
                                border: Border.all(
                                  color: JahatColors.nodeCompleted.withValues(
                                    alpha: 0.3,
                                  ),
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      const Icon(
                                        Icons.verified_rounded,
                                        size: 14,
                                        color: JahatColors.nodeCompleted,
                                      ),
                                      const SizedBox(width: 4),
                                      Text(
                                        'پاسخ استاد${c.repliedByName != null ? ' (${c.repliedByName})' : ''}',
                                        style: const TextStyle(
                                          fontFamily: 'IRANSans',
                                          fontSize: 11,
                                          fontWeight: FontWeight.bold,
                                          color: JahatColors.nodeCompleted,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    c.replyText!,
                                    style: const TextStyle(
                                      fontFamily: 'IRANSans',
                                      fontSize: 12,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  void _showQuizModal(InVideoQuiz quiz) {
    _isQuizModalShowing = true;

    showModalBottomSheet(
      context: context,
      isDismissible: false,
      enableDrag: false,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (context) {
        int? selectedOption;
        bool? isCorrectResult;
        int awardedXp = 0;

        return StatefulBuilder(
          builder: (context, setModalState) {
            return Padding(
              padding: const EdgeInsets.all(24.0),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: const [
                          Icon(
                            Icons.bolt_rounded,
                            color: JahatColors.accent,
                            size: 24,
                          ),
                          SizedBox(width: 6),
                          Text(
                            'آزمونک تمرکز داخل ویدیو',
                            style: TextStyle(
                              fontFamily: 'IRANYekan',
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: JahatColors.accent.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          '+${quiz.xpReward} XP',
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 12,
                            fontWeight: FontWeight.bold,
                            color: JahatColors.accent,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Text(
                    quiz.questionText,
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 18),

                  // Option tiles
                  for (int i = 0; i < quiz.options.length; i++) ...[
                    Material(
                      color: Colors.transparent,
                      child: InkWell(
                        borderRadius: BorderRadius.circular(
                          JahatColors.radiusMd,
                        ),
                        onTap: isCorrectResult != null
                            ? null
                            : () {
                                HapticFeedback.mediumImpact();
                                setModalState(() => selectedOption = i);
                              },
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 12,
                          ),
                          decoration: BoxDecoration(
                            color: selectedOption == i
                                ? JahatColors.primary.withValues(alpha: 0.1)
                                : null,
                            borderRadius: BorderRadius.circular(
                              JahatColors.radiusMd,
                            ),
                            border: Border.all(
                              color: selectedOption == i
                                  ? JahatColors.primary
                                  : JahatColors.border,
                              width: 1.5,
                            ),
                          ),
                          child: Row(
                            children: [
                              Text(
                                '${i + 1}. ',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              Expanded(
                                child: Text(
                                  quiz.options[i],
                                  style: const TextStyle(
                                    fontFamily: 'IRANSans',
                                    fontSize: 14,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],

                  // Animated feedback banner with XP
                  if (isCorrectResult != null) ...[
                    const SizedBox(height: 8),
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 300),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: isCorrectResult!
                            ? JahatColors.nodeCompleted.withValues(alpha: 0.15)
                            : JahatColors.destructive.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(
                          JahatColors.radiusMd,
                        ),
                        border: Border.all(
                          color: isCorrectResult!
                              ? JahatColors.nodeCompleted
                              : JahatColors.destructive,
                        ),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            isCorrectResult!
                                ? Icons.check_circle_rounded
                                : Icons.cancel_rounded,
                            color: isCorrectResult!
                                ? JahatColors.nodeCompleted
                                : JahatColors.destructive,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              isCorrectResult!
                                  ? 'آفرین! پاسخ شما کاملاً درست بود (+$awardedXp XP)'
                                  : 'پاسخ نادرست بود. ویدیو را با دقت ادامه دهید.',
                              style: TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 13,
                                fontWeight: FontWeight.bold,
                                color: isCorrectResult!
                                    ? JahatColors.nodeCompleted
                                    : JahatColors.destructive,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],

                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed:
                          selectedOption == null || isCorrectResult != null
                          ? null
                          : () async {
                              final notifier = ref.read(
                                interactiveVideoProvider.notifier,
                              );
                              final result = await notifier
                                  .answerActiveQuizWithResult(selectedOption!);
                              if (result != null) {
                                setModalState(() {
                                  isCorrectResult = result.isCorrect;
                                  awardedXp = result.awardedXp;
                                });
                              }

                              // Auto-resume playback after animated visual feedback
                              await Future.delayed(
                                const Duration(milliseconds: 1200),
                              );
                              if (context.mounted) {
                                Navigator.pop(context);
                                _resumePlayback();
                              }
                            },
                      child: Text(
                        isCorrectResult == null
                            ? 'ثبت پاسخ'
                            : 'در حال ادامه...',
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    ).then((_) {
      _isQuizModalShowing = false;
    });
  }

  void _showQuestionModal() {
    final textController = TextEditingController();
    final pinnedSecond = _currentSeconds;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (context) {
        return Padding(
          padding: EdgeInsets.only(
            left: 24,
            right: 24,
            top: 24,
            bottom: MediaQuery.of(context).viewInsets.bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(
                    Icons.push_pin_rounded,
                    color: JahatColors.primary,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'پرسش در دقیقه ${_formatTime(pinnedSecond)}',
                    style: const TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              TextField(
                controller: textController,
                maxLines: 4,
                decoration: const InputDecoration(
                  hintText:
                      'سؤال یا ابهام خود در این لحظه از درس را بنویسید...',
                ),
              ),
              const SizedBox(height: 18),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () async {
                    final text = textController.text.trim();
                    if (text.isNotEmpty) {
                      await ref
                          .read(interactiveVideoProvider.notifier)
                          .submitComment(
                            content: text,
                            timestampSeconds: pinnedSecond,
                          );

                      try {
                        final api = ref.read(apiServiceProvider);
                        await api.comments.createComment(
                          targetType: 'LESSON',
                          targetId: widget.lessonId,
                          content: 'زمان [${_formatTime(pinnedSecond)}]: $text',
                        );
                      } catch (_) {}

                      if (context.mounted) {
                        Navigator.pop(context);
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text('پرسش شما با برچسب زمانی ثبت شد.'),
                          ),
                        );
                      }
                    }
                  },
                  icon: const Icon(Icons.send_rounded),
                  label: const Text('ارسال به استاد و پشتیبان'),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  void _showSpeedSelector() {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return Padding(
          padding: const EdgeInsets.symmetric(vertical: 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'سرعت پخش ویدیو',
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 12),
              for (final sp in _availableSpeeds) ...[
                ListTile(
                  leading: _playbackSpeed == sp
                      ? const Icon(
                          Icons.check_rounded,
                          color: JahatColors.primary,
                        )
                      : const SizedBox(width: 24),
                  title: Text(
                    '${sp}x ${sp == 1.0 ? "(عادی)" : ""}',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontWeight: _playbackSpeed == sp
                          ? FontWeight.bold
                          : FontWeight.normal,
                      color: _playbackSpeed == sp ? JahatColors.primary : null,
                    ),
                  ),
                  onTap: () {
                    setState(() {
                      _playbackSpeed = sp;
                    });
                    if (_videoController != null && _isVideoInitialized) {
                      _videoController!.setPlaybackSpeed(sp);
                    } else {
                      _startPlaybackSimulation();
                    }
                    ref
                        .read(interactiveVideoProvider.notifier)
                        .setPlaybackSpeed(sp);
                    Navigator.pop(context);
                  },
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  String _formatTime(int totalSec) {
    final minutes = (totalSec ~/ 60).toString().padLeft(2, '0');
    final seconds = (totalSec % 60).toString().padLeft(2, '0');
    return JahatBidi.formatTimecode('$minutes:$seconds');
  }

  Widget _buildDownloadActionButton() {
    final offlineState = ref.watch(offlineMediaProvider);
    final item = offlineState.getItem(widget.lessonId);
    final isDownloaded =
        item != null && item.status == OfflineMediaStatus.completed;
    final isDownloading = offlineState.isDownloading(widget.lessonId);
    final progress = offlineState.getProgress(widget.lessonId);

    if (isDownloading) {
      return Container(
        margin: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
        padding: const EdgeInsets.symmetric(horizontal: 8),
        alignment: Alignment.center,
        child: SizedBox(
          width: 22,
          height: 22,
          child: CircularProgressIndicator(
            value: progress > 0 ? progress : null,
            strokeWidth: 2.5,
            color: JahatColors.accent,
          ),
        ),
      );
    }

    if (isDownloaded) {
      return IconButton(
        icon: const Icon(Icons.download_done_rounded, color: Color(0xFF10B981)),
        tooltip: 'دانلود شده (مشاهده تنظیمات)',
        onPressed: () => _showDownloadedOptionsModal(item),
      );
    }

    return IconButton(
      icon: const Icon(Icons.file_download_outlined, color: Colors.white),
      tooltip: 'دانلود برای پخش آفلاین',
      onPressed: _startLessonDownload,
    );
  }

  void _startLessonDownload() {
    final videoState = ref.read(interactiveVideoProvider);
    final url = widget.videoUrl ?? videoState.videoUrl ?? '';
    if (url.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'آدرس ویدیو جهت دانلود در دسترس نیست.',
            style: TextStyle(fontFamily: 'IRANSans'),
          ),
          backgroundColor: Colors.orange,
        ),
      );
      return;
    }

    final currentChapter = videoState.currentChapter;
    ref
        .read(offlineMediaProvider.notifier)
        .startDownload(
          lessonId: widget.lessonId,
          courseId: widget.courseId ?? 'course_${widget.lessonId}',
          lessonTitle: currentChapter?.title ?? 'جلسه آموزشی',
          courseTitle: widget.courseTitle ?? 'دوره جامع آموزشی',
          hlsMasterUrl: url,
          assetId: widget.lessonId,
          durationSec: videoState.totalDurationSeconds > 0
              ? videoState.totalDurationSeconds
              : _totalSeconds,
          chapters: videoState.chapters,
          quizzes: videoState.quizzes,
        );

    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'دانلود ویدیو آغاز شد. می‌توانید پیشرفت را از بخش دانلودها مشاهده نمایید.',
          style: TextStyle(fontFamily: 'IRANSans'),
        ),
        backgroundColor: JahatColors.accent,
      ),
    );
  }

  void _showDownloadedOptionsModal(OfflineMediaModel item) {
    showModalBottomSheet(
      context: context,
      backgroundColor: const Color(0xFF1E293B),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Icon(
                    Icons.offline_pin_rounded,
                    color: Color(0xFF10B981),
                    size: 24,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      item.lessonTitle,
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                'حجم فایل: ${(item.totalBytes / (1024 * 1024)).toStringAsFixed(1)} مگابایت\nاعتبار کلید آفلاین: ${item.remainingLicenseDays} روز دیگر',
                style: const TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 13,
                  color: Color(0xFF94A3B8),
                  height: 1.6,
                ),
              ),
              const SizedBox(height: 20),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.redAccent.withValues(alpha: 0.2),
                  foregroundColor: Colors.redAccent,
                  elevation: 0,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                    side: const BorderSide(color: Colors.redAccent, width: 0.8),
                  ),
                ),
                icon: const Icon(Icons.delete_outline_rounded, size: 20),
                label: const Text(
                  'حذف دانلود از حافظه دستگاه',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.bold,
                  ),
                ),
                onPressed: () async {
                  Navigator.of(ctx).pop();
                  await ref
                      .read(offlineMediaProvider.notifier)
                      .deleteDownload(widget.lessonId);
                  setState(() {
                    _isOfflinePlayback = false;
                  });
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                          'فایل دانلود شده با موفقیت حذف شد.',
                          style: TextStyle(fontFamily: 'IRANSans'),
                        ),
                      ),
                    );
                  }
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}
