/// Represents an exam fetched from the API.
class ExamApiModel {
  final String id;
  final String courseId;
  final String title;
  final String? description;
  final String type;
  final String difficulty;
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
    this.type = 'MINI_EXAM',
    this.difficulty = 'MEDIUM',
    required this.startTime,
    required this.endTime,
    required this.durationMinutes,
    required this.createdAt,
    required this.updatedAt,
  });

  factory ExamApiModel.fromJson(Map<String, dynamic> json) {
    final createdAt = json['createdAt']?.toString() ?? '';
    final updatedAt = json['updatedAt']?.toString() ?? createdAt;
    return ExamApiModel(
      id: json['id']?.toString() ?? '',
      courseId: json['courseId']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString(),
      type: json['type']?.toString() ?? 'MINI_EXAM',
      difficulty: json['difficulty']?.toString() ?? 'MEDIUM',
      startTime: (json['startTime'] ?? createdAt).toString(),
      endTime: (json['endTime'] ?? updatedAt).toString(),
      durationMinutes:
          (json['durationMinutes'] as num?)?.toInt() ??
          (json['durationMin'] as num?)?.toInt() ??
          0,
      createdAt: createdAt,
      updatedAt: updatedAt,
    );
  }
}
