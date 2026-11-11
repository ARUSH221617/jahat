/// Represents the response for lesson start/complete actions.
class LessonActionResponse {
  final int lessonId;
  final String status;
  final LessonCourseProgressSnapshot? courseProgress;

  const LessonActionResponse({
    required this.lessonId,
    required this.status,
    this.courseProgress,
  });

  factory LessonActionResponse.fromJson(
    Map<String, dynamic> json, {
    int? fallbackLessonId,
  }) {
    final progressMap = _readMap(
      json['courseProgress'] ?? json['course_progress'],
    );

    return LessonActionResponse(
      lessonId:
          _readInt(json['lessonId'] ?? json['lesson_id']) ??
          fallbackLessonId ??
          0,
      status: json['status']?.toString() ?? '',
      courseProgress: progressMap != null
          ? LessonCourseProgressSnapshot.fromJson(progressMap)
          : null,
    );
  }

  static Map<String, dynamic>? _readMap(dynamic value) {
    if (value is Map<String, dynamic>) {
      return value;
    }
    return null;
  }

  static int? _readInt(dynamic value) {
    if (value is int) {
      return value;
    }
    if (value is num) {
      return value.toInt();
    }
    if (value is String) {
      return int.tryParse(value);
    }
    return null;
  }
}

/// Minimal course progress snapshot returned by lesson actions.
class LessonCourseProgressSnapshot {
  final int courseId;
  final int completionPercent;

  const LessonCourseProgressSnapshot({
    required this.courseId,
    required this.completionPercent,
  });

  factory LessonCourseProgressSnapshot.fromJson(Map<String, dynamic> json) {
    return LessonCourseProgressSnapshot(
      courseId: _readInt(json['courseId'] ?? json['course_id']) ?? 0,
      completionPercent:
          _readInt(json['completionPercent'] ?? json['completion_percent']) ??
          0,
    );
  }

  static int? _readInt(dynamic value) {
    if (value is int) {
      return value;
    }
    if (value is num) {
      return value.toInt();
    }
    if (value is String) {
      return int.tryParse(value);
    }
    return null;
  }
}
