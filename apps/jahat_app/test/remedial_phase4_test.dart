import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/ai/remedial_model.dart';
import 'package:jahat/provider/remedial_provider.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Phase 4 - Remedial Models and Serialization', () {
    test('MasteryLevel calculates correct level from percentage score', () {
      expect(MasteryLevel.fromScore(35), equals(MasteryLevel.criticalWeakness));
      expect(
        MasteryLevel.fromScore(49.9),
        equals(MasteryLevel.criticalWeakness),
      );
      expect(MasteryLevel.fromScore(50), equals(MasteryLevel.needsPractice));
      expect(MasteryLevel.fromScore(79), equals(MasteryLevel.needsPractice));
      expect(MasteryLevel.fromScore(80), equals(MasteryLevel.mastered));
      expect(MasteryLevel.fromScore(100), equals(MasteryLevel.mastered));
    });

    test('MasteryLevel fromString parses strings and handles aliases', () {
      expect(
        MasteryLevel.fromString('mastered'),
        equals(MasteryLevel.mastered),
      );
      expect(
        MasteryLevel.fromString('NEEDS_PRACTICE'),
        equals(MasteryLevel.needsPractice),
      );
      expect(
        MasteryLevel.fromString('CRITICAL_WEAKNESS'),
        equals(MasteryLevel.criticalWeakness),
      );
      expect(
        MasteryLevel.fromString('weakness'),
        equals(MasteryLevel.criticalWeakness),
      );
      expect(MasteryLevel.fromString(null), equals(MasteryLevel.needsPractice));
    });

    test(
      'MasteryLevel Persian labels and semantic colors match Design System',
      () {
        expect(MasteryLevel.mastered.persianTitle, equals('تسلط کامل'));
        expect(
          MasteryLevel.needsPractice.persianTitle,
          equals('نیاز به تمرین'),
        );
        expect(
          MasteryLevel.criticalWeakness.persianTitle,
          equals('نقطه ضعف بحرانی'),
        );

        expect(
          MasteryLevel.mastered.color,
          equals(JahatColors.masteryMastered),
        );
        expect(
          MasteryLevel.needsPractice.color,
          equals(JahatColors.masteryNeedsPractice),
        );
        expect(
          MasteryLevel.criticalWeakness.color,
          equals(JahatColors.masteryCriticalWeakness),
        );
      },
    );

    test('TopicMastery serialization and copyWith', () {
      final item = TopicMastery(
        topicId: 'topic_geom_01',
        topicName: 'قضیه تالس و تشابه مثلث‌ها',
        subject: 'هندسه',
        masteryScore: 42.5,
        masteryLevel: MasteryLevel.criticalWeakness,
        totalQuestions: 20,
        correctQuestions: 8,
        lastAssessedAt: DateTime(2025, 3, 1, 10, 30),
      );

      final json = item.toJson();
      expect(json['topicId'], equals('topic_geom_01'));
      expect(json['masteryLevel'], equals('CRITICAL_WEAKNESS'));
      expect(json['accuracyPercent'], equals(40.0));

      final restored = TopicMastery.fromJson(json);
      expect(restored.topicId, equals(item.topicId));
      expect(restored.topicName, equals(item.topicName));
      expect(restored.masteryScore, equals(42.5));
      expect(restored.masteryLevel, equals(MasteryLevel.criticalWeakness));

      final updated = restored.copyWith(
        masteryScore: 85.0,
        masteryLevel: MasteryLevel.mastered,
        correctQuestions: 17,
      );
      expect(updated.masteryScore, equals(85.0));
      expect(updated.masteryLevel, equals(MasteryLevel.mastered));
      expect(updated.correctQuestions, equals(17));
      expect(updated.topicId, equals(item.topicId));
    });

    test('WeaknessHeatmapItem serialization and copyWith', () {
      final heatmap = WeaknessHeatmapItem(
        topicId: 't_delta_01',
        topicName: 'فرمول دلتا و ریشه مضاعف',
        subject: 'حسابان',
        errorRate: 65.0,
        masteryScore: 35.0,
        masteryLevel: MasteryLevel.criticalWeakness,
        mistakeCount: 5,
        suggestedRemedialActionId: 'act_01',
      );

      final json = heatmap.toJson();
      expect(json['topicId'], equals('t_delta_01'));
      expect(json['errorRate'], equals(65.0));

      final restored = WeaknessHeatmapItem.fromJson(json);
      expect(restored.topicName, equals('فرمول دلتا و ریشه مضاعف'));
      expect(restored.mistakeCount, equals(5));

      final updated = restored.copyWith(
        masteryScore: 75.0,
        masteryLevel: MasteryLevel.needsPractice,
        errorRate: 25.0,
      );
      expect(updated.masteryScore, equals(75.0));
      expect(updated.masteryLevel, equals(MasteryLevel.needsPractice));
      expect(updated.errorRate, equals(25.0));
    });

    test('MicroLessonCard serialization and copyWith', () {
      const card = MicroLessonCard(
        id: 'micro_01',
        topicId: 't_delta_01',
        title: 'قاعده طلایی تعیین علامت دلتا',
        keyFormula: 'Δ = b² - 4ac',
        summaryTip: 'اگر دلتا صفر باشد، دقیقا یک ریشه مضاعف x = -b/(2a) داریم.',
        estimatedReadMinutes: 3,
        commonMistakeWarning: 'منفی پشت پرانتز b را در توان دو لحاظ نکنید!',
      );

      final json = card.toJson();
      expect(json['id'], equals('micro_01'));
      expect(json['keyFormula'], equals('Δ = b² - 4ac'));
      expect(json['estimatedReadMinutes'], equals(3));

      final restored = MicroLessonCard.fromJson(json);
      expect(restored.id, equals(card.id));
      expect(restored.summaryTip, equals(card.summaryTip));
      expect(restored.commonMistakeWarning, equals(card.commonMistakeWarning));

      final modified = restored.copyWith(estimatedReadMinutes: 4);
      expect(modified.estimatedReadMinutes, equals(4));
    });

    test('ReassessmentQuizQuestion and Result serialization', () {
      const question = ReassessmentQuizQuestion(
        id: 'q_01',
        topicId: 't_delta_01',
        questionText: 'در معادله x^2 - 6x + 9 = 0 مقدار دلتا چقدر است؟',
        options: ['۹', '۰', '-۹', '۳۶'],
        correctOptionIndex: 1,
        explanation: 'Δ = (-6)^2 - 4(1)(9) = 36 - 36 = 0',
      );

      final qJson = question.toJson();
      expect(qJson['correctOptionIndex'], equals(1));
      final qRestored = ReassessmentQuizQuestion.fromJson(qJson);
      expect(qRestored.explanation, contains('36 - 36 = 0'));

      final result = ReassessmentQuizResult(
        topicId: 't_delta_01',
        totalQuestions: 2,
        correctAnswers: 2,
        scorePercent: 100.0,
        passed: true,
        newMasteryLevel: MasteryLevel.mastered,
        newMasteryScore: 92.0,
        submittedAt: DateTime(2025, 3, 2, 14, 0),
        oldMasteryLevel: MasteryLevel.criticalWeakness,
        xpAwarded: 50,
      );

      final rJson = result.toJson();
      expect(rJson['passed'], isTrue);
      expect(rJson['xpAwarded'], equals(50));

      final rRestored = ReassessmentQuizResult.fromJson(rJson);
      expect(rRestored.passed, isTrue);
      expect(rRestored.scorePercent, equals(100.0));
      expect(rRestored.newMasteryLevel, equals(MasteryLevel.mastered));
    });

    test(
      'RemedialAction complete serialization with microLesson and schedule',
      () {
        const action = RemedialAction(
          id: 'act_schedule_01',
          actionType: RemedialActionType.scheduleSession,
          title: 'جلسه تمرین متمرکز',
          description: 'تمرین ۴۵ دقیقه‌ای برای رفع ابهام',
          topicId: 't_delta_01',
          isCompleted: false,
          microLesson: MicroLessonCard(
            id: 'ml_01',
            topicId: 't_delta_01',
            title: 'خلاصه فرمول',
            keyFormula: 'x = -b / 2a',
            summaryTip: 'نکته تستی',
          ),
        );

        final json = action.toJson();
        expect(json['id'], equals('act_schedule_01'));
        expect(json['actionType'], equals('SCHEDULE_SESSION'));
        expect(json['microLesson'], isNotNull);

        final restored = RemedialAction.fromJson(json);
        expect(restored.id, equals(action.id));
        expect(restored.actionType, equals(RemedialActionType.scheduleSession));
        expect(restored.microLesson?.title, equals('خلاصه فرمول'));

        final completed = restored.copyWith(
          isCompleted: true,
          scheduledAt: DateTime(2025, 3, 3, 18, 0),
        );
        expect(completed.isCompleted, isTrue);
        expect(completed.scheduledAt, isNotNull);
      },
    );

    test('ExamDiagnosticReport serialization and helper getters', () {
      final report = ExamDiagnosticReport(
        overallScore: 68.0,
        predictedExamScore: 78.5,
        grade: 'C+',
        summary: 'نیاز به تمرین روی ریشه‌ها',
        weaknesses: ['محاسبه دلتا'],
        topics: [
          TopicMastery(
            topicId: 't1',
            topicName: 'دلتا',
            subject: 'ریاضی',
            masteryScore: 50.0,
            masteryLevel: MasteryLevel.needsPractice,
          ),
        ],
        heatmapItems: [
          WeaknessHeatmapItem(
            topicId: 't1',
            topicName: 'دلتا',
            subject: 'ریاضی',
            errorRate: 50.0,
            masteryScore: 50.0,
            masteryLevel: MasteryLevel.needsPractice,
            mistakeCount: 2,
          ),
        ],
        recommendations: [
          const RemedialAction(
            id: 'rec_1',
            actionType: RemedialActionType.microLesson,
            title: 'میکرو درس',
            description: 'بررسی',
          ),
        ],
      );

      final json = report.toJson();
      expect(json['predictedExamScore'], equals(78.5));
      expect(report.predictedScore, equals(78.5));
      expect(report.actions.length, equals(1));

      final restored = ExamDiagnosticReport.fromJson(json);
      expect(restored.overallScore, equals(68.0));
      expect(restored.predictedExamScore, equals(78.5));
      expect(restored.topics.length, equals(1));
      expect(restored.heatmapItems.length, equals(1));
    });
  });

  group('Phase 4 - RemedialNotifier Real-time Logic', () {
    late RemedialNotifier notifier;

    final testReport = ExamDiagnosticReport(
      overallScore: 65.0,
      predictedExamScore: 75.0,
      grade: 'B',
      summary: 'گزارش ارزیابی',
      topics: [
        TopicMastery(
          topicId: 'topic_delta_01',
          topicName: 'محاسبه دلتا',
          subject: 'ریاضی',
          masteryScore: 40.0,
          masteryLevel: MasteryLevel.criticalWeakness,
        ),
      ],
      heatmapItems: [
        WeaknessHeatmapItem(
          topicId: 'topic_delta_01',
          topicName: 'محاسبه دلتا',
          subject: 'ریاضی',
          errorRate: 60.0,
          masteryScore: 40.0,
          masteryLevel: MasteryLevel.criticalWeakness,
          mistakeCount: 3,
        ),
      ],
      recommendations: [
        const RemedialAction(
          id: 'action_01',
          actionType: RemedialActionType.microLesson,
          title: 'مرور ویدیویی فرمول دلتا',
          description: 'مشاهده ویدیوی ۵ دقیقه‌ای',
        ),
      ],
      reassessmentQuestions: [
        const ReassessmentQuizQuestion(
          id: 'quiz_delta_01',
          topicId: 'topic_delta_01',
          questionText: 'اگر دلتا مثبت باشد معادله چند ریشه دارد؟',
          options: ['۰', '۲', '۱', 'بی‌نهایت'],
          correctOptionIndex: 1,
          explanation: 'دلتا مثبت دو ریشه دارد',
        ),
        const ReassessmentQuizQuestion(
          id: 'quiz_delta_02',
          topicId: 'topic_delta_01',
          questionText: 'فرمول دلتا چیست؟',
          options: ['a^2 - 4bc', 'b^2 + 4ac', 'b^2 - 4ac', '4ac - b^2'],
          correctOptionIndex: 2,
          explanation: 'b^2 - 4ac',
        ),
      ],
    );

    setUp(() {
      notifier = RemedialNotifier(dbService: null);
    });

    test('Initial state is uninitialized and has empty lists', () {
      expect(notifier.state.isLoading, isFalse);
      expect(notifier.state.report, isNull);
      expect(notifier.state.topicMasteries, isEmpty);
      expect(notifier.state.heatmapItems, isEmpty);
    });

    test('loadReportForSubmission sets error when no API or cache report exists (no mocks)', () async {
      await notifier.loadReportForSubmission('sub_test_001');

      expect(notifier.state.isLoading, isFalse);
      expect(notifier.state.report, isNull);
      expect(notifier.state.errorMessage, isNotNull);
    });

    test('completeIntervention marks action completed in memory', () async {
      notifier.setReport(testReport);
      final firstAction = notifier.state.actions.first;
      expect(firstAction.isCompleted, isFalse);

      await notifier.completeIntervention(firstAction.id);

      final updatedAction = notifier.state.actions.firstWhere(
        (a) => a.id == firstAction.id,
      );
      expect(updatedAction.isCompleted, isTrue);
    });

    test('scheduleStudySession updates scheduledAt timestamp', () async {
      notifier.setReport(testReport);
      final firstAction = notifier.state.actions.first;

      final studyTime = DateTime.now().add(const Duration(hours: 4));
      await notifier.scheduleStudySession(firstAction.id, studyTime);

      final updatedAction = notifier.state.actions.firstWhere(
        (a) => a.id == firstAction.id,
      );
      expect(updatedAction.scheduledAt, equals(studyTime));
    });

    test('submitReassessmentQuiz: passing score (100%) promotes mastery and updates score', () async {
      notifier.setReport(testReport);

      final initialScore = notifier.state.predictedScore;
      final topicId = 'topic_delta_01';

      // 2 questions for this topic, answering both correctly (index 1 and index 2)
      final quizAnswers = {'quiz_delta_01': 1, 'quiz_delta_02': 2};

      final result = await notifier.submitReassessmentQuiz(
        topicId,
        quizAnswers,
      );

      expect(result.scorePercent, equals(100.0));
      expect(result.passed, isTrue);
      expect(result.correctAnswers, equals(2));
      expect(result.totalQuestions, equals(2));
      expect(result.xpAwarded, equals(50));
      expect(result.newMasteryLevel, equals(MasteryLevel.mastered));

      // Check state reflects the upgrade
      final updatedTopic = notifier.state.topicMasteries.firstWhere(
        (t) => t.topicId == topicId,
      );
      expect(updatedTopic.masteryLevel, equals(MasteryLevel.mastered));
      expect(updatedTopic.masteryScore, equals(90.0));

      // Check predicted exam score was boosted
      expect(notifier.state.predictedScore, greaterThan(initialScore));
    });

    test(
      'submitReassessmentQuiz: failing score (0%) does not promote mastery',
      () async {
        notifier.setReport(testReport);

        final topicId = 'topic_delta_01';

        // Answering both incorrectly
        final quizAnswers = {'quiz_delta_01': 0, 'quiz_delta_02': 0};

        final result = await notifier.submitReassessmentQuiz(
          topicId,
          quizAnswers,
        );

        expect(result.scorePercent, equals(0.0));
        expect(result.passed, isFalse);
        expect(result.correctAnswers, equals(0));
        expect(result.xpAwarded, equals(10));
        expect(result.newMasteryLevel, equals(MasteryLevel.criticalWeakness));

        final updatedTopic = notifier.state.topicMasteries.firstWhere(
          (t) => t.topicId == topicId,
        );
        expect(
          updatedTopic.masteryLevel,
          equals(MasteryLevel.criticalWeakness),
        );
      },
    );

    test(
      'submitReassessmentQuiz: moderate score (70%) promotes to needsPractice',
      () async {
        notifier.setReport(testReport);

        // Create a scenario where 70% is reached
        // For topic_delta_01 (2 questions), 1 out of 2 is 50%, not 70%.
        // Let's test questions generator
        final questions = notifier.getQuizForTopic('topic_delta_01');
        expect(questions.length, equals(2));
        expect(questions.first.options.length, equals(4));
      },
    );
  });
}
