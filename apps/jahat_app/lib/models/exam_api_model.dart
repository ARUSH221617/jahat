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
      id: (json['id'] as num?)?.toInt() ?? 0,
      courseId: (json['courseId'] as num?)?.toInt() ?? 0,
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString(),
      startTime: json['startTime']?.toString() ?? '',
      endTime: json['endTime']?.toString() ?? '',
      durationMinutes: (json['durationMinutes'] as num?)?.toInt() ?? 0,
      createdAt: json['createdAt']?.toString() ?? '',
      updatedAt: json['updatedAt']?.toString() ?? '',
    );
  }
}
