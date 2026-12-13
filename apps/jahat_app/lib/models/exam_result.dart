class ExamQuestionFeedback {
  final String questionId;
  final String questionText;
  final String userAnswer;
  final String correctAnswer;
  final bool isCorrect;

  const ExamQuestionFeedback({
    required this.questionId,
    required this.questionText,
    required this.userAnswer,
    required this.correctAnswer,
    required this.isCorrect,
  });

  factory ExamQuestionFeedback.fromJson(Map<String, dynamic> json) {
    return ExamQuestionFeedback(
      questionId: (json['questionId'] ?? '').toString(),
      questionText: (json['questionText'] ?? '').toString(),
      userAnswer: (json['userAnswer'] ?? '').toString(),
      correctAnswer: (json['correctAnswer'] ?? '').toString(),
      isCorrect: json['isCorrect'] == true,
    );
  }
}

class ExamResult {
  final String submissionId;
  final String examTitle;
  final double score;
  final double totalScore;
  final DateTime gradedAt;
  final List<ExamQuestionFeedback> feedback;

  const ExamResult({
    required this.submissionId,
    required this.examTitle,
    required this.score,
    required this.totalScore,
    required this.gradedAt,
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
      submissionId: (payload['submissionId'] ?? payload['id'] ?? '').toString(),
      examTitle: examTitle,
      score: _asDouble(
        payload['score'] ?? payload['studentScore'] ?? payload['totalScore'],
      ),
      totalScore: _asDouble(
        payload['totalScore'] ?? payload['maxScore'] ?? 100,
      ),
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

  static double _asDouble(dynamic value) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '') ?? 0;
  }
}
