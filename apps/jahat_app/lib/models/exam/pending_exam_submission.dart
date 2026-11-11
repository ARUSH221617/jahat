import 'dart:convert';

/// Model representing an offline pending exam submission queued for synchronization.
class PendingExamSubmission {
  final String id;
  final String examId;
  final List<dynamic> answers;
  final String? paperAttachmentUrl;
  final int? timeSpentSeconds;
  final String? submissionToken;
  final DateTime createdAt;
  final bool isSynced;
  final DateTime? syncedAt;

  DateTime get queuedAt => createdAt;

  PendingExamSubmission({
    required this.id,
    required this.examId,
    required this.answers,
    this.paperAttachmentUrl,
    this.timeSpentSeconds,
    this.submissionToken,
    DateTime? createdAt,
    DateTime? queuedAt,
    this.isSynced = false,
    this.syncedAt,
  }) : createdAt = queuedAt ?? createdAt ?? DateTime.now();

  /// Factory creating an instance from database row or map.
  factory PendingExamSubmission.fromMap(Map<String, dynamic> map) {
    List<dynamic> parsedAnswers = [];
    if (map['answers_json'] != null) {
      try {
        final decoded = jsonDecode(map['answers_json'] as String);
        if (decoded is List) {
          parsedAnswers = decoded;
        }
      } catch (_) {}
    } else if (map['answers'] != null) {
      if (map['answers'] is List) {
        parsedAnswers = map['answers'] as List;
      } else if (map['answers'] is String) {
        try {
          final decoded = jsonDecode(map['answers'] as String);
          if (decoded is List) parsedAnswers = decoded;
        } catch (_) {}
      }
    }

    return PendingExamSubmission(
      id: (map['id'] ?? map['submission_id'] ?? '').toString(),
      examId: (map['exam_id'] ?? map['examId'] ?? '').toString(),
      answers: parsedAnswers,
      paperAttachmentUrl:
          (map['paper_attachment_url'] ?? map['paperAttachmentUrl']) as String?,
      timeSpentSeconds: map['time_spent_seconds'] is int
          ? map['time_spent_seconds'] as int
          : (map['timeSpentSeconds'] is int
                ? map['timeSpentSeconds'] as int
                : int.tryParse(
                    map['time_spent_seconds']?.toString() ??
                        map['timeSpentSeconds']?.toString() ??
                        '',
                  )),
      submissionToken:
          (map['submission_token'] ?? map['submissionToken']) as String?,
      createdAt: (map['queued_at'] ?? map['created_at']) != null
          ? DateTime.tryParse(
                  (map['queued_at'] ?? map['created_at']).toString(),
                ) ??
                DateTime.now()
          : ((map['queuedAt'] ?? map['createdAt']) != null
                ? DateTime.tryParse(
                        (map['queuedAt'] ?? map['createdAt']).toString(),
                      ) ??
                      DateTime.now()
                : DateTime.now()),
      isSynced:
          (map['is_synced'] == 1 ||
          map['is_synced'] == true ||
          map['isSynced'] == true ||
          map['synced'] == 1 ||
          map['synced'] == true),
      syncedAt: map['synced_at'] != null
          ? DateTime.tryParse(map['synced_at'].toString())
          : (map['syncedAt'] != null
                ? DateTime.tryParse(map['syncedAt'].toString())
                : null),
    );
  }

  /// Converts to database row format.
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'exam_id': examId,
      'answers_json': jsonEncode(answers),
      'paper_attachment_url': paperAttachmentUrl,
      'time_spent_seconds': timeSpentSeconds,
      'submission_token': submissionToken,
      'queued_at': createdAt.toIso8601String(),
      'created_at': createdAt.toIso8601String(),
      'synced': isSynced ? 1 : 0,
      'is_synced': isSynced ? 1 : 0,
      'synced_at': syncedAt?.toIso8601String(),
    };
  }

  factory PendingExamSubmission.fromJson(Map<String, dynamic> json) =>
      PendingExamSubmission.fromMap(json);

  Map<String, dynamic> toJson() => toMap();

  PendingExamSubmission copyWith({
    String? id,
    String? examId,
    List<dynamic>? answers,
    String? paperAttachmentUrl,
    int? timeSpentSeconds,
    String? submissionToken,
    DateTime? createdAt,
    DateTime? queuedAt,
    bool? isSynced,
    DateTime? syncedAt,
  }) {
    return PendingExamSubmission(
      id: id ?? this.id,
      examId: examId ?? this.examId,
      answers: answers ?? this.answers,
      paperAttachmentUrl: paperAttachmentUrl ?? this.paperAttachmentUrl,
      timeSpentSeconds: timeSpentSeconds ?? this.timeSpentSeconds,
      submissionToken: submissionToken ?? this.submissionToken,
      createdAt: queuedAt ?? createdAt ?? this.createdAt,
      isSynced: isSynced ?? this.isSynced,
      syncedAt: syncedAt ?? this.syncedAt,
    );
  }

  /// Map-like index access for maximum compatibility.
  dynamic operator [](String key) {
    switch (key) {
      case 'id':
      case 'submission_id':
        return id;
      case 'exam_id':
      case 'examId':
        return examId;
      case 'answers':
      case 'answers_json':
        return answers;
      case 'paper_attachment_url':
      case 'paperAttachmentUrl':
        return paperAttachmentUrl;
      case 'time_spent_seconds':
      case 'timeSpentSeconds':
        return timeSpentSeconds;
      case 'submission_token':
      case 'submissionToken':
        return submissionToken;
      case 'created_at':
      case 'createdAt':
        return createdAt;
      case 'is_synced':
      case 'isSynced':
        return isSynced;
      case 'synced_at':
      case 'syncedAt':
        return syncedAt;
      default:
        return null;
    }
  }
}
