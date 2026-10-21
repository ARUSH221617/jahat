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
      id: (json['id'] as num?)?.toInt() ?? 0,
      courseId: (json['courseId'] as num?)?.toInt() ?? 0,
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString(),
      createdAt: json['createdAt']?.toString() ?? '',
      updatedAt: json['updatedAt']?.toString() ?? '',
    );
  }
}
