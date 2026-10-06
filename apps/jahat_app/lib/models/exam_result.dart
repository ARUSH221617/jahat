class ExamQuestionFeedback {
  final int questionId;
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
      questionId: _asInt(json['questionId']),
      questionText: (json['questionText'] ?? '').toString(),
      userAnswer: (json['userAnswer'] ?? '').toString(),
      correctAnswer: (json['correctAnswer'] ?? '').toString(),
      isCorrect: json['isCorrect'] == true,
    );
  }

  static int _asInt(dynamic value) {
    if (value is int) return value;
    return int.tryParse(value?.toString() ?? '') ?? 0;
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
    final rawFeedback = json['feedback'];
    return ExamResult(
      submissionId: (json['submissionId'] ?? '').toString(),
      examTitle: (json['examTitle'] ?? '').toString(),
      score: _asDouble(json['score']),
      totalScore: _asDouble(json['totalScore']),
      gradedAt: DateTime.parse(
        (json['gradedAt'] ?? DateTime.now().toIso8601String()).toString(),
      ),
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
