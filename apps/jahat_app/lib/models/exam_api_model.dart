/// Represents an exam fetched from the API.
class ExamApiModel {
  final int id;
  final int courseId;
  final String title;
  final String? description;
  final String startTime;
  final String endTime;
  final int durationMinutes;
  final String createdAt;
  final String updatedAt;

  const ExamApiModel({
    required this.id,
    required this.courseId,
    required this.title,
    this.description,
    required this.startTime,
    required this.endTime,
    required this.durationMinutes,
    required this.createdAt,
    required this.updatedAt,
  });

  factory ExamApiModel.fromJson(Map<String, dynamic> json) {
    return ExamApiModel(
      id: json['id'] ?? 0,
      courseId: json['courseId'] ?? 0,
      title: json['title'] ?? '',
      description: json['description'],
      startTime: json['startTime'] ?? '',
      endTime: json['endTime'] ?? '',
      durationMinutes: json['durationMinutes'] ?? 0,
      createdAt: json['createdAt'] ?? '',
      updatedAt: json['updatedAt'] ?? '',
    );
  }
}
