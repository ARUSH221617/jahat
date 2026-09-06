import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/provider/interactive_video_provider.dart';
import 'package:jahat/services/api.dart';

/// Interactive Educational Video Player Page with In-Video Quizzes and Chapter Scrubbing.
class InteractivePlayerPage extends ConsumerStatefulWidget {
  final String lessonId;
  final int? startSeconds;
  final int? endSeconds;

  const InteractivePlayerPage({
    super.key,
    required this.lessonId,
    this.startSeconds,
    this.endSeconds,
  });

  @override
  ConsumerState<InteractivePlayerPage> createState() =>
      _InteractivePlayerPageState();
}

class _InteractivePlayerPageState extends ConsumerState<InteractivePlayerPage> {
  Timer? _playbackTimer;
  int _currentSeconds = 0;
  final int _totalSeconds = 600; // 10 minutes default simulation/mock
  bool _isPlaying = true;
  double _playbackSpeed = 1.0;

  @override
  void initState() {
    super.initState();
    _currentSeconds = widget.startSeconds ?? 0;

    Future.microtask(() {
      ref.read(interactiveVideoProvider.notifier).initLesson(
            lessonId: widget.lessonId,
            videoUrl: 'https://sample-videos.com/video123.mp4',
            chapters: _getDefaultChapters(),
          );
    });

    _startPlaybackSimulation();
  }

  void _startPlaybackSimulation() {
    _playbackTimer?.cancel();
    _playbackTimer = Timer.periodic(
        Duration(milliseconds: (1000 / _playbackSpeed).round()), (timer) {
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
            .onPositionChanged(_currentSeconds, _totalSeconds);

        final activeQuiz = ref.read(interactiveVideoProvider).activePromptQuiz;
        if (activeQuiz != null) {
          _pausePlayback();
          _showQuizModal(activeQuiz);
        }
      }
    });
  }

  void _pausePlayback() {
    setState(() => _isPlaying = false);
  }

  void _resumePlayback() {
    setState(() => _isPlaying = true);
  }

  @override
  void dispose() {
    _playbackTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final videoState = ref.watch(interactiveVideoProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final currentChapter = videoState.currentChapter;

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        foregroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => context.pop(),
        ),
        title: Text(
          currentChapter?.title ?? 'جلسه آموزشی',
          style: const TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 16,
            fontWeight: FontWeight.bold,
            color: Colors.white,
          ),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.speed_rounded, color: Colors.white),
            onPressed: _showSpeedSelector,
          ),
          IconButton(
            icon: const Icon(Icons.help_outline_rounded, color: Colors.white),
            onPressed: _showQuestionModal,
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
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
                              ? 'بخش: ${currentChapter.title}'
                              : 'در حال پخش ویدیو آموزشی...',
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            color: Colors.white70,
                            fontSize: 14,
                          ),
                        ),
                      ],
                    ),

                    // Center Play/Pause Tap Target
                    Positioned.fill(
                      child: GestureDetector(
                        onTap: () {
                          if (_isPlaying) {
                            _pausePlayback();
                          } else {
                            _resumePlayback();
                          }
                        },
                      ),
                    ),

                    // Timestamp Markers on Video Bar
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

            // Chapters and Q&A Bottom Section
            Expanded(
              flex: 6,
              child: Container(
                decoration: BoxDecoration(
                  color: isDark
                      ? JahatColors.backgroundDark
                      : JahatColors.background,
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(20)),
                ),
                child: Column(
                  children: [
                    _buildTabsHeader(isDark),
                    Expanded(
                      child: _buildChaptersList(videoState.chapters, isDark),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildVideoControlsBar() {
    final progress =
        _totalSeconds > 0 ? (_currentSeconds / _totalSeconds) : 0.0;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      color: Colors.black.withValues(alpha: 0.7),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Segmented scrub progress bar
          SliderTheme(
            data: SliderTheme.of(context).copyWith(
              trackHeight: 4.0,
              thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 7),
              overlayShape: const RoundSliderOverlayShape(overlayRadius: 14),
              activeTrackColor: JahatColors.primary,
              inactiveTrackColor: Colors.white24,
              thumbColor: JahatColors.accent,
            ),
            child: Slider(
              value: progress.clamp(0.0, 1.0),
              onChanged: (val) {
                setState(() {
                  _currentSeconds = (val * _totalSeconds).round();
                });
                ref
                    .read(interactiveVideoProvider.notifier)
                    .onPositionChanged(_currentSeconds, _totalSeconds);
              },
            ),
          ),

          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              // Play/Pause & Skip Buttons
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
                    icon: const Icon(Icons.replay_10_rounded,
                        color: Colors.white70),
                    onPressed: () {
                      setState(() {
                        _currentSeconds =
                            (_currentSeconds - 10).clamp(0, _totalSeconds);
                      });
                    },
                  ),
                  IconButton(
                    icon: const Icon(Icons.forward_10_rounded,
                        color: Colors.white70),
                    onPressed: () {
                      setState(() {
                        _currentSeconds =
                            (_currentSeconds + 10).clamp(0, _totalSeconds);
                      });
                    },
                  ),
                ],
              ),

              // Formatted strictly LTR Time Label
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

  Widget _buildTabsHeader(bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(
            color: isDark ? JahatColors.borderDark : JahatColors.border,
          ),
        ),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          const Text(
            'سرفصل‌های این درس',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontSize: 16,
              fontWeight: FontWeight.bold,
            ),
          ),
          ElevatedButton.icon(
            onPressed: _showQuestionModal,
            icon: const Icon(Icons.edit_note_rounded, size: 18),
            label: const Text('پرسش در این لحظه'),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              textStyle: const TextStyle(fontFamily: 'IRANSans', fontSize: 12),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildChaptersList(List<VideoChapter> chapters, bool isDark) {
    final list = chapters.isNotEmpty ? chapters : _getDefaultChapters();

    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      itemCount: list.length,
      separatorBuilder: (_, __) => const SizedBox(height: 8),
      itemBuilder: (context, index) {
        final chapter = list[index];
        final isActive = _currentSeconds >= chapter.startSeconds &&
            _currentSeconds <= chapter.endSeconds;

        return Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(JahatColors.radiusMd),
            onTap: () {
              setState(() {
                _currentSeconds = chapter.startSeconds;
              });
              _resumePlayback();
            },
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
                        Text(
                          chapter.title,
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 14,
                            fontWeight:
                                isActive ? FontWeight.bold : FontWeight.w500,
                            color: isActive ? JahatColors.primary : null,
                          ),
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

  void _showQuizModal(InVideoQuiz quiz) {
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
                          Icon(Icons.bolt_rounded,
                              color: JahatColors.accent, size: 24),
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
                            horizontal: 8, vertical: 4),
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
                  const SizedBox(height: 20),

                  // Option tiles
                  for (int i = 0; i < quiz.options.length; i++) ...[
                    Material(
                      color: Colors.transparent,
                      child: InkWell(
                        borderRadius:
                            BorderRadius.circular(JahatColors.radiusMd),
                        onTap: isCorrectResult != null
                            ? null
                            : () {
                                HapticFeedback.mediumImpact();
                                setModalState(() => selectedOption = i);
                              },
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.symmetric(
                              horizontal: 16, vertical: 12),
                          decoration: BoxDecoration(
                            color: selectedOption == i
                                ? JahatColors.primary.withValues(alpha: 0.1)
                                : null,
                            borderRadius:
                                BorderRadius.circular(JahatColors.radiusMd),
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
                                    fontWeight: FontWeight.bold),
                              ),
                              Expanded(
                                child: Text(
                                  quiz.options[i],
                                  style: const TextStyle(
                                      fontFamily: 'IRANSans', fontSize: 14),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],

                  if (isCorrectResult != null) ...[
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: isCorrectResult!
                            ? JahatColors.nodeCompleted.withValues(alpha: 0.15)
                            : JahatColors.destructive.withValues(alpha: 0.15),
                        borderRadius:
                            BorderRadius.circular(JahatColors.radiusMd),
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
                                  ? 'آفرین! پاسخ شما کاملاً درست بود (+${quiz.xpReward} XP)'
                                  : 'پاسخ نادرست بود. ویدیوی درس را با دقت ادامه دهید.',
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

                  const SizedBox(height: 20),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: selectedOption == null
                          ? null
                          : () async {
                              if (isCorrectResult == null) {
                                final correct = await ref
                                    .read(interactiveVideoProvider.notifier)
                                    .answerActiveQuiz(selectedOption!);
                                setModalState(() {
                                  isCorrectResult = correct;
                                });
                                await Future.delayed(
                                    const Duration(milliseconds: 1400));
                                if (context.mounted) {
                                  Navigator.pop(context);
                                  _resumePlayback();
                                }
                              }
                            },
                      child: Text(
                          isCorrectResult == null ? 'ثبت پاسخ' : 'ادامه ویدیو'),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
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
                  const Icon(Icons.push_pin_rounded,
                      color: JahatColors.primary),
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
                    if (textController.text.trim().isNotEmpty) {
                      try {
                        final api = ref.read(apiServiceProvider);
                        await api.comments.createComment(
                          targetType: 'LESSON',
                          targetId: widget.lessonId,
                          content:
                              'زمان [${_formatTime(pinnedSecond)}]: ${textController.text.trim()}',
                        );
                      } catch (_) {}
                      if (context.mounted) {
                        Navigator.pop(context);
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text(
                                'پرسش شما ثبت شد و برای پشتیبان ارسال گردید.'),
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
        final speeds = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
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
              for (final sp in speeds) ...[
                ListTile(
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
                    _startPlaybackSimulation();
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
    return '$minutes:$seconds';
  }

  List<VideoChapter> _getDefaultChapters() {
    return const [
      VideoChapter(
        id: 'c1',
        title: 'مقدمه و یادآوری مفاهیم گذشته',
        startSeconds: 0,
        endSeconds: 120,
        description: 'مرور قواعد و الگوهای اولیه',
      ),
      VideoChapter(
        id: 'c2',
        title: 'تعریف فرمول و تکنیک‌های حل',
        startSeconds: 120,
        endSeconds: 320,
        description: 'روش‌های سریع حل معادلات',
      ),
      VideoChapter(
        id: 'c3',
        title: 'بررسی مثال‌های کاربردی و تیپ‌تست‌ها',
        startSeconds: 320,
        endSeconds: 500,
        description: 'حل ۳ نمونه سؤال امتحانی',
      ),
      VideoChapter(
        id: 'c4',
        title: 'جمع‌بندی و نکات کلیدی آزمون',
        startSeconds: 500,
        endSeconds: 600,
        description: 'مرور چکیده درس و حل تست پایانی',
      ),
    ];
  }
}
