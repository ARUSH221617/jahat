/// Represents a quiz fetched from the API.
class QuizApiModel {
  final int id;
  final int courseId;
  final String title;
  final String? description;
  final String createdAt;
  final String updatedAt;

  const QuizApiModel({
    required this.id,
    required this.courseId,
    required this.title,
    this.description,
    required this.createdAt,
    required this.updatedAt,
  });

  factory QuizApiModel.fromJson(Map<String, dynamic> json) {
    return QuizApiModel(
      id: json['id'] ?? 0,
      courseId: json['courseId'] ?? 0,
      title: json['title'] ?? '',
      description: json['description'],
      createdAt: json['createdAt'] ?? '',
      updatedAt: json['updatedAt'] ?? '',
    );
  }
}
