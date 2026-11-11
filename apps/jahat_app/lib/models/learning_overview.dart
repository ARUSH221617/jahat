/// Represents the aggregated learning overview for a user.
class LearningOverview {
  final int activeCoursesCount;
  final double completionRate;
  final List<String> weakSkills;
  final List<OverviewExam> upcomingExams;

  const LearningOverview({
    required this.activeCoursesCount,
    required this.completionRate,
    required this.weakSkills,
    required this.upcomingExams,
  });

  factory LearningOverview.fromJson(Map<String, dynamic> json) {
    final rawWeakSkills = json['weakSkills'] ?? json['weak_skills'] ?? [];
    final rawUpcomingExams =
        json['upcomingExams'] ?? json['upcoming_exams'] ?? [];

    return LearningOverview(
      activeCoursesCount:
          _readInt(
            json['activeCoursesCount'] ?? json['active_courses_count'],
          ) ??
          0,
      completionRate:
          _readDouble(json['completionRate'] ?? json['completion_rate']) ?? 0,
      weakSkills: _readStringList(rawWeakSkills),
      upcomingExams: _readList(rawUpcomingExams)
          .map((item) => OverviewExam.fromJson(_readMap(item)))
          .toList(),
    );
  }

  static List<dynamic> _readList(dynamic value) {
    return value is List ? value : const [];
  }

  static Map<String, dynamic> _readMap(dynamic value) {
    if (value is Map<String, dynamic>) {
      return value;
    }
    if (value is Map) {
      return Map<String, dynamic>.from(value);
    }
    return const {};
  }

  static List<String> _readStringList(dynamic value) {
    return _readList(value).map((item) => item.toString()).toList();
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

  static double? _readDouble(dynamic value) {
    if (value is double) {
      return value;
    }
    if (value is num) {
      return value.toDouble();
    }
    if (value is String) {
      return double.tryParse(value);
    }
    return null;
  }
}

/// Represents an upcoming exam item in the learning overview.
class OverviewExam {
  final int id;
  final int? courseId;
  final String title;
  final String startTime;
  final int durationMinutes;

  const OverviewExam({
    required this.id,
    required this.title,
    required this.startTime,
    required this.durationMinutes,
    this.courseId,
  });

  factory OverviewExam.fromJson(Map<String, dynamic> json) {
    return OverviewExam(
      id: _readInt(json['id']) ?? 0,
      courseId: _readInt(json['courseId'] ?? json['course_id']),
      title: json['title']?.toString() ?? '',
      startTime:
          json['startTime']?.toString() ?? json['start_time']?.toString() ?? '',
      durationMinutes:
          _readInt(json['durationMinutes'] ?? json['duration_minutes']) ?? 0,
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
