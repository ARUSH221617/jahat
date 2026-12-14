/// Represents a quiz fetched from the API.
class QuizApiModel {
  final String id;
  final String courseId;
  final String? lessonId;
  final String title;
  final String? description;
  final String createdAt;
  final String updatedAt;

  const QuizApiModel({
    required this.id,
    required this.courseId,
    this.lessonId,
    required this.title,
    this.description,
    required this.createdAt,
    required this.updatedAt,
  });

  factory QuizApiModel.fromJson(Map<String, dynamic> json) {
    final createdAt = json['createdAt']?.toString() ?? '';
    return QuizApiModel(
      id: json['id']?.toString() ?? '',
      courseId: json['courseId']?.toString() ?? '',
      lessonId: json['lessonId']?.toString(),
      title: (json['title'] ?? json['question'] ?? '').toString(),
      description: (json['description'] ?? json['question'])?.toString(),
      createdAt: createdAt,
      updatedAt: (json['updatedAt'] ?? createdAt).toString(),
    );
  }
}
