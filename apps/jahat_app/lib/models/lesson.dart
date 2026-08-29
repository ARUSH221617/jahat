import 'package:flutter/material.dart';

enum CourseLessonType {
  meet,
  video,
  audio,
  exam,
  preview,
}

/// Extension to add type helpers
extension CourseLessonTypeX on CourseLessonType {
  /// Display name in Farsi
  String get displayName {
    switch (this) {
      case CourseLessonType.meet:
        return 'جلسه آنلاین';
      case CourseLessonType.video:
        return 'ویدیو';
      case CourseLessonType.audio:
        return 'صوت';
      case CourseLessonType.exam:
        return 'آزمون';
      case CourseLessonType.preview:
        return 'پیش‌نمایش';
    }
  }

  /// Icon for each lesson type
  IconData get icon {
    switch (this) {
      case CourseLessonType.meet:
        return Icons.videocam_rounded;
      case CourseLessonType.video:
        return Icons.play_circle_fill_rounded;
      case CourseLessonType.audio:
        return Icons.audiotrack_rounded;
      case CourseLessonType.exam:
        return Icons.assignment_rounded;
      case CourseLessonType.preview:
        return Icons.visibility_rounded;
    }
  }
}

class Lesson {
  final int id;
  final String title;
  final CourseLessonType type;
  final String? description;
  final String? thumbnailUrl;
  final String? duration;
  final String? url;
  final int sectionId;
  final bool isFree;

  final bool? _isCompleted;
  final String? _progress;

  const Lesson({
    required this.id,
    required this.title,
    required this.type,
    this.description,
    this.thumbnailUrl,
    this.duration,
    this.url,
    required this.sectionId,
    this.isFree = false,
    bool? isCompleted,
    String? progress,
  })  : _isCompleted = isCompleted,
        _progress = progress;

  bool get isCompleted => _isCompleted ?? false;

  String get progress => _progress ?? '0٪ تکمیل شده';

  factory Lesson.fromJson(Map<String, dynamic> json) {
    final CourseLessonType type;

    switch (json['type'].toString()) {
      case 'VIDEO':
        type = CourseLessonType.video;
        break;
      case 'AUDIO':
        type = CourseLessonType.audio;
        break;
      case 'MEET':
        type = CourseLessonType.meet;
        break;
      case 'EXAM':
        type = CourseLessonType.exam;
        break;
      case 'PREVIEW':
      default:
        type = CourseLessonType.preview;
        break;
    }

    return Lesson(
      id: json['id'] ?? 0,
      title: json['title'] ?? '',
      type: type,
      description: json['description']?.toString(),
      thumbnailUrl: json['thumbnail_url']?.toString(),
      duration: json['duration']?.toString(),
      url: json['url']?.toString(),
      sectionId: json['section_id'] ?? 0,
      isFree: json['is_free'] == 1,
      isCompleted: json['is_completed'] == 1,
      progress: json['progress']?.toString(),
    );
  }
}
