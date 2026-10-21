import 'package:jahat/models/instructor.dart';
import 'package:jahat/models/lesson.dart';

/// Represents a course.
class Course {
  /// The unique identifier of the course.
  final int id;

  /// The title of the course.
  final String title;

  /// The description of the course.
  final String? description;

  /// The long description of the course.
  final String? longDescription;

  /// The level of the course.
  final String level;

  /// The type of the course.
  final String type;

  /// The instructor of the course.
  final Instructor instructor;

  /// The URL of the course image.
  final String? imageUrl;

  /// The creation date of the course.
  final String createdAt;

  /// The last update date of the course.
  final String updatedAt;

  /// The list of lessons in the course.
  final List<Lesson> lessons;

  /// Creates a [Course].
  const Course({
    required this.id,
    required this.title,
    this.description,
    this.longDescription,
    required this.level,
    required this.type,
    required this.instructor,
    this.imageUrl,
    required this.createdAt,
    required this.updatedAt,
    this.lessons = const [],
  });

  /// Creates a [Course] from a JSON object.
  factory Course.fromJson(Map<String, dynamic> json) {
    return Course(
      id: json['id'] as int,
      title: json['title'] as String,
      description: json['description'] as String?,
      longDescription: json['long_description'] as String?,
      level: json['level'] as String,
      type: json['type'] as String,
      instructor: Instructor.fromJson(
        json['instructor'] as Map<String, dynamic>,
      ),
      imageUrl: json['image_url'] as String?,
      createdAt: json['created_at'] as String,
      updatedAt: json['updated_at'] as String,
      lessons:
          (json['lessons'] as List<dynamic>?)
              ?.map(
                (lessonJson) =>
                    Lesson.fromJson(lessonJson as Map<String, dynamic>),
              )
              .toList() ??
          [],
    );
  }

  /// Calculates the total duration of all lessons in the course
  /// Returns a formatted string representing the total duration
  String getDurationOfCourse() {
    if (lessons.isEmpty) return '00:00:00';

    int totalSeconds = 0;
    for (final lesson in lessons) {
      if (lesson.duration != null) {
        // Parse duration string in format "HH:MM:SS" or "MM:SS"
        final parts = lesson.duration!.split(':');
        if (parts.length == 3) {
          // Format is HH:MM:SS
          final hours = int.tryParse(parts[0]) ?? 0;
          final minutes = int.tryParse(parts[1]) ?? 0;
          final seconds = int.tryParse(parts[2]) ?? 0;
          totalSeconds += (hours * 3600) + (minutes * 60) + seconds;
        } else if (parts.length == 2) {
          // Format is MM:SS
          final minutes = int.tryParse(parts[0]) ?? 0;
          final seconds = int.tryParse(parts[1]) ?? 0;
          totalSeconds += (minutes * 60) + seconds;
        }
      }
    }

    final hours = (totalSeconds ~/ 3600);
    final minutes = ((totalSeconds % 3600) ~/ 60);
    final seconds = totalSeconds % 60;

    return '${hours.toString().padLeft(2, '0')}:${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
  }

  /// Checks if all lessons in the course are completed
  bool get isComplete {
    if (lessons.isEmpty) return true;
    return lessons.every((lesson) => lesson.isCompleted);
  }

  /// Calculates the progress percentage of the course based on completed lessons
  int getProgressPercentage() {
    if (lessons.isEmpty) return 100;

    int completedLessons = lessons.where((lesson) => lesson.isCompleted).length;
    return ((completedLessons / lessons.length) * 100).round();
  }
}
