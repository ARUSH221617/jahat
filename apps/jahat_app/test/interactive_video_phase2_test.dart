import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/timestamp_comment.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/models/video/video_quality.dart';
import 'package:jahat/provider/interactive_video_provider.dart';

void main() {
  group('Phase 2 - VideoChapter Model Tests', () {
    const chapter1 = VideoChapter(
      id: 'c1',
      title: 'مقدمه مبحث',
      startSeconds: 0,
      endSeconds: 120,
      allowSkip: true,
      description: 'توضیحات فصل اول',
    );

    const chapter2 = VideoChapter(
      id: 'c2',
      title: 'حل تمرین کلیدی',
      startSeconds: 120,
      endSeconds: 300,
      allowSkip: false,
    );

    test('VideoChapter duration and millisecond conversions', () {
      expect(chapter1.durationSeconds, equals(120));
      expect(chapter1.startMilliseconds, equals(0));
      expect(chapter1.endMilliseconds, equals(120000));
      expect(chapter2.durationSeconds, equals(180));
      expect(chapter2.startMilliseconds, equals(120000));
      expect(chapter2.endMilliseconds, equals(300000));
    });

    test('VideoChapter containsSeconds and containsMilliseconds', () {
      expect(chapter1.containsSeconds(0), isTrue);
      expect(chapter1.containsSeconds(60), isTrue);
      expect(chapter1.containsSeconds(120), isTrue);
      expect(chapter1.containsSeconds(121), isFalse);

      expect(chapter1.containsMilliseconds(0), isTrue);
      expect(chapter1.containsMilliseconds(60000), isTrue);
      expect(chapter1.containsMilliseconds(120000), isTrue);
      expect(chapter1.containsMilliseconds(120001), isFalse);

      expect(chapter2.containsSeconds(119), isFalse);
      expect(chapter2.containsSeconds(150), isTrue);
      expect(chapter2.containsSeconds(301), isFalse);
    });

    test('VideoChapter serialization and copyWith', () {
      final json = chapter1.toJson();
      expect(json['id'], equals('c1'));
      expect(json['title'], equals('مقدمه مبحث'));
      expect(json['startSeconds'], equals(0));
      expect(json['endSeconds'], equals(120));
      expect(json['allowSkip'], isTrue);

      final fromJson = VideoChapter.fromJson(json);
      expect(fromJson.id, equals(chapter1.id));
      expect(fromJson.title, equals(chapter1.title));
      expect(fromJson.allowSkip, isTrue);

      final copied = chapter2.copyWith(
        allowSkip: true,
        title: 'عنوان ویرایش شده',
      );
      expect(copied.allowSkip, isTrue);
      expect(copied.title, equals('عنوان ویرایش شده'));
      expect(copied.id, equals('c2'));
    });
  });

  group('Phase 2 - InVideoQuiz & InVideoQuizResult Model Tests', () {
    const quiz1 = InVideoQuiz(
      id: 'q1',
      lessonId: 'l10',
      timestampSeconds: 65,
      timestampMilliseconds: 65000,
      questionText: 'مقدار x کدام است؟',
      options: ['۱', '۲', '۳', '۴'],
      correctOptionIndex: 1,
      xpReward: 35,
      isMandatory: true,
      explanation: 'زیرا معادله پس از تفکیک برابر ۲ می‌شود.',
    );

    test('Timestamp matching with tolerances', () {
      // Second precision
      expect(quiz1.isAtTimestamp(currentSeconds: 65), isTrue);
      expect(quiz1.isAtTimestamp(currentSeconds: 66, tolerance: 2), isTrue);
      expect(quiz1.isAtTimestamp(currentSeconds: 70, tolerance: 2), isFalse);

      // Millisecond precision
      expect(quiz1.isAtTimestampMs(currentMs: 65000), isTrue);
      expect(quiz1.isAtTimestampMs(currentMs: 65400, toleranceMs: 500), isTrue);
      expect(
        quiz1.isAtTimestampMs(currentMs: 66000, toleranceMs: 500),
        isFalse,
      );
    });

    test('isCorrect verification', () {
      expect(quiz1.isCorrect(1), isTrue);
      expect(quiz1.isCorrect(0), isFalse);
      expect(quiz1.isCorrect(2), isFalse);
    });

    test('InVideoQuiz serialization and copyWith', () {
      final json = quiz1.toJson();
      expect(json['id'], equals('q1'));
      expect(json['timestampSeconds'], equals(65));
      expect(json['correctOptionIndex'], equals(1));
      expect(json['xpReward'], equals(35));
      expect(json['isMandatory'], isTrue);

      final fromJson = InVideoQuiz.fromJson(json);
      expect(fromJson.id, equals(quiz1.id));
      expect(fromJson.options.length, equals(4));
      expect(fromJson.explanation, contains('معادله'));

      final modified = quiz1.copyWith(xpReward: 50);
      expect(modified.xpReward, equals(50));
      expect(modified.id, equals('q1'));
    });

    test('InVideoQuizResult model instantiation', () {
      final result = InVideoQuizResult(
        quizId: 'q1',
        selectedOptionIndex: 1,
        isCorrect: true,
        awardedXp: 35,
        explanation: 'عالی',
        timestamp: DateTime.now(),
      );
      expect(result.quizId, equals('q1'));
      expect(result.isCorrect, isTrue);
      expect(result.awardedXp, equals(35));
    });
  });

  group('Phase 2 - TimestampComment Model Tests', () {
    final now = DateTime.now();
    final comment = TimestampComment(
      id: 'tc1',
      lessonId: 'l1',
      userId: 'u1',
      userName: 'رضا حسینی',
      timestampSeconds: 125, // 02:05
      content: 'نکته بسیار مهم در حل معادله',
      createdAt: now,
      replyText: 'پاسخ مدرس جهت رفع ابهام',
      repliedByName: 'استاد احمدی',
    );

    test('Formatted minute:second timestamp', () {
      expect(comment.formattedTimestamp, equals('02:05'));

      final shortComment = TimestampComment(
        id: 'tc2',
        lessonId: 'l1',
        userId: 'u2',
        userName: 'علی',
        timestampSeconds: 45,
        content: 'سؤال کوتاه',
        createdAt: DateTime(2025, 1, 1),
      );
      expect(shortComment.formattedTimestamp, equals('00:45'));
    });

    test('TimestampComment serialization and Persian content parsing', () {
      final json = comment.toJson();
      expect(json['id'], equals('tc1'));
      expect(json['timestampSeconds'], equals(125));
      expect(json['replyText'], equals('پاسخ مدرس جهت رفع ابهام'));
      expect(json['repliedByName'], equals('استاد احمدی'));

      // Parse timestamp embedded in Persian comment text
      final embeddedJson = {
        'id': 'tc3',
        'lessonId': 'l1',
        'userId': 'u3',
        'userName': 'سارا',
        'content': 'زمان [04:30]: توضیح این بخش کافی نبود.',
        'createdAt': '2025-01-01T12:00:00Z',
      };
      final parsed = TimestampComment.fromJson(embeddedJson);
      expect(parsed.timestampSeconds, equals(270)); // 4 * 60 + 30
      expect(parsed.userName, equals('سارا'));
    });

    test('instructorReply getter and copyWith', () {
      expect(comment.instructorReply, equals('پاسخ مدرس جهت رفع ابهام'));
      final updated = comment.copyWith(replyText: 'پاسخ بازبینی شده');
      expect(updated.instructorReply, equals('پاسخ بازبینی شده'));
    });
  });

  group('Phase 2 - InteractiveVideoNotifier & State Tests', () {
    late ProviderContainer container;
    late InteractiveVideoNotifier notifier;

    final testChapters = [
      const VideoChapter(
        id: 'c1',
        title: 'فصل اول: مفاهیم پایه',
        startSeconds: 0,
        endSeconds: 100,
        allowSkip: true,
      ),
      const VideoChapter(
        id: 'c2',
        title: 'فصل دوم: تمرینات اجباری',
        startSeconds: 100,
        endSeconds: 250,
        allowSkip: false, // Cannot skip ahead past this chapter
      ),
      const VideoChapter(
        id: 'c3',
        title: 'فصل سوم: حل تست پیشرفته',
        startSeconds: 250,
        endSeconds: 400,
        allowSkip: true,
      ),
    ];

    final testQuizzes = [
      const InVideoQuiz(
        id: 'quiz_1',
        lessonId: 'l1',
        timestampSeconds: 50,
        timestampMilliseconds: 50000,
        questionText: 'سؤال اولیه؟',
        options: ['الف', 'ب', 'ج'],
        correctOptionIndex: 0,
        xpReward: 20,
      ),
      const InVideoQuiz(
        id: 'quiz_2',
        lessonId: 'l1',
        timestampSeconds: 180,
        timestampMilliseconds: 180000,
        questionText: 'سؤال پیشرفته؟',
        options: ['گزینه ۱', 'گزینه ۲'],
        correctOptionIndex: 1,
        xpReward: 40,
      ),
    ];

    setUp(() {
      container = ProviderContainer();
      notifier = container.read(interactiveVideoProvider.notifier);
    });

    tearDown(() {
      container.dispose();
    });

    test(
      'initLesson populates state with chapters, quizzes, and initial state',
      () async {
        await notifier.initLesson(
          lessonId: 'lesson_100',
          videoUrl: 'https://cdn.jahat.ir/video.mp4',
          chapters: testChapters,
          initialQuizzes: testQuizzes,
        );

        final state = notifier.state;
        expect(state.lessonId, equals('lesson_100'));
        expect(state.videoUrl, equals('https://cdn.jahat.ir/video.mp4'));
        expect(state.chapters.length, equals(3));
        expect(state.quizzes.length, equals(2));
        expect(state.currentChapter?.id, equals('c1'));
        expect(state.currentChapterIndex, equals(0));
        expect(state.totalEarnedXp, equals(0));
        expect(state.totalQuizXpAwarded, equals(0));
      },
    );

    test(
      'Chapter detection updates currentChapter as playback advances',
      () async {
        await notifier.initLesson(
          lessonId: 'lesson_100',
          videoUrl: 'https://cdn.jahat.ir/video.mp4',
          chapters: testChapters,
          initialQuizzes: testQuizzes,
        );

        // Position 30s -> Chapter 1
        notifier.onPositionChanged(30, 400);
        expect(notifier.state.currentChapter?.id, equals('c1'));
        expect(notifier.state.currentChapterIndex, equals(0));

        // Position 150s -> Chapter 2
        notifier.onPositionChanged(150, 400);
        expect(notifier.state.currentChapter?.id, equals('c2'));
        expect(notifier.state.currentChapterIndex, equals(1));

        // Position 300s -> Chapter 3
        notifier.onPositionChanged(300, 400);
        expect(notifier.state.currentChapter?.id, equals('c3'));
        expect(notifier.state.currentChapterIndex, equals(2));
      },
    );

    test('Chapter scrubbing and locked skip protection (canSeekTo)', () async {
      await notifier.initLesson(
        lessonId: 'lesson_100',
        videoUrl: 'https://cdn.jahat.ir/video.mp4',
        chapters: testChapters,
      );

      notifier.onPositionChanged(30, 400);

      // Chapter 2 has allowSkip: false and starts at 100s.
      // Trying to scrub from 30s directly into or past Chapter 2 is disallowed
      expect(notifier.canSeekTo(150), isFalse);
      expect(notifier.canSeekTo(300), isFalse);

      // Seeking backwards or within current allowable range is permitted
      expect(notifier.canSeekTo(10), isTrue);
      expect(notifier.canSeekTo(50), isTrue);

      // Scrubbing should return false when seeking past locked chapter
      final scrubSuccess = notifier.scrubToSeconds(200);
      expect(scrubSuccess, isFalse);
      expect(notifier.state.currentPositionSeconds, equals(30));

      // Once student completes past 100s (e.g. at 120s), seeking ahead within chapter 2 or behind is evaluated
      notifier.onPositionChanged(120, 400);
      expect(notifier.canSeekTo(50), isTrue);
      expect(notifier.canSeekTo(180), isTrue);
    });

    test('Millisecond precision timestamp listener triggers quiz checkpoint and pauses playback', () async {
      await notifier.initLesson(
        lessonId: 'lesson_100',
        videoUrl: 'https://cdn.jahat.ir/video.mp4',
        chapters: testChapters,
        initialQuizzes: testQuizzes,
      );

      notifier.resumePlayback();
      expect(notifier.state.isPlaying, isTrue);
      expect(notifier.state.activePromptQuiz, isNull);

      // Tick right before quiz (48s)
      notifier.onPositionChangedPrecise(positionMs: 48000, durationMs: 400000);
      expect(notifier.state.activePromptQuiz, isNull);
      expect(notifier.state.isPlaying, isTrue);

      // Tick at quiz checkpoint (50s / 50000ms)
      notifier.onPositionChangedPrecise(positionMs: 50200, durationMs: 400000);
      expect(notifier.state.activePromptQuiz, isNotNull);
      expect(notifier.state.activePromptQuiz!.id, equals('quiz_1'));
      // Video should automatically pause
      expect(notifier.state.isPlaying, isFalse);
    });

    test('Submitting quiz answer computes XP, updates answered set and dismisses modal', () async {
      await notifier.initLesson(
        lessonId: 'lesson_100',
        videoUrl: 'https://cdn.jahat.ir/video.mp4',
        chapters: testChapters,
        initialQuizzes: testQuizzes,
      );

      // Trigger quiz 1 (correct option is 0, reward is 20 XP)
      notifier.onPositionChanged(50, 400);
      expect(notifier.state.activePromptQuiz?.id, equals('quiz_1'));

      // Submit correct answer
      final result = await notifier.answerActiveQuiz(0);
      expect(result, isNotNull);
      expect(result!.isCorrect, isTrue);
      expect(result.awardedXp, equals(20));

      // Verify state updates
      expect(notifier.state.activePromptQuiz, isNull);
      expect(notifier.state.answeredQuizIds, contains('quiz_1'));
      expect(notifier.state.totalEarnedXp, equals(20));
      expect(notifier.state.totalQuizXpAwarded, equals(20));
      expect(notifier.state.lastQuizResult?.isCorrect, isTrue);

      // Playback continues: advancing past 50s again should NOT re-trigger quiz_1
      notifier.resumePlayback();
      notifier.onPositionChanged(50, 400);
      expect(notifier.state.activePromptQuiz, isNull);

      // Advance to quiz 2 (180s, correct option is 1, reward 40 XP)
      notifier.onPositionChanged(180, 400);
      expect(notifier.state.activePromptQuiz?.id, equals('quiz_2'));

      // Submit incorrect answer (option 0)
      final result2 = await notifier.answerActiveQuizWithResult(0);
      expect(result2, isNotNull);
      expect(result2!.isCorrect, isFalse);
      expect(result2.awardedXp, equals(0));

      // Total XP should remain 20
      expect(notifier.state.totalEarnedXp, equals(20));
      expect(notifier.state.totalQuizXpAwarded, equals(20));
      expect(notifier.state.answeredQuizIds, contains('quiz_2'));
    });

    test('Playback controls: speed selector and play/pause toggling', () async {
      await notifier.initLesson(
        lessonId: 'l1',
        videoUrl: 'https://cdn.jahat.ir/video.mp4',
      );

      // Playback speed
      notifier.setPlaybackSpeed(1.5);
      expect(notifier.state.playbackSpeed, equals(1.5));
      notifier.setPlaybackSpeed(2.0);
      expect(notifier.state.playbackSpeed, equals(2.0));

      // Play/Pause toggles and aliases
      notifier.pause();
      expect(notifier.state.isPlaying, isFalse);
      notifier.resume();
      expect(notifier.state.isPlaying, isTrue);
      notifier.togglePlayback();
      expect(notifier.state.isPlaying, isFalse);
    });

    test(
      'Timestamped Q&A question submission pins timestamp to comment',
      () async {
        await notifier.initLesson(
          lessonId: 'l10_unique_${DateTime.now().microsecondsSinceEpoch}',
          videoUrl: 'https://cdn.jahat.ir/video.mp4',
        );

        final comment = await notifier.submitComment(
          content: 'چرا در این مرحله توان‌ها جمع شدند؟',
          timestampSeconds: 84, // 01:24
        );

        expect(comment, isNotNull);
        expect(comment!.timestampSeconds, equals(84));
        expect(comment.formattedTimestamp, equals('01:24'));
        expect(
          notifier.state.comments.first.content,
          contains('چرا در این مرحله توان‌ها جمع شدند؟'),
        );

        // Filter comments at timestamp
        final nearby = notifier.state.commentsAtTimestamp(80, tolerance: 10);
        expect(nearby.length, equals(1));
        expect(nearby.first.id, equals(comment.id));
      },
    );

    test('Progress percent and ratio calculation', () async {
      await notifier.initLesson(
        lessonId: 'l10',
        videoUrl: 'https://cdn.jahat.ir/video.mp4',
      );

      notifier.onPositionChanged(150, 600); // 150 / 600 = 25%
      expect(notifier.state.progressRatio, equals(0.25));
      expect(notifier.state.progressPercent, equals(25.0));

      notifier.onPositionChanged(600, 600); // 100%
      expect(notifier.state.progressRatio, equals(1.0));
      expect(notifier.state.progressPercent, equals(100.0));
    });
  });

  group('Phase 2 - VideoQuality Model & Parser Tests', () {
    const sampleMasterM3u8 = '''#EXTM3U
#EXT-X-VERSION:3
#EXT-X-STREAM-INF:BANDWIDTH=4692000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2"
1080p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2628000,RESOLUTION=1280x720,CODECS="avc1.64001f,mp4a.40.2"
720p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=1296000,RESOLUTION=854x480,CODECS="avc1.64001f,mp4a.40.2"
480p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=664000,RESOLUTION=640x360,CODECS="avc1.64001e,mp4a.40.2"
360p/index.m3u8
''';

    const masterUrl = 'https://cdn.jahat.ir/hls/asset123/master.m3u8';

    test('VideoQuality.auto factory creates adaptive option', () {
      final auto = VideoQuality.auto(masterUrl);
      expect(auto.isAuto, isTrue);
      expect(auto.url, equals(masterUrl));
      expect(auto.label, contains('خودکار'));
      expect(auto.badgeText, equals('خودکار'));
      expect(auto.description, contains('تنظیم هوشمند'));
    });

    test('parseHlsMasterPlaylist extracts all variants in descending order with resolved URLs', () {
      final list = VideoQuality.parseHlsMasterPlaylist(
        sampleMasterM3u8,
        masterUrl,
      );

      // Auto + 4 variants
      expect(list.length, equals(5));

      // 1st item is Auto
      expect(list[0].isAuto, isTrue);
      expect(list[0].url, equals(masterUrl));

      // 2nd item is 1080p
      expect(list[1].label, equals('1080p'));
      expect(list[1].height, equals(1080));
      expect(list[1].width, equals(1920));
      expect(list[1].badgeText, equals('FHD'));
      expect(
        list[1].url,
        equals('https://cdn.jahat.ir/hls/asset123/1080p/index.m3u8'),
      );
      expect(list[1].description, contains('Full HD'));
      expect(list[1].description, contains('4.7 مگابیت'));

      // 3rd item is 720p
      expect(list[2].label, equals('720p'));
      expect(list[2].height, equals(720));
      expect(list[2].width, equals(1280));
      expect(list[2].badgeText, equals('HD'));
      expect(
        list[2].url,
        equals('https://cdn.jahat.ir/hls/asset123/720p/index.m3u8'),
      );

      // 4th item is 480p
      expect(list[3].label, equals('480p'));
      expect(list[3].height, equals(480));
      expect(list[3].badgeText, equals('SD'));

      // 5th item is 360p
      expect(list[4].label, equals('360p'));
      expect(list[4].height, equals(360));
    });

    test('parseHlsMasterPlaylist on non-variant content returns single default quality', () {
      const nonVariantM3u8 = '''#EXTM3U
#EXT-X-VERSION:3
#EXTINF:10.0,
segment_000.ts
#EXT-X-ENDLIST''';

      final list = VideoQuality.parseHlsMasterPlaylist(
        nonVariantM3u8,
        masterUrl,
      );
      expect(list.length, equals(1));
      expect(list.first.isAuto, isTrue);
      expect(list.first.label, contains('کیفیت اصلی'));
    });

    test(
      'generateFallbackQualities produces standard multi-bitrate profiles',
      () {
        final list = VideoQuality.generateFallbackQualities(
          masterUrl,
          knownResolutions: ['720p', '480p'],
        );

        expect(list.length, equals(3)); // Auto + 720p + 480p
        expect(list[0].isAuto, isTrue);
        expect(list[1].label, equals('720P'));
        expect(
          list[1].url,
          equals('https://cdn.jahat.ir/hls/asset123/720p/index.m3u8'),
        );
        expect(list[2].label, equals('480P'));
        expect(
          list[2].url,
          equals('https://cdn.jahat.ir/hls/asset123/480p/index.m3u8'),
        );
      },
    );
  });
}
