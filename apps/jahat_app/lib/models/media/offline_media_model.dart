import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/video_chapter.dart';

/// Status of offline downloaded media asset.
enum OfflineMediaStatus {
  queued,
  downloading,
  completed,
  paused,
  failed,
  expired;

  String toDbString() => name.toUpperCase();

  static OfflineMediaStatus fromDbString(String? value) {
    if (value == null) return OfflineMediaStatus.queued;
    switch (value.toUpperCase()) {
      case 'QUEUED':
        return OfflineMediaStatus.queued;
      case 'DOWNLOADING':
        return OfflineMediaStatus.downloading;
      case 'COMPLETED':
        return OfflineMediaStatus.completed;
      case 'PAUSED':
        return OfflineMediaStatus.paused;
      case 'FAILED':
        return OfflineMediaStatus.failed;
      case 'EXPIRED':
        return OfflineMediaStatus.expired;
      default:
        return OfflineMediaStatus.queued;
    }
  }
}

/// Represents an encrypted offline HLS video lesson on local storage.
@immutable
class OfflineMediaModel {
  final String lessonId;
  final String courseId;
  final String assetId;
  final String lessonTitle;
  final String courseTitle;
  final int durationSec;
  final int totalBytes;
  final int downloadedBytes;
  final OfflineMediaStatus status;
  final String localFolderPath;
  final String localPlaylistPath;
  final String encryptedKeyHex;
  final DateTime keyExpiresAt;
  final String? chaptersJson;
  final String? quizzesJson;
  final DateTime createdAt;
  final DateTime? completedAt;

  const OfflineMediaModel({
    required this.lessonId,
    required this.courseId,
    required this.assetId,
    required this.lessonTitle,
    required this.courseTitle,
    required this.durationSec,
    required this.totalBytes,
    this.downloadedBytes = 0,
    required this.status,
    required this.localFolderPath,
    required this.localPlaylistPath,
    required this.encryptedKeyHex,
    required this.keyExpiresAt,
    this.chaptersJson,
    this.quizzesJson,
    required this.createdAt,
    this.completedAt,
  });

  /// Whether the timed license for offline playback has expired.
  bool get isExpired => DateTime.now().isAfter(keyExpiresAt);

  /// Download progress ratio between 0.0 and 1.0.
  double get progress {
    if (totalBytes <= 0) return 0.0;
    return (downloadedBytes / totalBytes).clamp(0.0, 1.0);
  }

  /// Human-readable remaining license validity in days.
  int get remainingLicenseDays {
    final diff = keyExpiresAt.difference(DateTime.now()).inDays;
    return diff < 0 ? 0 : diff;
  }

  /// Deserialized video chapters list.
  List<VideoChapter> get parsedChapters {
    if (chaptersJson == null || chaptersJson!.isEmpty) return const [];
    try {
      final decoded = jsonDecode(chaptersJson!);
      if (decoded is List) {
        return decoded
            .map((item) => VideoChapter.fromJson(item as Map<String, dynamic>))
            .toList();
      }
    } catch (_) {}
    return const [];
  }

  /// Deserialized in-video quizzes list.
  List<InVideoQuiz> get parsedQuizzes {
    if (quizzesJson == null || quizzesJson!.isEmpty) return const [];
    try {
      final decoded = jsonDecode(quizzesJson!);
      if (decoded is List) {
        return decoded
            .map((item) => InVideoQuiz.fromJson(item as Map<String, dynamic>))
            .toList();
      }
    } catch (_) {}
    return const [];
  }

  OfflineMediaModel copyWith({
    String? lessonId,
    String? courseId,
    String? assetId,
    String? lessonTitle,
    String? courseTitle,
    int? durationSec,
    int? totalBytes,
    int? downloadedBytes,
    OfflineMediaStatus? status,
    String? localFolderPath,
    String? localPlaylistPath,
    String? encryptedKeyHex,
    DateTime? keyExpiresAt,
    String? chaptersJson,
    String? quizzesJson,
    DateTime? createdAt,
    DateTime? completedAt,
  }) {
    return OfflineMediaModel(
      lessonId: lessonId ?? this.lessonId,
      courseId: courseId ?? this.courseId,
      assetId: assetId ?? this.assetId,
      lessonTitle: lessonTitle ?? this.lessonTitle,
      courseTitle: courseTitle ?? this.courseTitle,
      durationSec: durationSec ?? this.durationSec,
      totalBytes: totalBytes ?? this.totalBytes,
      downloadedBytes: downloadedBytes ?? this.downloadedBytes,
      status: status ?? this.status,
      localFolderPath: localFolderPath ?? this.localFolderPath,
      localPlaylistPath: localPlaylistPath ?? this.localPlaylistPath,
      encryptedKeyHex: encryptedKeyHex ?? this.encryptedKeyHex,
      keyExpiresAt: keyExpiresAt ?? this.keyExpiresAt,
      chaptersJson: chaptersJson ?? this.chaptersJson,
      quizzesJson: quizzesJson ?? this.quizzesJson,
      createdAt: createdAt ?? this.createdAt,
      completedAt: completedAt ?? this.completedAt,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'lesson_id': lessonId,
      'course_id': courseId,
      'asset_id': assetId,
      'lesson_title': lessonTitle,
      'course_title': courseTitle,
      'duration_sec': durationSec,
      'total_bytes': totalBytes,
      'downloaded_bytes': downloadedBytes,
      'status': status.toDbString(),
      'local_folder_path': localFolderPath,
      'local_playlist_path': localPlaylistPath,
      'encrypted_key_hex': encryptedKeyHex,
      'key_expires_at': keyExpiresAt.toIso8601String(),
      'chapters_json': chaptersJson,
      'quizzes_json': quizzesJson,
      'created_at': createdAt.toIso8601String(),
      'completed_at': completedAt?.toIso8601String(),
    };
  }

  factory OfflineMediaModel.fromMap(Map<String, dynamic> map) {
    return OfflineMediaModel(
      lessonId: map['lesson_id'] as String,
      courseId: map['course_id'] as String,
      assetId: map['asset_id'] as String,
      lessonTitle: map['lesson_title'] as String,
      courseTitle: map['course_title'] as String,
      durationSec: (map['duration_sec'] as num).toInt(),
      totalBytes: (map['total_bytes'] as num).toInt(),
      downloadedBytes: (map['downloaded_bytes'] as num?)?.toInt() ?? 0,
      status: OfflineMediaStatus.fromDbString(map['status'] as String?),
      localFolderPath: map['local_folder_path'] as String,
      localPlaylistPath: map['local_playlist_path'] as String,
      encryptedKeyHex: map['encrypted_key_hex'] as String,
      keyExpiresAt: DateTime.parse(map['key_expires_at'] as String),
      chaptersJson: map['chapters_json'] as String?,
      quizzesJson: map['quizzes_json'] as String?,
      createdAt: DateTime.parse(map['created_at'] as String),
      completedAt: map['completed_at'] != null
          ? DateTime.tryParse(map['completed_at'] as String)
          : null,
    );
  }

  Map<String, dynamic> toJson() => toMap();

  factory OfflineMediaModel.fromJson(Map<String, dynamic> json) =>
      OfflineMediaModel.fromMap(json);
}
