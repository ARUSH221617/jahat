/// Represents a user's recent activity.
class UserActivity {
  /// The type of activity (e.g., 'course', 'exam').
  final String type;

  /// The title of the activity.
  final String title;

  /// The status of the activity.
  final String status;

  /// The timestamp of the activity.
  final String timestamp;

  /// Activity progress normalized to `0..1`.
  ///
  /// This value is optional to keep backward compatibility with older payloads.
  final double? progress;

  /// Creates a [UserActivity].
  const UserActivity({
    required this.type,
    required this.title,
    required this.status,
    required this.timestamp,
    this.progress,
  });

  /// Creates a [UserActivity] from a JSON object.
  factory UserActivity.fromJson(Map<String, dynamic> json) {
    final rawProgress = json['progress'] ?? json['percentage'];

    return UserActivity(
      type: (json['type'] ?? json['action'] ?? '').toString(),
      title: (json['title'] ?? json['name'] ?? json['lessonId'] ?? '')
          .toString(),
      status:
          (json['status'] ??
                  (json['completed'] == true ? 'completed' : 'in_progress'))
              .toString(),
      timestamp:
          (json['timestamp'] ??
                  json['createdAt'] ??
                  json['lastWatchedAt'] ??
                  '')
              .toString(),
      progress: _parseProgress(rawProgress),
    );
  }

  /// Converts this model to JSON.
  Map<String, dynamic> toJson() {
    return {
      'type': type,
      'title': title,
      'status': status,
      'timestamp': timestamp,
      'progress': progress,
    };
  }

  static double? _parseProgress(dynamic value) {
    if (value == null) return null;

    final parsed = switch (value) {
      num n => n.toDouble(),
      String s => double.tryParse(s),
      _ => null,
    };

    if (parsed == null) return null;

    // Support legacy `percentage` shape (0..100) while storing normalized 0..1.
    return parsed > 1 ? parsed / 100 : parsed;
  }
}
