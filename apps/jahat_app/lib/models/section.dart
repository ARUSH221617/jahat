import 'package:jahat/models/lesson.dart';

class CourseSectionModel {
  final int id;
  final String title;
  final int courseId;
  final List<Lesson> lessons;

  const CourseSectionModel({
    required this.id,
    required this.title,
    required this.courseId,
    required this.lessons,
  });

  factory CourseSectionModel.fromJson(Map<String, dynamic> json) {
    return CourseSectionModel(
      id: (json['id'] as num?)?.toInt() ?? 0,
      title: json['title']?.toString() ?? '',
      courseId: (json['course_id'] as num?)?.toInt() ?? 0,
      lessons:
          (json['lessons'] as List?)
              ?.whereType<Map<String, dynamic>>()
              .map((lesson) => Lesson.fromJson(lesson))
              .toList() ??
          [],
    );
  }
}
