import 'package:flutter/foundation.dart';

/// Represents a chapter segment in an educational video lesson.
@immutable
class VideoChapter {
  final String id;
  final String title;
  final int startSeconds;
  final int endSeconds;
  final String? description;
  final bool allowSkip;
  final String? thumbnailUrl;

  const VideoChapter({
    required this.id,
    required this.title,
    required this.startSeconds,
    required this.endSeconds,
    this.description,
    this.allowSkip = true,
    this.thumbnailUrl,
  });

  /// Total duration of the chapter in seconds.
  int get durationSeconds =>
      (endSeconds - startSeconds).clamp(0, 86400).toInt();

  /// Start timestamp in milliseconds for high-precision scrubbers.
  int get startMilliseconds => startSeconds * 1000;

  /// End timestamp in milliseconds for high-precision scrubbers.
  int get endMilliseconds => endSeconds * 1000;

  /// Checks whether given video playback seconds falls within this chapter.
  bool containsSeconds(int seconds) =>
      seconds >= startSeconds && seconds <= endSeconds;

  /// Checks whether given video playback milliseconds falls within this chapter.
  bool containsMilliseconds(int ms) =>
      ms >= startMilliseconds && ms <= endMilliseconds;

  /// Checks whether given playback Duration falls within this chapter.
  bool containsPosition(Duration position) =>
      containsSeconds(position.inSeconds);

  VideoChapter copyWith({
    String? id,
    String? title,
    int? startSeconds,
    int? endSeconds,
    String? description,
    bool? allowSkip,
    String? thumbnailUrl,
  }) {
    return VideoChapter(
      id: id ?? this.id,
      title: title ?? this.title,
      startSeconds: startSeconds ?? this.startSeconds,
      endSeconds: endSeconds ?? this.endSeconds,
      description: description ?? this.description,
      allowSkip: allowSkip ?? this.allowSkip,
      thumbnailUrl: thumbnailUrl ?? this.thumbnailUrl,
    );
  }

  factory VideoChapter.fromJson(Map<String, dynamic> json) {
    return VideoChapter(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      startSeconds: (json['startSeconds'] is num)
          ? (json['startSeconds'] as num).toInt()
          : 0,
      endSeconds: (json['endSeconds'] is num)
          ? (json['endSeconds'] as num).toInt()
          : 0,
      description: json['description']?.toString(),
      allowSkip: json['allowSkip'] is bool ? json['allowSkip'] as bool : true,
      thumbnailUrl: (json['thumbnailUrl'] ?? json['thumbnail'])?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'startSeconds': startSeconds,
      'endSeconds': endSeconds,
      if (description != null) 'description': description,
      'allowSkip': allowSkip,
      if (thumbnailUrl != null) 'thumbnailUrl': thumbnailUrl,
    };
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is VideoChapter &&
          runtimeType == other.runtimeType &&
          id == other.id &&
          startSeconds == other.startSeconds &&
          endSeconds == other.endSeconds;

  @override
  int get hashCode => Object.hash(id, startSeconds, endSeconds);

  @override
  String toString() =>
      'VideoChapter(id: $id, title: $title, $startSeconds-$endSeconds s)';
}
