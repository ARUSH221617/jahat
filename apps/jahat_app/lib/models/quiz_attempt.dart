/// Represents a quiz attempt.
class QuizAttempt {
  final int quizId;
  final String attemptToken;
  final String status;
  final int? score;
  final int? totalScore;
  final double? percentScore;
  final String? startedAt;
  final String? submittedAt;

  const QuizAttempt({
    required this.quizId,
    required this.attemptToken,
    required this.status,
    this.score,
    this.totalScore,
    this.percentScore,
    this.startedAt,
    this.submittedAt,
  });

  factory QuizAttempt.fromJson(Map<String, dynamic> json) {
    return QuizAttempt(
      quizId: _readInt(json['quizId'] ?? json['quiz_id']) ?? 0,
      attemptToken: json['attemptToken']?.toString() ??
          json['attempt_token']?.toString() ??
          '',
      status: json['status']?.toString() ?? '',
      score: _readInt(json['score']),
      totalScore: _readInt(json['totalScore'] ?? json['total_score']),
      percentScore: _readDouble(json['percentScore'] ?? json['percent_score']),
      startedAt:
          json['startedAt']?.toString() ?? json['started_at']?.toString(),
      submittedAt:
          json['submittedAt']?.toString() ?? json['submitted_at']?.toString(),
    );
  }

  static int? _readInt(dynamic value) {
    if (value is int) {
      return value;
    }
    if (value is num) {
      return value.toInt();
    }
    if (value is String) {
      return int.tryParse(value);
    }
    return null;
  }

  static double? _readDouble(dynamic value) {
    if (value is double) {
      return value;
    }
    if (value is num) {
      return value.toDouble();
    }
    if (value is String) {
      return double.tryParse(value);
    }
    return null;
  }
}

/// Represents a quiz answer input payload.
class QuizAnswerInput {
  final int questionId;
  final String answer;

  const QuizAnswerInput({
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
