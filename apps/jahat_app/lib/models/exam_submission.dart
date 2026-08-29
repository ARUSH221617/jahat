import 'package:jahat/models/exam_result.dart';

class ExamSession {
  final String examSessionId;
  final DateTime startTime;
  final DateTime endTime;

  const ExamSession({
    required this.examSessionId,
    required this.startTime,
    required this.endTime,
  });

  factory ExamSession.fromJson(Map<String, dynamic> json) {
    return ExamSession(
      examSessionId:
          (json['examSessionId'] ?? json['sessionId'] ?? '').toString(),
      startTime: DateTime.parse((json['startTime'] ?? '').toString()),
      endTime: DateTime.parse((json['endTime'] ?? '').toString()),
    );
  }
}

class ExamAnswerSubmission {
  final int questionId;
  final String answer;

  const ExamAnswerSubmission({
    required this.questionId,
    required this.answer,
  });

  Map<String, dynamic> toJson() {
    return {
      'questionId': questionId,
      'answer': answer,
    };
  }
}

class ExamSubmission {
  final String submissionId;
  final String message;
  final String examSessionId;
  final int? examId;
  final String status;
  final bool isDuplicate;
  final ExamResult? result;

  const ExamSubmission({
    required this.submissionId,
    required this.message,
    required this.examSessionId,
    required this.examId,
    required this.status,
    required this.isDuplicate,
    this.result,
  });

  factory ExamSubmission.fromJson(Map<String, dynamic> json) {
    final rawResult = json['result'];
    return ExamSubmission(
      submissionId:
          (json['submissionId'] ?? json['id'] ?? json['submission_id'] ?? '')
              .toString(),
      message: (json['message'] ?? json['detail'] ?? '').toString(),
      examSessionId: (json['examSessionId'] ??
              json['sessionId'] ??
              json['session_id'] ??
              '')
          .toString(),
      examId: _asNullableInt(json['examId'] ?? json['exam_id']),
      status: (json['status'] ?? 'submitted').toString(),
      isDuplicate: json['duplicate'] == true || json['isDuplicate'] == true,
      result: rawResult is Map<String, dynamic>
          ? ExamResult.fromJson(rawResult)
          : null,
    );
  }

  static int? _asNullableInt(dynamic value) {
    if (value == null) {
      return null;
    }
    if (value is int) {
      return value;
    }
    return int.tryParse(value.toString());
  }
}
