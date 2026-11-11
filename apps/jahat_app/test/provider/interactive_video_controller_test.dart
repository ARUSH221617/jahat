import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/provider/interactive_video_provider.dart';

void main() {
  group('InteractiveVideoNotifier - Controller Sync & Quiz Checkpoints', () {
    test(
      'onControllerPositionUpdate updates millisecond and second positions',
      () {
        final container = ProviderContainer();
        addTearDown(container.dispose);

        final notifier = container.read(interactiveVideoProvider.notifier);
        notifier.initLesson(
          lessonId: 'lesson_math_1',
          videoUrl: 'https://cdn.jahat.ir/video/lesson1.m3u8',
        );

        notifier.onControllerPositionUpdate(
          const Duration(seconds: 42, milliseconds: 300),
          const Duration(minutes: 10),
        );

        final state = container.read(interactiveVideoProvider);
        expect(state.currentPositionSeconds, equals(42));
        expect(state.currentPositionMilliseconds, equals(42300));
        expect(state.totalDurationSeconds, equals(600));
        expect(state.totalDurationMilliseconds, equals(600000));
      },
    );

    test(
      'reaches in-video quiz timestamp and pauses playback automatically',
      () {
        final container = ProviderContainer();
        addTearDown(container.dispose);

        final quiz = const InVideoQuiz(
          id: 'quiz_checkpoint_1',
          lessonId: 'lesson_101',
          timestampSeconds: 50,
          questionText: 'آیا این قضیه اثبات شد؟',
          options: ['بله', 'خیر'],
          correctOptionIndex: 0,
          xpReward: 20,
        );

        final notifier = container.read(interactiveVideoProvider.notifier);
        notifier.initLesson(
          lessonId: 'lesson_101',
          videoUrl: 'https://cdn.jahat.ir/hls/101.m3u8',
          initialQuizzes: [quiz],
        );

        // Playback reaches 49s (not triggered yet)
        notifier.onControllerPositionUpdate(
          const Duration(seconds: 48),
          const Duration(seconds: 120),
        );
        expect(
          container.read(interactiveVideoProvider).activePromptQuiz,
          isNull,
        );

        // Playback reaches 50s (quiz timestamp)
        notifier.onControllerPositionUpdate(
          const Duration(seconds: 50),
          const Duration(seconds: 120),
        );

        final state = container.read(interactiveVideoProvider);
        expect(state.activePromptQuiz, isNotNull);
        expect(state.activePromptQuiz!.id, equals('quiz_checkpoint_1'));
        expect(state.isPlaying, isFalse); // Auto-paused
      },
    );

    test(
      'answering active quiz clears prompt and adds to answeredQuizIds',
      () async {
        final container = ProviderContainer();
        addTearDown(container.dispose);

        const quiz = InVideoQuiz(
          id: 'quiz_cp_2',
          lessonId: 'lesson_102',
          timestampSeconds: 30,
          questionText: 'پاسخ صحیح کدام است؟',
          options: ['گزینه ۱', 'گزینه ۲'],
          correctOptionIndex: 1,
          xpReward: 25,
        );

        final notifier = container.read(interactiveVideoProvider.notifier);
        await notifier.initLesson(
          lessonId: 'lesson_102',
          videoUrl: '',
          initialQuizzes: [quiz],
        );

        // Trigger quiz checkpoint
        notifier.onControllerPositionUpdate(
          const Duration(seconds: 30),
          const Duration(seconds: 90),
        );
        expect(
          container.read(interactiveVideoProvider).activePromptQuiz,
          isNotNull,
        );

        // Answer correctly (option index 1)
        final result = await notifier.answerActiveQuiz(1);
        expect(result, isNotNull);
        expect(result!.isCorrect, isTrue);
        expect(result.awardedXp, equals(25));

        final state = container.read(interactiveVideoProvider);
        expect(state.activePromptQuiz, isNull);
        expect(state.answeredQuizIds.contains('quiz_cp_2'), isTrue);
        expect(state.totalEarnedXp, equals(25));
      },
    );

    test('enforces chapter skip restrictions', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);

      final chapters = [
        const VideoChapter(
          id: 'ch_1',
          title: 'مقدمه',
          startSeconds: 0,
          endSeconds: 60,
          allowSkip: true,
        ),
        const VideoChapter(
          id: 'ch_2',
          title: 'حل تمرین مهم',
          startSeconds: 60,
          endSeconds: 150,
          allowSkip: false, // Cannot skip into
        ),
      ];

      final notifier = container.read(interactiveVideoProvider.notifier);
      notifier.initLesson(
        lessonId: 'lesson_1',
        videoUrl: '',
        chapters: chapters,
      );

      // Currently at second 10
      notifier.onControllerPositionUpdate(
        const Duration(seconds: 10),
        const Duration(seconds: 300),
      );

      // Trying to scrub forward past chapter 2 when not allowed
      final canSkip = notifier.canSeekTo(100);
      expect(canSkip, isFalse);

      // Trying to scrub backward is allowed
      expect(notifier.canSeekTo(5), isTrue);
    });
  });
}
