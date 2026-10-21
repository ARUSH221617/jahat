/// Represents the user's statistics.
class UserStats {
  /// The average grade of the user.
  final double averageGrade;

  /// The number of active courses.
  final int activeCoursesCount;

  /// The number of assignments left.
  final int assignmentsLeft;

  /// The days until the next exam.
  final int daysUntilExams;

  /// Total study time in minutes.
  final int studyTimeMinutes;

  /// Completed quizzes/tests count.
  final int completedTests;

  /// Answer accuracy percentage (0.0 to 100.0).
  final double accuracy;

  /// Returns study time in hours.
  double get studyTimeHours => studyTimeMinutes / 60.0;

  /// Creates a [UserStats].
  const UserStats({
    required this.averageGrade,
    required this.activeCoursesCount,
    required this.assignmentsLeft,
    required this.daysUntilExams,
    this.studyTimeMinutes = 0,
    this.completedTests = 0,
    this.accuracy = 0.0,
  });

  /// Creates a [UserStats] from a JSON object.
  factory UserStats.fromJson(Map<String, dynamic> json) {
    final studyMinutes =
        json['study_time_minutes'] ??
        json['studyTimeMinutes'] ??
        (json['study_time_hours'] != null
            ? ((json['study_time_hours'] as num) * 60).toInt()
            : 0);

    return UserStats(
      averageGrade: (json['average_grade'] as num?)?.toDouble() ?? 0.0,
      activeCoursesCount: (json['active_courses_count'] as num?)?.toInt() ?? 0,
      assignmentsLeft: (json['assignments_left'] as num?)?.toInt() ?? 0,
      daysUntilExams: (json['days_until_exams'] as num?)?.toInt() ?? 0,
      studyTimeMinutes: studyMinutes is num ? studyMinutes.toInt() : 0,
      completedTests:
          ((json['completed_tests'] ?? json['completedTests'] ?? 0) as num)
              .toInt(),
      accuracy:
          (json['accuracy'] as num?)?.toDouble() ??
          (json['average_grade'] as num?)?.toDouble() ??
          0.0,
    );
  }
}
