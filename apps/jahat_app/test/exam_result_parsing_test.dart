import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/exam_result.dart';

void main() {
  group('ExamResult.fromJson', () {
    test(
      'prefers result payload over submission wrapper and extracts fields',
      () {
        final parsed = ExamResult.fromJson({
          'submission': {
            'id': 'sub_1',
            'totalScore': 80,
            'feedback': 'summary',
          },
          'result': {
            'submissionId': 'sub_1',
            'examTitle': 'آزمون فصل ۱',
            'studentScore': 4,
            'maxScore': 5,
            'totalScore': 80,
            'questionFeedbacks': [
              {
                'questionId': 'q_1',
                'questionText': 'سوال اول',
                'userAnswer': 'الف',
                'correctAnswer': 'ب',
                'isCorrect': false,
              },
            ],
          },
        });

        expect(parsed.submissionId, equals('sub_1'));
        expect(parsed.examTitle, equals('آزمون فصل ۱'));
        expect(parsed.score, equals(4.0));
        expect(parsed.totalScore, equals(80.0));
        expect(parsed.feedback, hasLength(1));
        expect(parsed.feedback.first.questionId, equals('q_1'));
        expect(parsed.feedback.first.isCorrect, isFalse);
      },
    );

    test('falls back to submission.exam.title when result examTitle is missing or empty', () {
      final parsed = ExamResult.fromJson({
        'submission': {
          'id': 'sub_2',
          'exam': {'title': 'آزمون جایگزین'},
        },
        'result': {
          'submissionId': 'sub_2',
          'examTitle': '',
          'studentScore': 9,
          'totalScore': 100,
          'questionFeedbacks': const <Map<String, dynamic>>[],
        },
      });

      expect(parsed.examTitle, equals('آزمون جایگزین'));
      expect(parsed.score, equals(9.0));
      expect(parsed.totalScore, equals(100.0));
      expect(parsed.feedback, isEmpty);
    });
  });
}
