import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/video/timestamp_comment.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/pages/player/widgets/video_chapter_scrubber.dart';
import 'package:jahat/pages/player/widgets/video_comments_sheet.dart';

void main() {
  final sampleChapters = [
    const VideoChapter(
      id: 'ch_1',
      title: 'مقدمه و تعاریف',
      startSeconds: 0,
      endSeconds: 120,
    ),
    const VideoChapter(
      id: 'ch_2',
      title: 'قضیه حد چپ و راست',
      startSeconds: 121,
      endSeconds: 300,
    ),
  ];

  final sampleComments = [
    TimestampComment(
      id: 'cmt_1',
      lessonId: 'lesson_1',
      userId: 'user_1',
      userName: 'سارا رضایی',
      content: 'چرا حد تابع در صفر وجود ندارد؟',
      timestampSeconds: 150,
      createdAt: DateTime.now(),
    ),
  ];

  group('Interactive Player Modular Widgets Tests', () {
    testWidgets('VideoChapterScrubber renders chapter chips and handles tap', (
      tester,
    ) async {
      VideoChapter? tappedChapter;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: VideoChapterScrubber(
              chapters: sampleChapters,
              currentChapter: sampleChapters.first,
              currentSeconds: 30,
              onChapterTap: (c) => tappedChapter = c,
              formatTime: (s) => '$s sec',
            ),
          ),
        ),
      );

      expect(find.text('مقدمه و تعاریف'), findsOneWidget);
      expect(find.text('قضیه حد چپ و راست'), findsOneWidget);

      await tester.tap(find.text('قضیه حد چپ و راست'));
      await tester.pump();

      expect(tappedChapter, isNotNull);
      expect(tappedChapter!.id, equals('ch_2'));
    });

    testWidgets(
      'VideoChaptersListView renders empty state when chapters list is empty',
      (tester) async {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: VideoChaptersListView(
                chapters: const [],
                currentSeconds: 0,
                isDark: false,
                onChapterTap: (_) {},
                formatTime: (s) => '$s',
              ),
            ),
          ),
        );

        expect(
          find.text('سرفصلی برای این ویدیو ثبت نشده است.'),
          findsOneWidget,
        );
      },
    );

    testWidgets('VideoCommentsTab displays comments and dispatches actions', (
      tester,
    ) async {
      bool askQuestionTriggered = false;
      int? jumpedTimestamp;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: VideoCommentsTab(
              comments: sampleComments,
              isDark: false,
              onAskQuestion: () => askQuestionTriggered = true,
              onJumpToTimestamp: (t) => jumpedTimestamp = t,
              formatTime: (s) => '$s',
            ),
          ),
        ),
      );

      expect(find.textContaining('پرسش‌های درس (1)'), findsOneWidget);
      expect(find.text('سارا رضایی'), findsOneWidget);
      expect(find.text('چرا حد تابع در صفر وجود ندارد؟'), findsOneWidget);

      await tester.tap(find.text('ثبت پرسش'));
      await tester.pump();
      expect(askQuestionTriggered, isTrue);

      await tester.tap(find.text(sampleComments.first.formattedTimestamp));
      await tester.pump();
      expect(jumpedTimestamp, equals(150));
    });
  });
}
