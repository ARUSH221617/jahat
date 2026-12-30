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
    final startRaw = (json['startTime'] ?? json['startedAt'])?.toString();
    final parsedStart = (startRaw != null && startRaw.isNotEmpty)
        ? (DateTime.tryParse(startRaw) ?? DateTime.now())
        : DateTime.now();
    final endRaw = json['endTime']?.toString();
    final durationMin = (json['durationMin'] is num)
        ? (json['durationMin'] as num).toInt()
        : ((json['durationMinutes'] is num)
              ? (json['durationMinutes'] as num).toInt()
              : int.tryParse(
                  (json['durationMin'] ?? json['durationMinutes'] ?? '')
                      .toString(),
                ));
    final parsedEnd = (endRaw != null && endRaw.isNotEmpty)
        ? (DateTime.tryParse(endRaw) ??
              parsedStart.add(Duration(minutes: durationMin ?? 30)))
        : parsedStart.add(Duration(minutes: durationMin ?? 30));

    return ExamSession(
      examSessionId:
          (json['examSessionId'] ??
                  json['sessionId'] ??
                  json['submissionId'] ??
                  json['id'] ??
                  '')
              .toString(),
      startTime: parsedStart,
      endTime: parsedEnd,
    );
  }
}

class ExamAnswerSubmission {
  final String questionId;
  final String answer;

  const ExamAnswerSubmission({required this.questionId, required this.answer});

  Map<String, dynamic> toJson() {
    return {
      'questionId': questionId,
      'selectedOption': answer,
      'answerText': answer,
      'answer': answer,
    };
  }
}

class ExamSubmission {
  final String submissionId;
  final String message;
  final String examSessionId;
  final String? examId;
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
    final payload = json['submission'] is Map<String, dynamic>
        ? json['submission'] as Map<String, dynamic>
        : json;
    final rawResult = json['result'] ?? payload['result'];
    return ExamSubmission(
      submissionId:
          (payload['submissionId'] ??
                  payload['id'] ??
                  payload['submission_id'] ??
                  '')
              .toString(),
      message:
          (json['message'] ?? payload['message'] ?? payload['detail'] ?? '')
              .toString(),
      examSessionId:
          (payload['examSessionId'] ??
                  payload['sessionId'] ??
                  payload['session_id'] ??
                  payload['submissionId'] ??
                  payload['id'] ??
                  '')
              .toString(),
      examId: (payload['examId'] ?? payload['exam_id'])?.toString(),
      status: (payload['status'] ?? 'submitted').toString(),
      isDuplicate:
          payload['duplicate'] == true || payload['isDuplicate'] == true,
      result: rawResult is Map<String, dynamic>
          ? ExamResult.fromJson({'submission': payload, 'result': rawResult})
          : null,
    );
  }
}
