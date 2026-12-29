import 'dart:async';
import 'dart:io' show Directory, File, Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:dio/dio.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/timestamp_comment.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/models/video/video_quality.dart';
import 'package:jahat/provider/interactive_video_provider.dart';
import 'package:jahat/provider/offline_media_provider.dart';
import 'package:jahat/provider/pet_agent_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/media/local_media_server.dart';
import 'package:jahat/utils/bidi.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/gamification/arcade_surface.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/player/floating_video_watermark.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:jahat/pages/player/widgets/video_chapter_scrubber.dart';
import 'package:jahat/pages/player/widgets/video_comments_sheet.dart';
import 'package:jahat/pages/player/widgets/video_quiz_modal.dart';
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
  int _resolvedDurationSeconds = 600;
  bool _isLoadingStream = true;
  String? _streamErrorMessage;
  String? _lessonTitle;

  int get _effectiveTotalSeconds {
    final playerDur = _videoController?.value.duration.inSeconds ?? 0;
    if (playerDur > 0) return playerDur;
    return _resolvedDurationSeconds;
  }

  int get _totalSeconds => _effectiveTotalSeconds;

  bool _isPlaying = true;
  double _playbackSpeed = 1.0;
  bool _isQuizModalShowing = false;
  late TabController _tabController;
  bool _isOfflinePlayback = false;
  int _remainingLicenseDays = 7;
  bool _isLicenseExpired = false;

  static const List<double> _availableSpeeds = [0.75, 1.0, 1.25, 1.5, 2.0];

  List<VideoQuality> _availableQualities = [];
  VideoQuality? _selectedQuality;
  bool _isSwitchingQuality = false;
  bool _isFullscreen = false;

  /// Visibility state of the player controls overlay and bottom bar.
  bool _showControls = true;
  Timer? _controlsAutoHideTimer;

  /// Starts or restarts the auto-hide countdown for the player controls.
  void _startControlsAutoHideTimer({
    Duration duration = const Duration(seconds: 4),
  }) {
    _controlsAutoHideTimer?.cancel();
    if (!_isPlaying) return;
    _controlsAutoHideTimer = Timer(duration, () {
      if (mounted && _isPlaying) {
        setState(() => _showControls = false);
      }
    });
  }

  /// Cancels any scheduled controls auto-hide timer.
  void _cancelControlsAutoHideTimer() {
    _controlsAutoHideTimer?.cancel();
    _controlsAutoHideTimer = null;
  }

  /// Toggles visibility of the video player controls overlay.
  void _toggleControlsVisibility() {
    setState(() {
      _showControls = !_showControls;
    });
    if (_showControls) {
      if (_isPlaying) {
        _startControlsAutoHideTimer();
      }
    } else {
      _cancelControlsAutoHideTimer();
    }
  }

  void _triggerPetVoiceChat() {
    if (_petAgentKey.currentState != null) {
      _petAgentKey.currentState?.startVoiceChat();
    } else {
      ref.read(petAgentProvider.notifier).startVoiceChat();
    }
  }

  void _toggleFullscreen() {
    setState(() {
      _isFullscreen = !_isFullscreen;
      _showControls = true;
    });
    if (_isPlaying) {
      _startControlsAutoHideTimer();
    }

    if (_isFullscreen) {
      SystemChrome.setPreferredOrientations([
        DeviceOrientation.landscapeLeft,
        DeviceOrientation.landscapeRight,
      ]);
      SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    } else {
      SystemChrome.setPreferredOrientations([
        DeviceOrientation.portraitUp,
        DeviceOrientation.portraitDown,
        DeviceOrientation.landscapeLeft,
        DeviceOrientation.landscapeRight,
      ]);
      SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    }
  }

  @override
  void initState() {
    super.initState();
    _startControlsAutoHideTimer();
    _tabController = TabController(length: 2, vsync: this);
    _currentSeconds = widget.startSeconds ?? 0;

    Future.microtask(() {
      if (!mounted) return;
      ref.read(currentRoutePathProvider.notifier).state =
          '/player/${widget.lessonId}';
      ref
          .read(petAgentProvider.notifier)
          .setContext(lessonId: widget.lessonId, courseId: widget.courseId);
      _checkAndInitializeSource();
    });
  }

  Future<void> _checkAndInitializeSource() async {
    setState(() {
      _isLoadingStream = true;
      _streamErrorMessage = null;
    });

    if (!kIsWeb) {
      try {
        final offlineDao = DatabaseService().offlineMediaDao;
        final offlineMedia = await offlineDao.getByLessonId(widget.lessonId);

        if (offlineMedia != null &&
            offlineMedia.status == OfflineMediaStatus.completed) {
          final playlistFile = File(offlineMedia.localPlaylistPath);
          final folder = Directory(offlineMedia.localFolderPath);

          if (!await playlistFile.exists() || !await folder.exists()) {
            // Clean up stale database record
            await offlineDao.delete(widget.lessonId);
          } else if (!offlineMedia.isExpired) {
            _isOfflinePlayback = true;
            _remainingLicenseDays = offlineMedia.remainingLicenseDays;
            _lessonTitle = offlineMedia.lessonTitle;
            if (offlineMedia.durationSec > 0) {
              _resolvedDurationSeconds = offlineMedia.durationSec;
            }

            _availableQualities = [
              const VideoQuality(label: 'آفلاین', url: '', isAuto: true),
            ];
            _selectedQuality = _availableQualities.first;

            await ref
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
            _isLoadingStream = false;
            if (mounted) setState(() {});
            _showLicenseExpiredDialog(offlineMedia);
            return;
          }
        }
      } catch (e) {
        debugPrint(
          '[InteractivePlayerPage] Error inspecting offline media: $e',
        );
      }
    }

    if (widget.videoUrl != null && widget.videoUrl!.isNotEmpty) {
      var targetUrl = widget.videoUrl!;
      if (targetUrl.contains('mux.dev')) {
        targetUrl = '/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8';
      }
      final resolvedUrl = ApiEndpoints.resolveUrl(targetUrl);
      _availableQualities = [VideoQuality.auto(resolvedUrl)];
      _selectedQuality = _availableQualities.first;
      unawaited(_fetchAndPopulateQualities(resolvedUrl));

      await ref
          .read(interactiveVideoProvider.notifier)
          .initLesson(
            lessonId: widget.lessonId,
            videoUrl: resolvedUrl,
            chapters: const [],
          );
      await _initializePlayer(resolvedUrl);
      return;
    }

    // Resolve real video stream from backend API
    try {
      final apiService = ref.read(apiServiceProvider);
      final streamData = await apiService.coursesApi.getLessonStream(
        widget.lessonId,
      );

      var rawStreamUrl = streamData['streamUrl'] as String?;
      if (rawStreamUrl == null || rawStreamUrl.isEmpty) {
        throw Exception('آدرس پخش ویدیو از سرور دریافت نشد');
      }
      if (rawStreamUrl.contains('mux.dev')) {
        rawStreamUrl = '/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8';
      }
      final streamUrl = ApiEndpoints.resolveUrl(rawStreamUrl);

      List<String> knownResolutions = [];
      if (streamData['resolutions'] is List) {
        knownResolutions = (streamData['resolutions'] as List)
            .map((r) => r.toString())
            .toList();
      }

      _availableQualities = [VideoQuality.auto(streamUrl)];
      _selectedQuality = _availableQualities.first;
      unawaited(
        _fetchAndPopulateQualities(
          streamUrl,
          knownResolutions: knownResolutions,
        ),
      );

      final title = streamData['title'] as String?;
      if (title != null && title.isNotEmpty) {
        _lessonTitle = title;
      }

      final durSec = (streamData['durationSeconds'] is num)
          ? (streamData['durationSeconds'] as num).toInt()
          : 600;
      if (durSec > 0) {
        _resolvedDurationSeconds = durSec;
      }

      final savedPos = (streamData['savedPositionSeconds'] is num)
          ? (streamData['savedPositionSeconds'] as num).toInt()
          : 0;

      // Parse chapters
      List<VideoChapter> parsedChapters = [];
      if (streamData['chapters'] is List) {
        parsedChapters = (streamData['chapters'] as List)
            .map((c) => VideoChapter.fromJson(c as Map<String, dynamic>))
            .toList();
      }

      // Parse quizzes
      List<InVideoQuiz> parsedQuizzes = [];
      if (streamData['quizzes'] is List) {
        parsedQuizzes = (streamData['quizzes'] as List)
            .map((q) => InVideoQuiz.fromJson(q as Map<String, dynamic>))
            .toList();
      }

      await ref
          .read(interactiveVideoProvider.notifier)
          .initLesson(
            lessonId: widget.lessonId,
            videoUrl: streamUrl,
            chapters: parsedChapters,
            initialQuizzes: parsedQuizzes,
          );

      final targetSeek =
          (widget.startSeconds != null && widget.startSeconds! > 0)
          ? widget.startSeconds!
          : savedPos;

      await _initializePlayer(streamUrl, seekSeconds: targetSeek);
    } catch (e) {
      debugPrint(
        '[InteractivePlayerPage] Error loading video stream from API: $e',
      );
      if (mounted) {
        setState(() {
          _isLoadingStream = false;
          _streamErrorMessage = 'خطا در دریافت اطلاعات ویدیو از سرور. لطفاً اتصال اینترنت خود را بررسی نمایید.';
        });
      }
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

  Future<void> _initializePlayer(String rawUrl, {int? seekSeconds}) async {
    try {
      if (!kIsWeb && Platform.isWindows) {
        try {
          WindowsVideoPlayer.registerWith();
        } catch (_) {}
      }

      var targetUrl = rawUrl;
      if (targetUrl.contains('mux.dev')) {
        targetUrl = '/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8';
      }
      final url = ApiEndpoints.resolveUrl(targetUrl);
      final uri = Uri.tryParse(url);
      final isExplicitFile = uri != null && uri.scheme == 'file';
      final isLocalPath =
          !kIsWeb &&
          (isExplicitFile ||
              (!url.startsWith('http://') &&
                  !url.startsWith('https://') &&
                  File(url).existsSync()));

      final VideoPlayerController controller;
      if (isLocalPath) {
        final file = isExplicitFile ? File.fromUri(uri) : File(url);
        controller = VideoPlayerController.file(file);
      } else {
        final token = await AuthService.getToken();
        final headers = <String, String>{
          if (token != null && token.isNotEmpty)
            'Authorization': 'Bearer $token',
        };

        Uri finalUri = uri ?? Uri.parse(url);
        if (token != null &&
            token.isNotEmpty &&
            !finalUri.queryParameters.containsKey('token')) {
          final query = Map<String, String>.from(finalUri.queryParameters);
          query['token'] = token;
          finalUri = finalUri.replace(queryParameters: query);
        }

        // On Windows Desktop and Web, passing non-empty httpHeaders is avoided:
        // - Windows: triggers MyHttpByteStream which bypasses Media Foundation's native HLS handler.
        // - Web: triggers CORS preflight requests (or is ignored by HTML5 <video>).
        // Auth token is already attached to queryParameters above.
        final passHeaders = (kIsWeb || Platform.isWindows)
            ? const <String, String>{}
            : headers;

        controller = VideoPlayerController.networkUrl(
          finalUri,
          httpHeaders: passHeaders,
        );
      }

      await controller.initialize();
      if (!mounted) {
        unawaited(controller.dispose());
        return;
      }
      _videoController = controller;
      _isVideoInitialized = true;
      _videoController!.addListener(_videoControllerListener);
      final targetSeek = seekSeconds ?? widget.startSeconds;
      if (targetSeek != null && targetSeek > 0) {
        await _videoController!.seekTo(Duration(seconds: targetSeek));
      }
      await _videoController!.setPlaybackSpeed(_playbackSpeed);
      await _videoController!.play();
      _playbackTimer?.cancel();
      _startControlsAutoHideTimer();
      if (mounted) {
        setState(() {
          _isLoadingStream = false;
          _streamErrorMessage = null;
        });
      }
    } catch (e) {
      debugPrint(
        '[InteractivePlayerPage] Failed to init real video player: $e',
      );
      if (mounted) {
        setState(() {
          _isLoadingStream = false;
          _streamErrorMessage = 'خطا در بارگذاری پخش‌کننده ویدیو: $e';
        });
      }
    }
  }

  bool _hasSyncedCompletion = false;

  void _videoControllerListener() {
    if (!mounted || _videoController == null) return;
    if (_videoController!.value.hasError) {
      final err =
          _videoController!.value.errorDescription ?? 'Unknown playback error';
      debugPrint(
        '[InteractivePlayerPage] Video player encountered error: $err',
      );
      return;
    }
    final position = _videoController!.value.position;
    final duration = _videoController!.value.duration;
    final isPlaying = _videoController!.value.isPlaying;

    if (isPlaying != _isPlaying) {
      setState(() {
        _isPlaying = isPlaying;
        if (!isPlaying) {
          _showControls = true;
        }
      });
      if (isPlaying) {
        _startControlsAutoHideTimer();
      } else {
        _cancelControlsAutoHideTimer();
      }
    }

    _currentSeconds = position.inSeconds;
    ref
        .read(interactiveVideoProvider.notifier)
        .onPositionChangedPrecise(
          positionMs: position.inMilliseconds,
          durationMs: duration.inMilliseconds > 0
              ? duration.inMilliseconds
              : (_resolvedDurationSeconds * 1000),
        );

    if (!_hasSyncedCompletion &&
        duration.inMilliseconds > 0 &&
        position.inMilliseconds >= (duration.inMilliseconds * 0.95).round()) {
      _hasSyncedCompletion = true;
      ref.read(interactiveVideoProvider.notifier).syncProgress(completed: true);
    }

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
      setState(() {
        _isPlaying = false;
        _showControls = true;
      });
      _cancelControlsAutoHideTimer();
      ref.read(interactiveVideoProvider.notifier).pause();
    }
  }

  void _resumePlayback() {
    if (_videoController != null && _isVideoInitialized) {
      _videoController!.play();
    }
    if (!_isPlaying) {
      setState(() {
        _isPlaying = true;
        _showControls = true;
      });
      _startControlsAutoHideTimer();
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
    if (_isPlaying) {
      _startControlsAutoHideTimer();
    }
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
    _startControlsAutoHideTimer();
  }

  @override
  void dispose() {
    _cancelControlsAutoHideTimer();
    if (_isFullscreen) {
      SystemChrome.setPreferredOrientations([
        DeviceOrientation.portraitUp,
        DeviceOrientation.portraitDown,
        DeviceOrientation.landscapeLeft,
        DeviceOrientation.landscapeRight,
      ]);
      SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    }
    _videoController?.removeListener(_videoControllerListener);
    _videoController?.dispose();
    _videoController = null;
    _playbackTimer?.cancel();
    _tabController.dispose();
    if (_isOfflinePlayback) {
      LocalMediaServer().stop();
    }
    Future.microtask(() {
      try {
        ref
            .read(petAgentProvider.notifier)
            .setContext(lessonId: null, lessonTitle: null);
      } catch (_) {}
    });
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final videoState = ref.watch(interactiveVideoProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final currentChapter = videoState.currentChapter;
    final hasGlobalPet = ref.watch(hasGlobalPetAgentProvider);

    final currentUser = ref.watch(userProviderNotifier).userData;
    final viewerIdentifier = currentUser?.id != null
        ? '${currentUser!.id}'
        : (currentUser?.mobile.isNotEmpty == true
              ? currentUser!.mobile
              : 'جهت • دانش‌آموز');

    return PopScope(
      canPop: !_isFullscreen,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _isFullscreen) {
          _toggleFullscreen();
        } else if (didPop) {
          ref
              .read(petAgentProvider.notifier)
              .setContext(lessonId: null, lessonTitle: null);
        }
      },
      child: MoodScope(
        mood: JahatMood.study,
        child: Directionality(
          textDirection: TextDirection.rtl,
          child: Scaffold(
            backgroundColor: Colors.black,
            appBar: _isFullscreen
                ? null
                : AppBar(
                    backgroundColor: Colors.transparent,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    centerTitle: false,
                    titleSpacing: 0,
                    leading: IconButton(
                      icon: const Icon(Icons.arrow_forward_rounded),
                      tooltip: 'بازگشت',
                      onPressed: () {
                        ref
                            .read(petAgentProvider.notifier)
                            .setContext(lessonId: null, lessonTitle: null);
                        context.pop();
                      },
                    ),
                    title: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          currentChapter?.title ??
                              _lessonTitle ??
                              'جلسه آموزشی',
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 14,
                            fontWeight: FontWeight.bold,
                            color: Colors.white,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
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
                                  'پخش آفلاین ($_remainingLicenseDays روز)',
                                  style: const TextStyle(
                                    fontFamily: 'IRANSans',
                                    fontSize: 10,
                                    color: Color(0xFF10B981),
                                    fontWeight: FontWeight.w600,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                    actions: [
                      if (videoState.totalQuizXpAwarded > 0)
                        Container(
                          margin: const EdgeInsets.symmetric(
                            vertical: 10,
                            horizontal: 4,
                          ),
                          padding: const EdgeInsets.only(bottom: 2),
                          decoration: BoxDecoration(
                            color: const Color(0xFFD49B00),
                            borderRadius: BorderRadius.circular(
                              JahatColors.radiusPill,
                            ),
                          ),
                          child: Container(
                            decoration: BoxDecoration(
                              color: JahatColors.accent,
                              borderRadius: BorderRadius.circular(
                                JahatColors.radiusPill,
                              ),
                              border: Border.all(
                                color: const Color(0xFFFFDE4D),
                                width: 1.5,
                              ),
                            ),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 3,
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(
                                  Icons.bolt_rounded,
                                  color: JahatColors.foreground,
                                  size: 14,
                                ),
                                const SizedBox(width: 2),
                                Text(
                                  '${videoState.totalQuizXpAwarded} XP',
                                  style: const TextStyle(
                                    fontFamily: 'IRANYekan',
                                    color: JahatColors.foreground,
                                    fontSize: 11,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      IconButton(
                        icon: const Icon(Icons.support_agent_rounded, size: 20),
                        tooltip: 'گفتگو با جهت‌یار (معلم همراه)',
                        onPressed: () {
                          ref.read(petAgentProvider.notifier).startVoiceChat();
                        },
                      ),
                      _buildDownloadActionButton(),
                    ],
                  ),
            body: SafeArea(
              top: !_isFullscreen,
              bottom: !_isFullscreen,
              left: !_isFullscreen,
              right: !_isFullscreen,
              child: _isFullscreen
                  ? _buildVideoViewport(
                      isDark,
                      videoState,
                      currentChapter,
                      viewerIdentifier,
                    )
                  : Stack(
                      children: [
                        Column(
                          children: [
                            // Video Canvas Viewport
                            Expanded(
                              flex: 5,
                              child: _buildVideoViewport(
                                isDark,
                                videoState,
                                currentChapter,
                                viewerIdentifier,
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
                                    _buildTabBar(
                                      isDark,
                                      videoState.comments.length,
                                    ),
                                    Expanded(
                                      child: TabBarView(
                                        controller: _tabController,
                                        children: [
                                          _buildChaptersList(
                                            videoState.chapters,
                                            isDark,
                                          ),
                                          _buildQnATab(
                                            videoState.comments,
                                            isDark,
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),

                        // Companion Pet Agent in Lesson Page (rendered locally only if global overlay is not active)
                        if (!hasGlobalPet)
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
        ),
      ),
    );
  }

  Widget _buildVideoViewport(
    bool isDark,
    InteractiveVideoState videoState,
    VideoChapter? currentChapter,
    String viewerIdentifier,
  ) {
    return Container(
      width: double.infinity,
      color: const Color(0xFF0F172A),
      child: Stack(
        alignment: Alignment.center,
        children: [
          if (_isLoadingStream)
            Stack(
              alignment: Alignment.center,
              children: [
                const JahatSkeleton(
                  width: double.infinity,
                  height: double.infinity,
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 20,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.black87,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: const [
                      SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: JahatColors.primary,
                        ),
                      ),
                      SizedBox(width: 12),
                      Text(
                        'در حال بارگذاری ویدیو آموزشی...',
                        style: TextStyle(
                          fontFamily: 'IRANSans',
                          color: Colors.white,
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            )
          else if (_streamErrorMessage != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(
                    Icons.error_outline_rounded,
                    size: 56,
                    color: Colors.redAccent,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    _streamErrorMessage!,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      color: Colors.white,
                      fontSize: 13,
                      height: 1.5,
                    ),
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: JahatColors.primary,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                    onPressed: _checkAndInitializeSource,
                    icon: const Icon(Icons.refresh_rounded, size: 18),
                    label: const Text(
                      'تلاش مجدد',
                      style: TextStyle(fontFamily: 'IRANSans'),
                    ),
                  ),
                ],
              ),
            )
          else if (_isVideoInitialized && _videoController != null)
            Center(
              child: AspectRatio(
                aspectRatio: _videoController!.value.aspectRatio > 0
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
                      : (_lessonTitle != null
                            ? _lessonTitle!
                            : 'در حال پخش ویدیو آموزشی...'),
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    color: Colors.white70,
                    fontSize: 14,
                  ),
                ),
              ],
            ),

          // Floating Dynamic Watermark (PRD FR-7) — strictly hidden while loading or uninitialized/errored
          if (!_isLoadingStream &&
              _isVideoInitialized &&
              _videoController != null &&
              !_isSwitchingQuality &&
              _streamErrorMessage == null &&
              !_isLicenseExpired)
            Positioned.fill(
              child: FloatingVideoWatermark(
                userId: viewerIdentifier,
                sessionId: widget.lessonId,
                lessonId: widget.lessonId,
                opacity: 0.28,
              ),
            ),

          // Tap to toggle controls & Center Play/Pause button
          Positioned.fill(
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: _toggleControlsVisibility,
              child: Center(
                child: AnimatedOpacity(
                  opacity: _showControls ? 1.0 : 0.0,
                  duration: const Duration(milliseconds: 200),
                  child: IgnorePointer(
                    ignoring: !_showControls,
                    child: Material(
                      color: Colors.transparent,
                      child: InkWell(
                        onTap: () {
                          if (_isPlaying) {
                            _pausePlayback();
                          } else {
                            _resumePlayback();
                          }
                        },
                        borderRadius: BorderRadius.circular(40),
                        child: Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: Colors.black.withValues(alpha: 0.5),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            _isPlaying
                                ? Icons.pause_rounded
                                : Icons.play_arrow_rounded,
                            size: 44,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),

          // Quality switching overlay indicator
          if (_isSwitchingQuality)
            Positioned.fill(
              child: Container(
                color: Colors.black54,
                child: Center(
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 20,
                      vertical: 12,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.black87,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: JahatColors.primary,
                          ),
                        ),
                        SizedBox(width: 12),
                        Text(
                          'در حال تغییر کیفیت ویدیو...',
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            color: Colors.white,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),

          // Fullscreen Top Back button (animated with controls auto-hide)
          if (_isFullscreen)
            Positioned(
              top: 12,
              left: 12,
              child: AnimatedOpacity(
                opacity: _showControls ? 1.0 : 0.0,
                duration: const Duration(milliseconds: 200),
                child: IgnorePointer(
                  ignoring: !_showControls,
                  child: IconButton(
                    icon: Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.55),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.arrow_back_rounded,
                        color: Colors.white,
                        size: 20,
                      ),
                    ),
                    tooltip: 'خروج از تمام‌صفحه',
                    onPressed: _toggleFullscreen,
                  ),
                ),
              ),
            ),

          // Speed Badge overlay (animated with controls auto-hide)
          if (_playbackSpeed != 1.0)
            Positioned(
              top: 12,
              right: 12,
              child: AnimatedOpacity(
                opacity: _showControls ? 1.0 : 0.0,
                duration: const Duration(milliseconds: 200),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.6),
                    borderRadius: BorderRadius.circular(JahatColors.radiusSm),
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
            ),

          // Video Controls Bar (Smooth Animated Slide & Fade Auto-Hide)
          Positioned(
            bottom: 0,
            left: 0,
            right: 0,
            child: AnimatedSlide(
              offset: _showControls ? Offset.zero : const Offset(0, 1.0),
              duration: const Duration(milliseconds: 250),
              curve: Curves.easeInOutCubic,
              child: AnimatedOpacity(
                opacity: _showControls ? 1.0 : 0.0,
                duration: const Duration(milliseconds: 200),
                curve: Curves.easeInOut,
                child: IgnorePointer(
                  ignoring: !_showControls,
                  child: _buildVideoControlsBar(),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Horizontal scrollable bar with chapter chips for rapid scrubbing.
  Widget _buildHorizontalChaptersBar(
    List<VideoChapter> chapters,
    VideoChapter? currentChapter,
  ) {
    return VideoChapterScrubber(
      chapters: chapters,
      currentChapter: currentChapter,
      currentSeconds: _currentSeconds,
      onChapterTap: _jumpToChapter,
      formatTime: _formatTime,
    );
  }

  Widget _buildVideoControlsBar() {
    final progress = _totalSeconds > 0
        ? (_currentSeconds / _totalSeconds)
        : 0.0;

    return Directionality(
      textDirection: TextDirection.ltr,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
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
                onChangeStart: (_) => _cancelControlsAutoHideTimer(),
                onChangeEnd: (_) {
                  if (_isPlaying) _startControlsAutoHideTimer();
                },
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
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      icon: Icon(
                        _isPlaying
                            ? Icons.pause_rounded
                            : Icons.play_arrow_rounded,
                        color: Colors.white,
                        size: 26,
                      ),
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(
                        minWidth: 34,
                        minHeight: 34,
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
                        size: 20,
                      ),
                      tooltip: '۱۰ ثانیه به عقب',
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(
                        minWidth: 30,
                        minHeight: 30,
                      ),
                      onPressed: () => _seekTo(_currentSeconds - 10),
                    ),
                    IconButton(
                      icon: const Icon(
                        Icons.forward_10_rounded,
                        color: Colors.white70,
                        size: 20,
                      ),
                      tooltip: '۱۰ ثانیه به جلو',
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(
                        minWidth: 30,
                        minHeight: 30,
                      ),
                      onPressed: () => _seekTo(_currentSeconds + 10),
                    ),
                  ],
                ),

                // Formatted LTR time and Fullscreen Toggle Button
                Flexible(
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      Flexible(
                        child: Text(
                          '${_formatTime(_currentSeconds)} / ${_formatTime(_totalSeconds)}',
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w500,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 4),
                      IconButton(
                        icon: const Icon(
                          Icons.tune_rounded,
                          color: Colors.white,
                          size: 18,
                        ),
                        tooltip: 'کیفیت ویدیو',
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(
                          minWidth: 30,
                          minHeight: 30,
                        ),
                        onPressed: _showQualitySelector,
                      ),
                      IconButton(
                        icon: const Icon(
                          Icons.speed_rounded,
                          color: Colors.white,
                          size: 18,
                        ),
                        tooltip: 'سرعت پخش',
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(
                          minWidth: 30,
                          minHeight: 30,
                        ),
                        onPressed: _showSpeedSelector,
                      ),
                      IconButton(
                        icon: Icon(
                          _isFullscreen
                              ? Icons.fullscreen_exit_rounded
                              : Icons.fullscreen_rounded,
                          color: Colors.white,
                          size: 22,
                        ),
                        tooltip: _isFullscreen
                            ? 'خروج از تمام‌صفحه'
                            : 'تمام‌صفحه',
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(
                          minWidth: 30,
                          minHeight: 30,
                        ),
                        onPressed: _toggleFullscreen,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTabBar(bool isDark, int commentCount) {
    return Container(
      margin: const EdgeInsets.fromLTRB(12, 10, 12, 6),
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: ArcadeTokens.wellFill(isDark),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: ArcadeTokens.wellBorder(isDark), width: 1.5),
      ),
      child: TabBar(
        controller: _tabController,
        dividerColor: Colors.transparent,
        indicatorSize: TabBarIndicatorSize.tab,
        indicator: BoxDecoration(
          color: isDark ? JahatColors.cardDark : Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: ArcadeTokens.cardBorder(isDark),
            width: 1.5,
          ),
          boxShadow: [
            BoxShadow(
              color: ArcadeTokens.cardLip(isDark),
              offset: const Offset(0, 2),
            ),
          ],
        ),
        labelColor: JahatColors.primary,
        unselectedLabelColor: isDark
            ? JahatColors.mutedForegroundDark
            : JahatColors.mutedForeground,
        tabs: [
          const Tab(
            height: 40,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.format_list_bulleted_rounded, size: 18),
                SizedBox(width: 8),
                Text(
                  'سرفصل‌ها',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
          ),
          const Tab(
            height: 40,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.question_answer_rounded, size: 18),
                SizedBox(width: 8),
                Text(
                  'پرسش و پاسخ',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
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
    return VideoChaptersListView(
      chapters: chapters,
      currentSeconds: _currentSeconds,
      isDark: isDark,
      onChapterTap: _jumpToChapter,
      formatTime: _formatTime,
    );
  }

  Widget _buildQnATab(List<TimestampComment> comments, bool isDark) {
    return VideoCommentsTab(
      comments: comments,
      isDark: isDark,
      onAskQuestion: _showQuestionModal,
      onOpenPetAgent: _triggerPetVoiceChat,
      onJumpToTimestamp: (sec) {
        _seekTo(sec);
        _resumePlayback();
      },
      formatTime: _formatTime,
    );
  }

  void _showQuizModal(InVideoQuiz quiz) {
    _isQuizModalShowing = true;
    showVideoQuizModal(
      context: context,
      quiz: quiz,
      onAnswerSubmitted: (option) => ref
          .read(interactiveVideoProvider.notifier)
          .answerActiveQuizWithResult(option),
      onPlaybackResume: _resumePlayback,
    ).then((_) {
      _isQuizModalShowing = false;
    });
  }

  void _showQuestionModal() {
    showAskQuestionModal(
      context: context,
      currentSeconds: _currentSeconds,
      formatTime: _formatTime,
      onSubmit: (text, pinnedSecond) async {
        await ref
            .read(interactiveVideoProvider.notifier)
            .submitComment(content: text, timestampSeconds: pinnedSecond);

        try {
          final api = ref.read(apiServiceProvider);
          await api.comments.createComment(
            targetType: 'LESSON',
            targetId: widget.lessonId,
            content: 'زمان [${_formatTime(pinnedSecond)}]: $text',
          );
        } catch (_) {}
      },
    );
  }

  void _showSpeedSelector() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    _cancelControlsAutoHideTimer();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      barrierColor: Colors.black.withValues(alpha: 0.5),
      elevation: 0,
      builder: (ctx) {
        return SafeArea(
          child: Directionality(
            textDirection: TextDirection.rtl,
            child: Container(
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF1E293B) : Colors.white,
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(28),
                ),
                border: Border(
                  top: BorderSide(
                    color: isDark
                        ? Colors.white.withValues(alpha: 0.1)
                        : Colors.black.withValues(alpha: 0.08),
                    width: 1,
                  ),
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.3),
                    blurRadius: 24,
                    offset: const Offset(0, -4),
                  ),
                ],
              ),
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // iOS Grabber / Drag handle
                  Center(
                    child: Container(
                      width: 36,
                      height: 5,
                      margin: const EdgeInsets.only(top: 10, bottom: 14),
                      decoration: BoxDecoration(
                        color: isDark ? Colors.white24 : Colors.black26,
                        borderRadius: BorderRadius.circular(2.5),
                      ),
                    ),
                  ),
                  // iOS Header
                  Row(
                    children: [
                      Container(
                        width: 38,
                        height: 38,
                        decoration: BoxDecoration(
                          color: JahatColors.primary.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(
                          Icons.speed_rounded,
                          color: JahatColors.primary,
                          size: 20,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'سرعت پخش ویدیو',
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                                color: isDark
                                    ? Colors.white
                                    : const Color(0xFF0F172A),
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              'تنظیم سرعت دلخواه برای مشاهده روان‌تر محتوا',
                              style: TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 11,
                                color: isDark
                                    ? const Color(0xFF94A3B8)
                                    : const Color(0xFF64748B),
                              ),
                            ),
                          ],
                        ),
                      ),
                      Container(
                        width: 30,
                        height: 30,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: isDark
                              ? Colors.white.withValues(alpha: 0.08)
                              : Colors.black.withValues(alpha: 0.05),
                        ),
                        child: IconButton(
                          padding: EdgeInsets.zero,
                          icon: Icon(
                            Icons.close_rounded,
                            size: 18,
                            color: isDark ? Colors.white70 : Colors.black54,
                          ),
                          onPressed: () => Navigator.of(ctx).pop(),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  // iOS Inset Grouped Container
                  Container(
                    decoration: BoxDecoration(
                      color: isDark
                          ? const Color(0xFF0F172A)
                          : const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: isDark
                            ? Colors.white.withValues(alpha: 0.08)
                            : Colors.black.withValues(alpha: 0.06),
                      ),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        for (int i = 0; i < _availableSpeeds.length; i++) ...[
                          if (i > 0)
                            Divider(
                              height: 1,
                              indent: 16,
                              endIndent: 16,
                              color: isDark
                                  ? Colors.white.withValues(alpha: 0.06)
                                  : Colors.black.withValues(alpha: 0.06),
                            ),
                          _buildSpeedOptionRow(
                            ctx: ctx,
                            speed: _availableSpeeds[i],
                            isSelected: _playbackSpeed == _availableSpeeds[i],
                            isDark: isDark,
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                ],
              ),
            ),
          ),
        );
      },
    ).then((_) {
      if (mounted && _isPlaying) {
        _startControlsAutoHideTimer();
      }
    });
  }

  Widget _buildSpeedOptionRow({
    required BuildContext ctx,
    required double speed,
    required bool isSelected,
    required bool isDark,
  }) {
    return Material(
      color: isSelected
          ? (isDark
                ? JahatColors.primary.withValues(alpha: 0.12)
                : JahatColors.primary.withValues(alpha: 0.08))
          : Colors.transparent,
      child: InkWell(
        onTap: () {
          HapticFeedback.selectionClick();
          setState(() {
            _playbackSpeed = speed;
          });
          if (_videoController != null && _isVideoInitialized) {
            _videoController!.setPlaybackSpeed(speed);
          } else {
            _startPlaybackSimulation();
          }
          ref.read(interactiveVideoProvider.notifier).setPlaybackSpeed(speed);
          Navigator.of(ctx).pop();
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Row(
            children: [
              // Speed Label
              Expanded(
                child: Row(
                  children: [
                    Text(
                      '${speed}x',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 14,
                        fontWeight: isSelected
                            ? FontWeight.bold
                            : FontWeight.w500,
                        color: isSelected
                            ? JahatColors.primary
                            : (isDark ? Colors.white : const Color(0xFF0F172A)),
                      ),
                    ),
                    if (speed == 1.0) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? JahatColors.primary.withValues(alpha: 0.2)
                              : (isDark
                                    ? Colors.white10
                                    : Colors.black.withValues(alpha: 0.06)),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          'عادی',
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: isSelected
                                ? JahatColors.primary
                                : (isDark
                                      ? Colors.white70
                                      : const Color(0xFF64748B)),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              // Checkmark indicator
              if (isSelected)
                const Icon(
                  Icons.check_rounded,
                  color: JahatColors.primary,
                  size: 20,
                ),
            ],
          ),
        ),
      ),
    );
  }

  void _showQualitySelector() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    _cancelControlsAutoHideTimer();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      barrierColor: Colors.black.withValues(alpha: 0.5),
      elevation: 0,
      builder: (ctx) {
        return SafeArea(
          child: Directionality(
            textDirection: TextDirection.rtl,
            child: Container(
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF1E293B) : Colors.white,
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(28),
                ),
                border: Border(
                  top: BorderSide(
                    color: isDark
                        ? Colors.white.withValues(alpha: 0.1)
                        : Colors.black.withValues(alpha: 0.08),
                    width: 1,
                  ),
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.3),
                    blurRadius: 24,
                    offset: const Offset(0, -4),
                  ),
                ],
              ),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.of(ctx).size.height * 0.85,
                ),
                child: SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // iOS Grabber / Drag handle
                      Center(
                        child: Container(
                          width: 36,
                          height: 5,
                          margin: const EdgeInsets.only(top: 10, bottom: 14),
                          decoration: BoxDecoration(
                            color: isDark ? Colors.white24 : Colors.black26,
                            borderRadius: BorderRadius.circular(2.5),
                          ),
                        ),
                      ),
                      // iOS Header
                      Row(
                        children: [
                          Container(
                            width: 38,
                            height: 38,
                            decoration: BoxDecoration(
                              color: JahatColors.primary.withValues(
                                alpha: 0.12,
                              ),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: const Icon(
                              Icons.tune_rounded,
                              color: JahatColors.primary,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'کیفیت پخش ویدیو',
                                  style: TextStyle(
                                    fontFamily: 'IRANYekan',
                                    fontSize: 16,
                                    fontWeight: FontWeight.bold,
                                    color: isDark
                                        ? Colors.white
                                        : const Color(0xFF0F172A),
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  'انتخاب کیفیت برای پخش روان‌تر یا کاهش مصرف اینترنت',
                                  style: TextStyle(
                                    fontFamily: 'IRANSans',
                                    fontSize: 11,
                                    color: isDark
                                        ? const Color(0xFF94A3B8)
                                        : const Color(0xFF64748B),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Container(
                            width: 30,
                            height: 30,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: isDark
                                  ? Colors.white.withValues(alpha: 0.08)
                                  : Colors.black.withValues(alpha: 0.05),
                            ),
                            child: IconButton(
                              padding: EdgeInsets.zero,
                              icon: Icon(
                                Icons.close_rounded,
                                size: 18,
                                color: isDark ? Colors.white70 : Colors.black54,
                              ),
                              onPressed: () => Navigator.of(ctx).pop(),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      if (_isOfflinePlayback)
                        Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: const Color(0xFF10B981)
                                .withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: const Color(0xFF10B981)
                                  .withValues(alpha: 0.3),
                            ),
                          ),
                          child: Row(
                            children: [
                              const Icon(
                                Icons.offline_pin_rounded,
                                color: Color(0xFF10B981),
                                size: 22,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  'این ویدیو از حافظه محلی دستگاه پخش می‌شود و کیفیت آن بر اساس نسخه دانلود شده ثابت است.',
                                  style: TextStyle(
                                    fontFamily: 'IRANSans',
                                    fontSize: 12,
                                    color: isDark
                                        ? Colors.white70
                                        : const Color(0xFF1E293B),
                                    height: 1.4,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        )
                      else
                        Container(
                          decoration: BoxDecoration(
                            color: isDark
                                ? const Color(0xFF0F172A)
                                : const Color(0xFFF8FAFC),
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(
                              color: isDark
                                  ? Colors.white.withValues(alpha: 0.08)
                                  : Colors.black.withValues(alpha: 0.06),
                            ),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              for (
                                int i = 0;
                                i < _availableQualities.length;
                                i++
                              ) ...[
                                if (i > 0)
                                  Divider(
                                    height: 1,
                                    indent: 16,
                                    endIndent: 16,
                                    color: isDark
                                        ? Colors.white.withValues(alpha: 0.06)
                                        : Colors.black.withValues(alpha: 0.06),
                                  ),
                                _buildQualityOptionRow(
                                  ctx: ctx,
                                  q: _availableQualities[i],
                                  isSelected:
                                      _selectedQuality ==
                                      _availableQualities[i],
                                  isDark: isDark,
                                ),
                              ],
                            ],
                          ),
                        ),
                      const SizedBox(height: 24),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    ).then((_) {
      if (mounted && _isPlaying) {
        _startControlsAutoHideTimer();
      }
    });
  }

  Widget _buildQualityOptionRow({
    required BuildContext ctx,
    required VideoQuality q,
    required bool isSelected,
    required bool isDark,
  }) {
    return Material(
      color: isSelected
          ? (isDark
                ? JahatColors.primary.withValues(alpha: 0.12)
                : JahatColors.primary.withValues(alpha: 0.08))
          : Colors.transparent,
      child: InkWell(
        onTap: () {
          HapticFeedback.selectionClick();
          Navigator.of(ctx).pop();
          _switchQuality(q);
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
          child: Row(
            children: [
              // Title, Badge, Description
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Flexible(
                          child: Text(
                            q.label,
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 14,
                              fontWeight: isSelected
                                  ? FontWeight.bold
                                  : FontWeight.w500,
                              color: isSelected
                                  ? JahatColors.primary
                                  : (isDark
                                        ? Colors.white
                                        : const Color(0xFF0F172A)),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: isSelected
                                ? JahatColors.primary.withValues(alpha: 0.2)
                                : (isDark
                                      ? Colors.white10
                                      : Colors.black.withValues(alpha: 0.06)),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            q.badgeText,
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              color: isSelected
                                  ? JahatColors.primary
                                  : (isDark
                                        ? Colors.white70
                                        : const Color(0xFF64748B)),
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (q.description.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        q.description,
                        style: TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 11,
                          color: isSelected
                              ? JahatColors.primary.withValues(alpha: 0.8)
                              : (isDark
                                    ? const Color(0xFF94A3B8)
                                    : const Color(0xFF64748B)),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              // Checkmark indicator
              if (isSelected)
                const Icon(
                  Icons.check_rounded,
                  color: JahatColors.primary,
                  size: 20,
                ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _switchQuality(VideoQuality quality) async {
    if (_selectedQuality == quality) return;
    if (_isOfflinePlayback) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('در حالت آفلاین، امکان تغییر کیفیت ویدیو وجود ندارد.'),
          duration: Duration(seconds: 2),
        ),
      );
      return;
    }

    final prevQuality = _selectedQuality;
    final currentPos =
        _videoController?.value.position ?? Duration(seconds: _currentSeconds);
    final wasPlaying = _isPlaying;

    setState(() {
      _selectedQuality = quality;
      _isSwitchingQuality = true;
    });

    try {
      final oldController = _videoController;
      oldController?.removeListener(_videoControllerListener);
      _videoController = null;
      await oldController?.dispose();

      final targetUrl = ApiEndpoints.resolveUrl(quality.url);
      final token = await AuthService.getToken();
      final headers = <String, String>{
        if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
      };
      Uri qualityUri = Uri.parse(targetUrl);
      if (token != null &&
          token.isNotEmpty &&
          !qualityUri.queryParameters.containsKey('token')) {
        final query = Map<String, String>.from(qualityUri.queryParameters);
        query['token'] = token;
        qualityUri = qualityUri.replace(queryParameters: query);
      }

      final passHeaders = (kIsWeb || Platform.isWindows)
          ? const <String, String>{}
          : headers;

      final newController = VideoPlayerController.networkUrl(
        qualityUri,
        httpHeaders: passHeaders,
      );

      await newController.initialize();
      if (!mounted) {
        unawaited(newController.dispose());
        return;
      }

      _videoController = newController;
      _isVideoInitialized = true;
      _videoController!.addListener(_videoControllerListener);
      await _videoController!.seekTo(currentPos);
      await _videoController!.setPlaybackSpeed(_playbackSpeed);

      if (wasPlaying) {
        await _videoController!.play();
      }

      setState(() {
        _isSwitchingQuality = false;
      });

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'کیفیت پخش ویدیو به «${quality.label}» تغییر یافت.',
              style: const TextStyle(fontFamily: 'IRANSans'),
            ),
            duration: const Duration(seconds: 2),
            backgroundColor: JahatColors.primary,
          ),
        );
      }
    } catch (e) {
      debugPrint('[InteractivePlayerPage] Failed to switch video quality: $e');
      setState(() {
        _selectedQuality = prevQuality;
        _isSwitchingQuality = false;
      });

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'خطا در تغییر کیفیت ویدیو: $e',
              style: const TextStyle(fontFamily: 'IRANSans'),
            ),
            backgroundColor: Colors.redAccent,
          ),
        );
      }

      if (prevQuality != null) {
        await _initializePlayer(
          prevQuality.url,
          seekSeconds: currentPos.inSeconds,
        );
      }
    }
  }

  Future<void> _fetchAndPopulateQualities(
    String masterUrl, {
    List<String>? knownResolutions,
  }) async {
    if (_isOfflinePlayback) return;

    if (!masterUrl.contains('.m3u8')) {
      if (mounted) {
        setState(() {
          _availableQualities = [
            VideoQuality.auto(masterUrl, label: 'کیفیت اصلی (پیش‌فرض)'),
          ];
          _selectedQuality = _availableQualities.first;
        });
      }
      return;
    }

    try {
      final dio = createAppDio();
      final response = await dio.get<String>(
        masterUrl,
        options: Options(
          responseType: ResponseType.plain,
          receiveTimeout: const Duration(seconds: 4),
          sendTimeout: const Duration(seconds: 4),
        ),
      );
      final content = response.data ?? '';
      final parsed = VideoQuality.parseHlsMasterPlaylist(content, masterUrl);
      if (parsed.length > 1 && mounted) {
        setState(() {
          _availableQualities = parsed;
          if (_selectedQuality == null || _selectedQuality!.isAuto) {
            _selectedQuality = parsed.first;
          }
        });
        return;
      }
    } catch (e) {
      debugPrint(
        '[InteractivePlayerPage] Failed to fetch HLS master manifest for qualities: $e',
      );
    }

    // Fallback when manifest fetch is restricted or non-standard
    if (mounted) {
      final fallbacks = VideoQuality.generateFallbackQualities(
        masterUrl,
        knownResolutions: knownResolutions,
      );
      setState(() {
        _availableQualities = fallbacks;
        if (_selectedQuality == null || _selectedQuality!.isAuto) {
          _selectedQuality = fallbacks.first;
        }
      });
    }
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
    final rawUrl = widget.videoUrl ?? videoState.videoUrl ?? '';
    var targetUrl = rawUrl;
    if (targetUrl.contains('mux.dev')) {
      targetUrl = '/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8';
    }
    final url = ApiEndpoints.resolveUrl(targetUrl);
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
          lessonTitle: currentChapter?.title ?? _lessonTitle ?? 'جلسه آموزشی',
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
    final isDark = Theme.of(context).brightness == Brightness.dark;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      barrierColor: Colors.black.withValues(alpha: 0.5),
      elevation: 0,
      builder: (ctx) => SafeArea(
        child: Directionality(
          textDirection: TextDirection.rtl,
          child: Container(
            decoration: BoxDecoration(
              color: isDark ? const Color(0xFF1E293B) : Colors.white,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(28),
              ),
              border: Border(
                top: BorderSide(
                  color: isDark
                      ? Colors.white.withValues(alpha: 0.1)
                      : Colors.black.withValues(alpha: 0.08),
                  width: 1,
                ),
              ),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.3),
                  blurRadius: 24,
                  offset: const Offset(0, -4),
                ),
              ],
            ),
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // iOS Grabber / Drag handle
                Center(
                  child: Container(
                    width: 36,
                    height: 5,
                    margin: const EdgeInsets.only(top: 10, bottom: 14),
                    decoration: BoxDecoration(
                      color: isDark ? Colors.white24 : Colors.black26,
                      borderRadius: BorderRadius.circular(2.5),
                    ),
                  ),
                ),
                // iOS Header
                Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: const Color(0xFF10B981).withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.offline_pin_rounded,
                        color: Color(0xFF10B981),
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.lessonTitle,
                            style: TextStyle(
                              fontFamily: 'IRANYekan',
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                              color: isDark
                                  ? Colors.white
                                  : const Color(0xFF0F172A),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'مدیریت فایل و مجوز پخش آفلاین',
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 11,
                              color: isDark
                                  ? const Color(0xFF94A3B8)
                                  : const Color(0xFF64748B),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      width: 30,
                      height: 30,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: isDark
                            ? Colors.white.withValues(alpha: 0.08)
                            : Colors.black.withValues(alpha: 0.05),
                      ),
                      child: IconButton(
                        padding: EdgeInsets.zero,
                        icon: Icon(
                          Icons.close_rounded,
                          size: 18,
                          color: isDark ? Colors.white70 : Colors.black54,
                        ),
                        onPressed: () => Navigator.of(ctx).pop(),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                // iOS Inset Info Card
                Container(
                  decoration: BoxDecoration(
                    color: isDark
                        ? const Color(0xFF0F172A)
                        : const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(
                      color: isDark
                          ? Colors.white.withValues(alpha: 0.08)
                          : Colors.black.withValues(alpha: 0.06),
                    ),
                  ),
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'حجم فایل روی حافظه:',
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 13,
                              color: isDark
                                  ? const Color(0xFF94A3B8)
                                  : const Color(0xFF64748B),
                            ),
                          ),
                          Text(
                            '${(item.totalBytes / (1024 * 1024)).toStringAsFixed(1)} مگابایت',
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 13,
                              fontWeight: FontWeight.bold,
                              color: isDark
                                  ? Colors.white
                                  : const Color(0xFF0F172A),
                            ),
                          ),
                        ],
                      ),
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        child: Divider(
                          height: 1,
                          color: isDark
                              ? Colors.white.withValues(alpha: 0.06)
                              : Colors.black.withValues(alpha: 0.06),
                        ),
                      ),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'اعتبار کلید لایسنس آفلاین:',
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 13,
                              color: isDark
                                  ? const Color(0xFF94A3B8)
                                  : const Color(0xFF64748B),
                            ),
                          ),
                          Text(
                            '${item.remainingLicenseDays} روز دیگر',
                            style: const TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 13,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFF10B981),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                SizedBox(
                  height: 48,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.redAccent.withValues(alpha: 0.15),
                      foregroundColor: Colors.redAccent,
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                        side: BorderSide(
                          color: Colors.redAccent.withValues(alpha: 0.4),
                          width: 1,
                        ),
                      ),
                    ),
                    icon: const Icon(Icons.delete_outline_rounded, size: 20),
                    label: const Text(
                      'حذف دانلود از حافظه دستگاه',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    onPressed: () async {
                      Navigator.of(ctx).pop();
                      await HapticFeedback.mediumImpact();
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
                ),
                const SizedBox(height: 24),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
