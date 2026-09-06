import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/services/api.dart';

@immutable
class InteractiveVideoState {
  final String? lessonId;
  final String? videoUrl;
  final int currentPositionSeconds;
  final int totalDurationSeconds;
  final List<VideoChapter> chapters;
  final List<InVideoQuiz> quizzes;
  final InVideoQuiz? activePromptQuiz;
  final Set<String> answeredQuizIds;
  final bool isPlaying;
  final bool isLoading;

  const InteractiveVideoState({
    this.lessonId,
    this.videoUrl,
    this.currentPositionSeconds = 0,
    this.totalDurationSeconds = 0,
    this.chapters = const [],
    this.quizzes = const [],
    this.activePromptQuiz,
    this.answeredQuizIds = const {},
    this.isPlaying = false,
    this.isLoading = false,
  });

  VideoChapter? get currentChapter {
    for (final chapter in chapters) {
      if (currentPositionSeconds >= chapter.startSeconds &&
          currentPositionSeconds <= chapter.endSeconds) {
        return chapter;
      }
    }
    return chapters.isNotEmpty ? chapters.first : null;
  }

  InteractiveVideoState copyWith({
    String? lessonId,
    String? videoUrl,
    int? currentPositionSeconds,
    int? totalDurationSeconds,
    List<VideoChapter>? chapters,
    List<InVideoQuiz>? quizzes,
    InVideoQuiz? activePromptQuiz,
    bool clearActivePrompt = false,
    Set<String>? answeredQuizIds,
    bool? isPlaying,
    bool? isLoading,
  }) {
    return InteractiveVideoState(
      lessonId: lessonId ?? this.lessonId,
      videoUrl: videoUrl ?? this.videoUrl,
      currentPositionSeconds:
          currentPositionSeconds ?? this.currentPositionSeconds,
      totalDurationSeconds: totalDurationSeconds ?? this.totalDurationSeconds,
      chapters: chapters ?? this.chapters,
      quizzes: quizzes ?? this.quizzes,
      activePromptQuiz: clearActivePrompt
          ? null
          : (activePromptQuiz ?? this.activePromptQuiz),
      answeredQuizIds: answeredQuizIds ?? this.answeredQuizIds,
      isPlaying: isPlaying ?? this.isPlaying,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}

class InteractiveVideoNotifier extends StateNotifier<InteractiveVideoState> {
  final ApiService _apiService;

  InteractiveVideoNotifier(this._apiService)
      : super(const InteractiveVideoState());

  /// Initializes the video lesson and loads quizzes & chapters.
  Future<void> initLesson({
    required String lessonId,
    required String videoUrl,
    List<VideoChapter> chapters = const [],
  }) async {
    state = state.copyWith(
      lessonId: lessonId,
      videoUrl: videoUrl,
      chapters: chapters,
      isLoading: true,
    );

    try {
      final quizzes = await _apiService.examsApi.getLessonQuizzes(lessonId);
      state = state.copyWith(quizzes: quizzes, isLoading: false);
    } catch (_) {
      state = state.copyWith(isLoading: false);
    }
  }

  /// Listens to video playback tick and triggers in-video quiz if timestamp is reached.
  void onPositionChanged(int seconds, int totalDuration) {
    state = state.copyWith(
      currentPositionSeconds: seconds,
      totalDurationSeconds: totalDuration,
    );

    if (state.activePromptQuiz != null) return;

    for (final quiz in state.quizzes) {
      if (!state.answeredQuizIds.contains(quiz.id) &&
          (seconds - quiz.timestampSeconds).abs() <= 1) {
        state = state.copyWith(activePromptQuiz: quiz);
        break;
      }
    }
  }

  /// Submits student answer for the active in-video quiz checkpoint.
  Future<bool> answerActiveQuiz(int optionIndex) async {
    final quiz = state.activePromptQuiz;
    if (quiz == null) return false;

    final isCorrect = optionIndex == quiz.correctOptionIndex;
    try {
      await _apiService.examsApi.submitQuiz(quiz.id, optionIndex);
    } catch (_) {}

    final updatedAnswered = Set<String>.from(state.answeredQuizIds)
      ..add(quiz.id);
    state = state.copyWith(
      clearActivePrompt: true,
      answeredQuizIds: updatedAnswered,
    );

    return isCorrect;
  }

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

  /// Reports student progress to the backend telemetry endpoint.
  Future<void> syncProgress({bool completed = false}) async {
    if (state.lessonId == null || state.totalDurationSeconds == 0) return;

    final percent =
        (state.currentPositionSeconds / state.totalDurationSeconds) * 100.0;
    try {
      await _apiService.analytics.trackLessonProgress(
        lessonId: state.lessonId!,
        progressPercent: percent.clamp(0.0, 100.0),
        lastPositionSec: state.currentPositionSeconds,
        completed: completed || percent >= 95.0,
      );
    } catch (_) {}
  }
}

final interactiveVideoProvider =
    StateNotifierProvider<InteractiveVideoNotifier, InteractiveVideoState>(
        (ref) {
  final apiService = ref.watch(apiServiceProvider);
  return InteractiveVideoNotifier(apiService);
});
