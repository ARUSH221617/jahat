import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/ai/remedial_model.dart';
import 'package:jahat/models/exam/exam_model.dart';

void main() {
  group('OpenAPI Contract Sync & Model Resilience Tests', () {
    test(
      'TopicMastery parses OpenAPI RemedialDashboardResponse item correctly',
      () {
        final json = {
          'topicId': 'topic_calc_limits',
          'topicName': 'حد و پیوستگی',
          'masteryLevel': 'MASTERED',
          'masteryScore': 85.5,
          'lastUpdated': '2026-10-21T00:00:00Z',
          'practiceCount': 12,
          'isPassedReassessment': true,
          'reassessmentScore': 90.0,
          'subject': 'ریاضیات تجربی',
          'totalQuestions': 20,
          'correctQuestions': 18,
        };

        final model = TopicMastery.fromJson(json);
        expect(model.topicId, equals('topic_calc_limits'));
        expect(model.topicName, equals('حد و پیوستگی'));
        expect(model.masteryLevel, equals(MasteryLevel.mastered));
        expect(model.masteryScore, equals(85.5));
        expect(model.isPassedReassessment, isTrue);
        expect(model.reassessmentScore, equals(90.0));
        expect(model.accuracyPercent, equals(90.0));
      },
    );

    test(
      'ReassessmentQuizQuestion parses options with string or map schemas',
      () {
        final json = {
          'id': 'rq_1',
          'topicId': 'topic_calc_limits',
          'questionText': 'حد sin(x)/x زمانی که x به صفر میل می‌کند چیست؟',
          'options': [
            {'id': 'opt_1', 'text': '0'},
            {'id': 'opt_2', 'text': '1'},
            {'id': 'opt_3', 'text': 'بی‌نهایت'},
            {'id': 'opt_4', 'text': 'تعریف‌نشده'},
          ],
          'correctOptionIndex': 1,
          'explanation': 'طبق قاعده هوپیتال یا هم‌ارزی...',
        };

        final question = ReassessmentQuizQuestion.fromJson(json);
        expect(question.options, equals(['0', '1', 'بی‌نهایت', 'تعریف‌نشده']));
        expect(question.correctOptionIndex, equals(1));
        expect(question.explanation, contains('هوپیتال'));
      },
    );

    test('ExamDetail parses OpenAPI ExamDetail and ExamSummary schema', () {
      final json = {
        'id': 'exam_101',
        'courseId': 'course_1',
        'title': 'آزمون میان‌ترم ریاضی',
        'description': 'شامل مباحث حد و مشتق',
        'type': 'CHAPTER_EXAM',
        'difficulty': 'HARD',
        'durationMin': 45,
        'passScore': 70.0,
        'xpReward': 200,
        'questions': [
          {
            'id': 'q_1',
            'examId': 'exam_101',
            'questionText': 'مشتق x^2 چیست؟',
            'type': 'MULTIPLE_CHOICE',
            'submissionType': 'IN_APP_INPUT',
            'score': 2.0,
            'order': 1,
            'rubric': 'نمره کامل به 2x تعلق می‌گیرد',
            'options': [
              {'id': '1', 'text': '2x'},
              {'id': '2', 'text': 'x'},
            ],
          },
        ],
      };

      final exam = ExamDetail.fromJson(json);
      expect(exam.id, equals('exam_101'));
      expect(exam.type, equals(ExamType.chapterExam));
      expect(exam.difficulty, equals(ExamDifficulty.hard));
      expect(exam.durationMin, equals(45));
      expect(exam.questions.length, equals(1));
      expect(exam.questions.first.explanation, contains('نمره کامل'));
    });

    test(
      'ExamReportDetail handles OpenAPI ExamSubmissionDetail property names',
      () {
        final json = {
          'id': 'sub_888',
          'examId': 'exam_101',
          'examTitle': 'آزمون میان‌ترم',
          'totalScore': 88.0,
          'maxScore': 100.0,
          'isPassed': true,
          'feedback': 'عملکرد عالی بود',
        };

        final report = ExamReportDetail.fromJson(json);
        expect(report.submissionId, equals('sub_888'));
        expect(report.studentScore, equals(88.0));
        expect(report.passed, isTrue);
        expect(report.summary, equals('عملکرد عالی بود'));
      },
    );
  });
}
