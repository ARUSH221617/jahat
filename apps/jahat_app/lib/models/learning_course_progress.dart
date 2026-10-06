/// Represents the learning progress for a single course.
class LearningCourseProgress {
  final int courseId;
  final String enrollmentStatus;
  final int completionPercent;
  final int completedLessons;
  final int totalLessons;
  final QuizStats quizStats;
  final String? updatedAt;

  const LearningCourseProgress({
    required this.courseId,
    required this.enrollmentStatus,
    required this.completionPercent,
    required this.completedLessons,
    required this.totalLessons,
    required this.quizStats,
    this.updatedAt,
  });

  factory LearningCourseProgress.fromJson(Map<String, dynamic> json) {
    return LearningCourseProgress(
      courseId: _readInt(json['courseId'] ?? json['course_id']) ?? 0,
      enrollmentStatus:
          json['enrollmentStatus']?.toString() ??
          json['enrollment_status']?.toString() ??
          'not_enrolled',
      completionPercent:
          _readInt(json['completionPercent'] ?? json['completion_percent']) ??
          0,
      completedLessons:
          _readInt(json['completedLessons'] ?? json['completed_lessons']) ?? 0,
      totalLessons:
          _readInt(json['totalLessons'] ?? json['total_lessons']) ?? 0,
      quizStats: QuizStats.fromJson(
        _readMap(json['quizStats'] ?? json['quiz_stats']),
      ),
      updatedAt:
          json['updatedAt']?.toString() ?? json['updated_at']?.toString(),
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

  static Map<String, dynamic> _readMap(dynamic value) {
    if (value is Map<String, dynamic>) {
      return value;
    }
    if (value is Map) {
      return Map<String, dynamic>.from(value);
    }
    return const {};
  }
}

/// Aggregated quiz statistics for a course.
class QuizStats {
  final int attempted;
  final double averageScore;
  final int bestScore;

  const QuizStats({
    required this.attempted,
    required this.averageScore,
    required this.bestScore,
  });

  factory QuizStats.fromJson(Map<String, dynamic> json) {
    return QuizStats(
      attempted: _readInt(json['attempted']) ?? 0,
      averageScore:
          _readDouble(json['averageScore'] ?? json['average_score']) ?? 0,
      bestScore: _readInt(json['bestScore'] ?? json['best_score']) ?? 0,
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
