class ExamQuestionFeedback {
  final String questionId;
  final String questionText;
  final String userAnswer;
  final String correctAnswer;
  final bool isCorrect;
  final String? explanation;

  const ExamQuestionFeedback({
    required this.questionId,
    required this.questionText,
    required this.userAnswer,
    required this.correctAnswer,
    required this.isCorrect,
    this.explanation,
  });

  factory ExamQuestionFeedback.fromJson(Map<String, dynamic> json) {
    return ExamQuestionFeedback(
      questionId: (json['questionId'] ?? '').toString(),
      questionText: (json['questionText'] ?? '').toString(),
      userAnswer: (json['userAnswer'] ?? '').toString(),
      correctAnswer: (json['correctAnswer'] ?? '').toString(),
      isCorrect: json['isCorrect'] == true,
      explanation: json['explanation']?.toString(),
    );
  }
}

class ExamResult {
  final String submissionId;
  final String examTitle;
  final double score;
  final double totalScore;
  final double? maxScore;
  final double? percentage;
  final DateTime gradedAt;
  final Duration? elapsedTime;
  final bool exitPenaltyApplied;
  final List<ExamQuestionFeedback> feedback;

  const ExamResult({
    required this.submissionId,
    required this.examTitle,
    required this.score,
    required this.totalScore,
    this.maxScore,
    this.percentage,
    required this.gradedAt,
    this.elapsedTime,
    this.exitPenaltyApplied = false,
    required this.feedback,
  });

  factory ExamResult.fromJson(Map<String, dynamic> json) {
    final submissionMap = json['submission'] is Map<String, dynamic>
        ? json['submission'] as Map<String, dynamic>
        : null;
    final payload = json['result'] is Map<String, dynamic>
        ? json['result'] as Map<String, dynamic>
        : (submissionMap ?? json);
    final rawFeedback = payload['feedback'] is List
        ? payload['feedback']
        : payload['questionFeedbacks'];
    final startedAt = DateTime.tryParse(
      (payload['startedAt'] ??
              payload['startTime'] ??
              submissionMap?['startedAt'] ??
              '')
          .toString(),
    );
    final submittedAt = DateTime.tryParse(
      (payload['submittedAt'] ?? submissionMap?['submittedAt'] ?? '')
          .toString(),
    );
    final elapsedTime = startedAt != null && submittedAt != null
        ? submittedAt.difference(startedAt)
        : null;
    final gradedRaw =
        (payload['gradedAt'] ??
                payload['submittedAt'] ??
                submissionMap?['gradedAt'] ??
                submissionMap?['submittedAt'])
            ?.toString();
    final payloadExamTitle = payload['examTitle']?.toString();
    final submissionExamTitle = submissionMap?['exam'] is Map
        ? (submissionMap!['exam'] as Map)['title']?.toString()
        : null;
    final examTitle = (payloadExamTitle != null && payloadExamTitle.isNotEmpty)
        ? payloadExamTitle
        : (submissionExamTitle ?? '');
    return ExamResult(
      submissionId:
          (payload['submissionId'] ??
                  payload['id'] ??
                  submissionMap?['id'] ??
                  '')
              .toString(),
      examTitle: examTitle,
      score: _asDouble(
        payload['score'] ?? payload['studentScore'] ?? payload['totalScore'],
      ),
      totalScore: _asDouble(
        payload['totalScore'] ?? payload['maxScore'] ?? 100,
      ),
      maxScore: _tryDouble(payload['maxScore']),
      percentage: _tryDouble(
        payload['percentage'] ??
            (payload['score'] == null && payload['studentScore'] == null
                ? payload['totalScore']
                : null),
      ),
      elapsedTime: elapsedTime != null && !elapsedTime.isNegative
          ? elapsedTime
          : null,
      exitPenaltyApplied:
          (payload['exitPenaltyApplied'] ??
              submissionMap?['exitPenaltyApplied']) ==
          true,
      gradedAt: (gradedRaw != null && gradedRaw.isNotEmpty)
          ? (DateTime.tryParse(gradedRaw) ?? DateTime.now())
          : DateTime.now(),
      feedback: rawFeedback is List
          ? rawFeedback
                .whereType<Map<String, dynamic>>()
                .map(ExamQuestionFeedback.fromJson)
                .toList()
          : const [],
    );
  }

  static double _asDouble(dynamic value) => _tryDouble(value) ?? 0;

  static double? _tryDouble(dynamic value) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '');
  }
}
