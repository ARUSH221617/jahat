/// Represents a user's progress data point.
class UserProgress {
  /// The timestamp of the progress record.
  final DateTime timestamp;

  /// The score achieved.
  final double score;

  /// Creates a [UserProgress].
  const UserProgress({
    required this.timestamp,
    required this.score,
  });

  /// Creates a [UserProgress] from a JSON object.
  factory UserProgress.fromJson(Map<String, dynamic> json) {
    final rawTimestamp = json['timestamp'] ??
        json['date'] ??
        json['created_at'] ??
        json['at'] ??
        json['lastWatchedAt'] ??
        json['updatedAt'];

    final rawScore = json['score'] ?? json['progress'] ?? json['percentage'];

    return UserProgress(
      timestamp: _parseTimestamp(rawTimestamp),
      score: (rawScore as num?)?.toDouble() ?? 0.0,
    );
  }

  static DateTime _parseTimestamp(dynamic value) {
    if (value is int) {
      return DateTime.fromMillisecondsSinceEpoch(
        value > 1000000000000 ? value : value * 1000,
      );
    }

    if (value is String) {
      return DateTime.tryParse(value)?.toLocal() ??
          DateTime.fromMillisecondsSinceEpoch(0);
    }

    return DateTime.fromMillisecondsSinceEpoch(0);
  }
}
