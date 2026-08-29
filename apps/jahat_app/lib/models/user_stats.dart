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

  /// Creates a [UserStats].
  const UserStats({
    required this.averageGrade,
    required this.activeCoursesCount,
    required this.assignmentsLeft,
    required this.daysUntilExams,
  });

  /// Creates a [UserStats] from a JSON object.
  factory UserStats.fromJson(Map<String, dynamic> json) {
    return UserStats(
      averageGrade: (json['average_grade'] as num?)?.toDouble() ?? 0.0,
      activeCoursesCount: json['active_courses_count'] ?? 0,
      assignmentsLeft: json['assignments_left'] ?? 0,
      daysUntilExams: json['days_until_exams'] ?? 0,
    );
  }
}
