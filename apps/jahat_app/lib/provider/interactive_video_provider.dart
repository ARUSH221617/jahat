import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/timestamp_comment.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/services/api.dart';

@immutable
class InteractiveVideoState {
  final String? lessonId;
  final String? videoUrl;
  final int currentPositionSeconds;
  final int currentPositionMilliseconds;
  final int totalDurationSeconds;
  final int totalDurationMilliseconds;
  final List<VideoChapter> chapters;
  final List<InVideoQuiz> quizzes;
  final InVideoQuiz? activePromptQuiz;
  final Set<String> answeredQuizIds;
  final int totalEarnedXp;
  final InVideoQuizResult? lastQuizResult;
  final List<TimestampComment> comments;
  final bool isPlaying;
  final bool isLoading;
  final bool isLoadingComments;
  final double playbackSpeed;

  const InteractiveVideoState({
    this.lessonId,
    this.videoUrl,
    this.currentPositionSeconds = 0,
    this.currentPositionMilliseconds = 0,
    this.totalDurationSeconds = 0,
    this.totalDurationMilliseconds = 0,
    this.chapters = const [],
    this.quizzes = const [],
    this.activePromptQuiz,
    this.answeredQuizIds = const {},
    this.totalEarnedXp = 0,
    this.lastQuizResult,
    this.comments = const [],
    this.isPlaying = false,
    this.isLoading = false,
    this.isLoadingComments = false,
    this.playbackSpeed = 1.0,
  });

  /// Finds currently active chapter based on playback position.
  VideoChapter? get currentChapter {
    for (final chapter in chapters) {
      if (chapter.containsSeconds(currentPositionSeconds)) {
        return chapter;
      }
    }
    return chapters.isNotEmpty ? chapters.first : null;
  }

  /// Zero-based index of current chapter in [chapters].
  int get currentChapterIndex {
    final curr = currentChapter;
    if (curr == null) return -1;
    return chapters.indexOf(curr);
  }

  /// Progress ratio from 0.0 to 1.0.
  double get progressRatio => totalDurationSeconds > 0
      ? (currentPositionSeconds / totalDurationSeconds).clamp(0.0, 1.0)
      : 0.0;

  /// Progress percentage from 0.0 to 100.0.
  double get progressPercent => progressRatio * 100.0;

  /// Total XP awarded from in-video quizzes.
  int get totalQuizXpAwarded => totalEarnedXp;

  /// Checks if scrubbing to [targetSeconds] is allowed according to chapter restrictions.
  bool canSeekTo(int targetSeconds) {
    if (targetSeconds <= currentPositionSeconds) return true;
    for (final chapter in chapters) {
      if (!chapter.allowSkip &&
          currentPositionSeconds < chapter.startSeconds &&
          targetSeconds >= chapter.startSeconds) {
        return false;
      }
    }
    return true;
  }

  /// Filter comments close to [seconds] within [tolerance].
  List<TimestampComment> commentsAtTimestamp(
    int seconds, {
    int tolerance = 15,
  }) {
    return comments
        .where((c) => (c.timestampSeconds - seconds).abs() <= tolerance)
        .toList();
  }

  InteractiveVideoState copyWith({
    String? lessonId,
    String? videoUrl,
    int? currentPositionSeconds,
    int? currentPositionMilliseconds,
    int? totalDurationSeconds,
    int? totalDurationMilliseconds,
    List<VideoChapter>? chapters,
    List<InVideoQuiz>? quizzes,
    InVideoQuiz? activePromptQuiz,
    bool clearActivePrompt = false,
    Set<String>? answeredQuizIds,
    int? totalEarnedXp,
    InVideoQuizResult? lastQuizResult,
    List<TimestampComment>? comments,
    bool? isPlaying,
    bool? isLoading,
    bool? isLoadingComments,
    double? playbackSpeed,
  }) {
    return InteractiveVideoState(
      lessonId: lessonId ?? this.lessonId,
      videoUrl: videoUrl ?? this.videoUrl,
      currentPositionSeconds:
          currentPositionSeconds ?? this.currentPositionSeconds,
      currentPositionMilliseconds:
          currentPositionMilliseconds ?? this.currentPositionMilliseconds,
      totalDurationSeconds: totalDurationSeconds ?? this.totalDurationSeconds,
      totalDurationMilliseconds:
          totalDurationMilliseconds ?? this.totalDurationMilliseconds,
      chapters: chapters ?? this.chapters,
      quizzes: quizzes ?? this.quizzes,
      activePromptQuiz: clearActivePrompt
          ? null
          : (activePromptQuiz ?? this.activePromptQuiz),
      answeredQuizIds: answeredQuizIds ?? this.answeredQuizIds,
      totalEarnedXp: totalEarnedXp ?? this.totalEarnedXp,
      lastQuizResult: lastQuizResult ?? this.lastQuizResult,
      comments: comments ?? this.comments,
      isPlaying: isPlaying ?? this.isPlaying,
      isLoading: isLoading ?? this.isLoading,
      isLoadingComments: isLoadingComments ?? this.isLoadingComments,
      playbackSpeed: playbackSpeed ?? this.playbackSpeed,
    );
  }
}

class InteractiveVideoNotifier extends AppNotifier<InteractiveVideoState> {
  ApiService? _apiService;

  InteractiveVideoNotifier([this._apiService]);

  @override
  InteractiveVideoState build() {
    try {
      _apiService ??= ref.watch(apiServiceProvider);
    } catch (_) {}
    return const InteractiveVideoState();
  }

  ApiService get apiService =>
      _apiService ??
      (refOrNull != null
          ? ref.read(apiServiceProvider)
          : ApiService.forTesting());

  /// Initializes the video lesson and loads quizzes, chapters, and comments.
  Future<void> initLesson({
    required String lessonId,
    required String videoUrl,
    List<VideoChapter> chapters = const [],
    List<InVideoQuiz>? initialQuizzes,
    List<InVideoQuiz>? quizzes,
    List<TimestampComment>? initialComments,
  }) async {
    final effectiveQuizzes = initialQuizzes ?? quizzes ?? state.quizzes;
    state = state.copyWith(
      lessonId: lessonId,
      videoUrl: videoUrl,
      chapters: chapters,
      quizzes: effectiveQuizzes,
      comments: initialComments ?? state.comments,
      isLoading: true,
      isPlaying: true,
    );

    try {
      final quizzes = await apiService.examsApi.getLessonQuizzes(lessonId);
      state = state.copyWith(
        quizzes: quizzes.isNotEmpty ? quizzes : state.quizzes,
        isLoading: false,
      );
    } catch (_) {
      state = state.copyWith(isLoading: false);
    }

    await loadComments();
  }

  /// Sets chapters list.
  void setChapters(List<VideoChapter> chapters) {
    state = state.copyWith(chapters: chapters);
  }

  /// High precision millisecond timestamp update and quiz checkpoint triggering.
  void onPositionChangedPrecise({
    required int positionMs,
    required int durationMs,
  }) {
    final seconds = positionMs ~/ 1000;
    final totalDuration = durationMs ~/ 1000;
    state = state.copyWith(
      currentPositionMilliseconds: positionMs,
      currentPositionSeconds: seconds,
      totalDurationMilliseconds: durationMs,
      totalDurationSeconds: totalDuration,
    );

    if (state.activePromptQuiz != null) return;

    for (final quiz in state.quizzes) {
      if (!state.answeredQuizIds.contains(quiz.id)) {
        final matchesMs = quiz.isAtTimestampMs(
          currentMs: positionMs,
          toleranceMs: 1000,
        );
        final matchesSec = quiz.isAtTimestamp(
          currentSeconds: seconds,
          tolerance: quiz.triggerToleranceSeconds,
        );
        if (matchesMs || matchesSec) {
          // Pause video automatically when quiz checkpoint is hit
          state = state.copyWith(activePromptQuiz: quiz, isPlaying: false);
          break;
        }
      }
    }
  }

  /// High precision position update directly from VideoPlayerController.
  void onControllerPositionUpdate(Duration position, Duration totalDuration) {
    onPositionChangedPrecise(
      positionMs: position.inMilliseconds,
      durationMs: totalDuration.inMilliseconds,
    );
  }

  /// Second precision video playback tick.
  void onPositionChanged(int seconds, int totalDuration) {
    onPositionChangedPrecise(
      positionMs: seconds * 1000,
      durationMs: totalDuration * 1000,
    );
  }

  /// Seeks to a specific chapter start time if chapter scrubbing is allowed.
  bool seekToChapter(VideoChapter chapter) {
    return scrubToSeconds(chapter.startSeconds);
  }

  /// Alias for seekToChapter
  bool scrubToChapter(VideoChapter chapter) => seekToChapter(chapter);

  /// Checks if seeking to [targetSeconds] is allowed
  bool canSeekTo(int targetSeconds) => state.canSeekTo(targetSeconds);

  /// Chapter scrubbing with skip validation.
  bool scrubToSeconds(int seconds) {
    if (!state.canSeekTo(seconds)) {
      return false;
    }
    onPositionChanged(seconds, state.totalDurationSeconds);
    return true;
  }

  /// Millisecond precision scrubbing with skip validation.
  bool scrubToMilliseconds(int ms) {
    final sec = ms ~/ 1000;
    if (!state.canSeekTo(sec)) {
      return false;
    }
    onPositionChangedPrecise(
      positionMs: ms,
      durationMs: state.totalDurationMilliseconds > 0
          ? state.totalDurationMilliseconds
          : state.totalDurationSeconds * 1000,
    );
    return true;
  }

  /// Pauses video playback.
  void pausePlayback() {
    state = state.copyWith(isPlaying: false);
  }

  /// Pause alias
  void pause() => pausePlayback();

  /// Resumes video playback.
  void resumePlayback() {
    state = state.copyWith(isPlaying: true);
  }

  /// Resume alias
  void resume() => resumePlayback();

  /// Toggles video playback.
  void togglePlayback() {
    state = state.copyWith(isPlaying: !state.isPlaying);
  }

  /// Sets video playback speed multiplier.
  void setPlaybackSpeed(double speed) {
    state = state.copyWith(playbackSpeed: speed);
  }

  /// Submits student answer for the active in-video quiz checkpoint and computes XP reward.
  Future<InVideoQuizResult?> answerActiveQuiz(int optionIndex) async {
    final quiz = state.activePromptQuiz;
    if (quiz == null) return null;

    final isCorrect = quiz.isCorrect(optionIndex);
    final awardedXp = isCorrect ? quiz.xpReward : 0;

    try {
      await apiService.examsApi.submitQuiz(quiz.id, optionIndex);
    } catch (_) {}

    final updatedAnswered = Set<String>.from(state.answeredQuizIds)
      ..add(quiz.id);

    final result = InVideoQuizResult(
      quizId: quiz.id,
      selectedOptionIndex: optionIndex,
      isCorrect: isCorrect,
      awardedXp: awardedXp,
      explanation: quiz.explanation,
      timestamp: DateTime.now(),
    );

    state = state.copyWith(
      clearActivePrompt: true,
      answeredQuizIds: updatedAnswered,
      totalEarnedXp: state.totalEarnedXp + awardedXp,
      lastQuizResult: result,
    );

    return result;
  }

  /// Alias returning the quiz result directly
  Future<InVideoQuizResult?> answerActiveQuizWithResult(int optionIndex) =>
      answerActiveQuiz(optionIndex);

  /// Dismisses active quiz without submitting answer.
  void dismissActiveQuiz() {
    if (state.activePromptQuiz != null) {
      final updatedAnswered = Set<String>.from(state.answeredQuizIds)
        ..add(state.activePromptQuiz!.id);
      state = state.copyWith(
        clearActivePrompt: true,
        answeredQuizIds: updatedAnswered,
      );
    }
  }

  /// Fetches timestamped questions and comments from API.
  Future<void> loadComments() async {
    if (state.lessonId == null) return;
    state = state.copyWith(isLoadingComments: true);
    try {
      final rawList = await apiService.comments.getComments(
        targetType: 'LESSON',
        targetId: state.lessonId!,
      );
      final parsed = rawList
          .map((c) => TimestampComment.fromJson(c as Map<String, dynamic>))
          .toList();
      state = state.copyWith(
        comments: parsed.isNotEmpty ? parsed : state.comments,
        isLoadingComments: false,
      );
    } catch (_) {
      state = state.copyWith(isLoadingComments: false);
    }
  }

  /// Submits a student question pinned to the exact video timestamp.
  Future<TimestampComment?> submitTimestampedQuestion({
    required String content,
    required int timestampSeconds,
    String? parentId,
  }) async {
    if (state.lessonId == null) return null;

    final m = (timestampSeconds ~/ 60).toString().padLeft(2, '0');
    final s = (timestampSeconds % 60).toString().padLeft(2, '0');
    final formattedContent = 'زمان [$m:$s]: ${content.trim()}';

    TimestampComment? newComment;
    try {
      final res = await apiService.comments.createComment(
        targetType: 'LESSON',
        targetId: state.lessonId!,
        content: formattedContent,
        parentId: parentId,
      );

      newComment = TimestampComment(
        id:
            res['id']?.toString() ??
            'tc_${DateTime.now().millisecondsSinceEpoch}',
        lessonId: state.lessonId!,
        userId: res['userId']?.toString() ?? 'me',
        userName: res['userName']?.toString() ?? 'دانش‌آموز',
        timestampSeconds: timestampSeconds,
        content: content.trim(),
        createdAt: DateTime.now(),
        isQuestion: true,
        replyToId: parentId,
      );
    } catch (_) {
      newComment = TimestampComment(
        id: 'tc_${DateTime.now().millisecondsSinceEpoch}',
        lessonId: state.lessonId!,
        userId: 'me',
        userName: 'دانش‌آموز',
        timestampSeconds: timestampSeconds,
        content: content.trim(),
        createdAt: DateTime.now(),
        isQuestion: true,
        replyToId: parentId,
      );
    }

    state = state.copyWith(comments: [newComment, ...state.comments]);
    return newComment;
  }

  /// Alias for submitTimestampedQuestion
  Future<TimestampComment?> submitComment({
    required String content,
    required int timestampSeconds,
    String? parentId,
  }) => submitTimestampedQuestion(
    content: content,
    timestampSeconds: timestampSeconds,
    parentId: parentId,
  );

  /// Reports student progress to the backend telemetry endpoint.
  Future<void> syncProgress({bool completed = false}) async {
    if (state.lessonId == null || state.totalDurationSeconds == 0) return;

    final percent = state.progressPercent;
    try {
      await apiService.analytics.trackLessonProgress(
        lessonId: state.lessonId!,
        progressPercent: percent.clamp(0.0, 100.0),
        lastPositionSec: state.currentPositionSeconds,
        completed: completed || percent >= 95.0,
      );
    } catch (_) {}
  }
}

final interactiveVideoProvider =
    NotifierProvider<InteractiveVideoNotifier, InteractiveVideoState>(
      InteractiveVideoNotifier.new,
    );
