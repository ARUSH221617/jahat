/// Represents an overview of a quiz.
class QuizOverview {
  /// The title of the quiz.
  final String title;

  /// The number of questions in the quiz.
  final String questions;

  /// The duration of the quiz.
  final String duration;

  /// The grade received on the quiz.
  final String grade;

  /// Whether the quiz has been graded.
  final bool hasGrade;

  /// Creates a [QuizOverview].
  const QuizOverview({
    required this.title,
    required this.questions,
    required this.duration,
    required this.grade,
    required this.hasGrade,
  });
}
