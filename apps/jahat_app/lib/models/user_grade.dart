/// Represents a user's grade in a subject.
class UserGrade {
  /// The subject name.
  final String subject;

  /// The grade achieved.
  final double grade;

  /// Creates a [UserGrade].
  const UserGrade({
    required this.subject,
    required this.grade,
  });

  /// Creates a [UserGrade] from a JSON object.
  factory UserGrade.fromJson(Map<String, dynamic> json) {
    return UserGrade(
      subject: (json['subject'] ?? json['title'] ?? json['name'] ?? '').toString(),
      grade: ((json['grade'] ?? json['score']) as num?)?.toDouble() ?? 0.0,
    );
  }
}
