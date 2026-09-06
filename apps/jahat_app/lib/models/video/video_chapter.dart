import 'package:flutter/foundation.dart';

/// Represents a chapter segment in an educational video lesson.
@immutable
class VideoChapter {
  final String id;
  final String title;
  final int startSeconds;
  final int endSeconds;
  final String? description;

  const VideoChapter({
    required this.id,
    required this.title,
    required this.startSeconds,
    required this.endSeconds,
    this.description,
  });

  factory VideoChapter.fromJson(Map<String, dynamic> json) {
    return VideoChapter(
      id: json['id']?.toString() ?? '',
      title: json['title'] ?? '',
      startSeconds: (json['startSeconds'] is num)
          ? (json['startSeconds'] as num).toInt()
          : 0,
      endSeconds:
          (json['endSeconds'] is num) ? (json['endSeconds'] as num).toInt() : 0,
      description: json['description'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'startSeconds': startSeconds,
      'endSeconds': endSeconds,
      if (description != null) 'description': description,
    };
  }
}
