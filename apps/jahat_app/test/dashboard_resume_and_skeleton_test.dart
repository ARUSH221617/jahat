import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/models/resume_lesson_model.dart';
import 'package:jahat/widgets/states/loading_state.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Dashboard Smart Resume & Skeleton Tests', () {
    test('ResumeLessonModel parses in-progress lesson JSON correctly', () {
      final json = {
        'hasActiveLesson': true,
        'lessonId': 'les_123',
        'title': 'مشتق توابع جبری',
        'courseId': 'course_math_12',
        'courseTitle': 'حسابان دوازدهم',
        'chapterTitle': 'فصل ۳: مشتق',
        'chapterOrder': 3,
        'lessonOrder': 2,
        'currentTime': 420,
        'duration': 1200,
        'progressPercent': 35.0,
        'isCompleted': false,
        'isResume': true,
        'actionLabel': 'ادامه یادگیری',
        'badgeText': 'در حال یادگیری',
      };

      final model = ResumeLessonModel.fromJson(json);

      expect(model.hasActiveLesson, isTrue);
      expect(model.lessonId, equals('les_123'));
      expect(model.title, equals('مشتق توابع جبری'));
      expect(model.courseTitle, equals('حسابان دوازدهم'));
      expect(model.chapterTitle, equals('فصل ۳: مشتق'));
      expect(model.currentTime, equals(420));
      expect(model.progressPercent, equals(35.0));
      expect(model.isCompleted, isFalse);
      expect(model.isResume, isTrue);
      expect(model.actionLabel, equals('ادامه یادگیری'));
      expect(model.badgeText, equals('در حال یادگیری'));
    });

    test('ResumeLessonModel parses next lesson after completion correctly', () {
      final json = {
        'hasActiveLesson': true,
        'lessonId': 'les_124',
        'title': 'قاعده زنجیره‌ای',
        'courseId': 'course_math_12',
        'courseTitle': 'حسابان دوازدهم',
        'chapterTitle': 'فصل ۳: مشتق',
        'chapterOrder': 3,
        'lessonOrder': 3,
        'currentTime': 0,
        'duration': 900,
        'progressPercent': 0.0,
        'isCompleted': false,
        'isResume': false,
        'actionLabel': 'شروع درس بعدی',
        'badgeText': 'درس بعدی در مسیر',
      };

      final model = ResumeLessonModel.fromJson(json);

      expect(model.hasActiveLesson, isTrue);
      expect(model.lessonId, equals('les_124'));
      expect(model.title, equals('قاعده زنجیره‌ای'));
      expect(model.currentTime, equals(0));
      expect(model.progressPercent, equals(0.0));
      expect(model.isResume, isFalse);
      expect(model.actionLabel, equals('شروع درس بعدی'));
      expect(model.badgeText, equals('درس بعدی در مسیر'));
    });

    test('GamificationSummary & PetModel isLoaded defaults and updates', () {
      const summaryDefault = GamificationSummary();
      expect(summaryDefault.isLoaded, isFalse);

      final summaryLoaded = GamificationSummary.fromJson({
        'totalXp': 500,
        'currentLevel': 3,
        'streakDays': 5,
      });
      expect(summaryLoaded.isLoaded, isTrue);

      final petDefault = PetModel(lastInteractedAt: DateTime.now());
      expect(petDefault.isLoaded, isFalse);

      final petLoaded = PetModel.fromJson({
        'id': 'pet_1',
        'name': 'جهت‌یار',
        'level': 2,
      });
      expect(petLoaded.isLoaded, isTrue);
    });

    testWidgets(
      'Individual LoadingState component widgets render without errors',
      (tester) async {
        await tester.pumpWidget(
          const MaterialApp(
            home: Scaffold(
              body: SingleChildScrollView(
                child: Column(
                  children: [
                    LoadingState.gamificationBar(),
                    SizedBox(height: 10),
                    LoadingState.quickResumeCard(),
                    SizedBox(height: 10),
                    LoadingState.petCard(),
                    SizedBox(height: 10),
                    LoadingState.overviewStats(),
                    SizedBox(height: 10),
                    LoadingState.dashboard(),
                  ],
                ),
              ),
            ),
          ),
        );

        expect(find.byType(LoadingState), findsNWidgets(5));
      },
    );

    testWidgets(
      'LoadingState skeletons render cleanly on narrow 320px screens without overflow',
      (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() {
          tester.view.resetPhysicalSize();
          tester.view.resetDevicePixelRatio();
        });

        await tester.pumpWidget(
          const MaterialApp(
            home: Scaffold(
              body: SingleChildScrollView(
                child: Column(
                  children: [
                    LoadingState.gamificationBar(),
                    SizedBox(height: 10),
                    LoadingState.quickResumeCard(),
                    SizedBox(height: 10),
                    LoadingState.petCard(),
                    SizedBox(height: 10),
                    LoadingState.overviewStats(),
                  ],
                ),
              ),
            ),
          ),
        );

        expect(find.byType(LoadingState), findsNWidgets(4));
        expect(tester.takeException(), isNull);
      },
    );
  });
}
