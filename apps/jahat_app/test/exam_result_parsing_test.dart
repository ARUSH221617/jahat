import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/exam_result.dart';
import 'package:jahat/models/exam_submission.dart';

void main() {
  test('reads elapsed time from the submission timestamps', () {
    final payload = {
      'submission': {
        'id': 'sub_1',
        'startedAt': '2026-12-30T12:00:00Z',
        'submittedAt': '2026-12-30T12:07:23Z',
      },
      'result': {'gradedAt': '2026-12-30T13:00:00Z'},
    };
    const expected = Duration(minutes: 7, seconds: 23);
    expect(ExamResult.fromJson(payload).elapsedTime, expected);
    expect(ExamSubmission.fromJson(payload).result?.elapsedTime, expected);
  });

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
            'percentage': 80,
            'totalScore': 80,
            'questionFeedbacks': [
              {
                'questionId': 'q_1',
                'questionText': 'سوال اول',
                'userAnswer': 'الف',
                'correctAnswer': 'ب',
                'isCorrect': false,
                'explanation': 'راهنمای پاسخ',
              },
            ],
          },
        });

        expect(parsed.submissionId, equals('sub_1'));
        expect(parsed.examTitle, equals('آزمون فصل ۱'));
        expect(parsed.score, equals(4.0));
        expect(parsed.totalScore, equals(80.0));
        expect(parsed.maxScore, equals(5.0));
        expect(parsed.percentage, equals(80.0));
        expect(parsed.feedback, hasLength(1));
        expect(parsed.feedback.first.questionId, equals('q_1'));
        expect(parsed.feedback.first.isCorrect, isFalse);
        expect(parsed.feedback.first.explanation, 'راهنمای پاسخ');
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
