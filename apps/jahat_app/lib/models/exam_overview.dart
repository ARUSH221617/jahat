/// Represents an overview of an exam.
class ExamOverview {
  /// The unique ID of the exam.
  final String id;

  /// The title of the exam.
  final String title;

  /// The date of the exam.
  final String date;

  /// The duration of the exam.
  final String duration;

  /// The grade received on the exam.
  final String grade;

  /// Whether the exam has been graded.
  final bool hasGrade;

  /// The number of quizzes in the exam.
  final int quizCount;

  /// Creates an [ExamOverview].
  const ExamOverview({
    required this.id,
    required this.title,
    required this.date,
    required this.duration,
    required this.grade,
    required this.hasGrade,
    required this.quizCount,
  });
}
