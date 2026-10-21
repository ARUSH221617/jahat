import 'package:flutter/foundation.dart';

/// Represents a timestamped comment or Q&A question attached to a specific video second.
@immutable
class TimestampComment {
  final String id;
  final String lessonId;
  final String userId;
  final String userName;
  final String? userAvatar;
  final int timestampSeconds;
  final String content;
  final DateTime createdAt;
  final bool isInstructor;
  final bool isQuestion;
  final bool isResolved;
  final String? replyToId;
  final String? replyText;
  final String? repliedByName;

  String? get instructorReply => replyText;

  const TimestampComment({
    required this.id,
    required this.lessonId,
    required this.userId,
    required this.userName,
    this.userAvatar,
    required this.timestampSeconds,
    required this.content,
    required this.createdAt,
    this.isInstructor = false,
    this.isQuestion = true,
    this.isResolved = false,
    this.replyToId,
    String? replyText,
    this.repliedByName,
    String? instructorReply,
  }) : replyText = replyText ?? instructorReply;

  /// Formatted minute:second timestamp (e.g. 02:45).
  String get formattedTimestamp {
    final m = (timestampSeconds ~/ 60).toString().padLeft(2, '0');
    final s = (timestampSeconds % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  TimestampComment copyWith({
    String? id,
    String? lessonId,
    String? userId,
    String? userName,
    String? userAvatar,
    int? timestampSeconds,
    String? content,
    DateTime? createdAt,
    bool? isInstructor,
    bool? isQuestion,
    bool? isResolved,
    String? replyToId,
    String? replyText,
    String? repliedByName,
    String? instructorReply,
  }) {
    return TimestampComment(
      id: id ?? this.id,
      lessonId: lessonId ?? this.lessonId,
      userId: userId ?? this.userId,
      userName: userName ?? this.userName,
      userAvatar: userAvatar ?? this.userAvatar,
      timestampSeconds: timestampSeconds ?? this.timestampSeconds,
      content: content ?? this.content,
      createdAt: createdAt ?? this.createdAt,
      isInstructor: isInstructor ?? this.isInstructor,
      isQuestion: isQuestion ?? this.isQuestion,
      isResolved: isResolved ?? this.isResolved,
      replyToId: replyToId ?? this.replyToId,
      replyText: replyText ?? this.replyText,
      repliedByName: repliedByName ?? this.repliedByName,
      instructorReply: instructorReply,
    );
  }

  factory TimestampComment.fromJson(Map<String, dynamic> json) {
    // Extract timestamp from json or parse from content if encoded like 'زمان [02:15]: ...'
    int tsSec = 0;
    if (json['timestampSeconds'] is num) {
      tsSec = (json['timestampSeconds'] as num).toInt();
    } else if (json['timestampSec'] is num) {
      tsSec = (json['timestampSec'] as num).toInt();
    } else if (json['content'] is String) {
      final match = RegExp(r'زمان\s*\[(\d{1,2}):(\d{2})\]')
          .firstMatch(json['content'] as String);
      if (match != null) {
        final m = int.tryParse(match.group(1) ?? '0') ?? 0;
        final s = int.tryParse(match.group(2) ?? '0') ?? 0;
        tsSec = (m * 60) + s;
      }
    }

    final userObj = json['user'] is Map<String, dynamic>
        ? json['user'] as Map<String, dynamic>
        : null;

    return TimestampComment(
      id: json['id']?.toString() ?? '',
      lessonId:
          json['lessonId']?.toString() ?? json['targetId']?.toString() ?? '',
      userId: json['userId']?.toString() ?? userObj?['id']?.toString() ?? '',
      userName:
          json['userName']?.toString() ??
          userObj?['name']?.toString() ??
          'دانش‌آموز',
      userAvatar:
          json['userAvatar']?.toString() ?? userObj?['avatar']?.toString(),
      timestampSeconds: tsSec,
      content: json['content']?.toString() ?? '',
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString()) ?? DateTime.now()
          : DateTime.now(),
      isInstructor:
          json['isInstructor'] == true || userObj?['role'] == 'INSTRUCTOR',
      isQuestion: json['isQuestion'] is bool
          ? json['isQuestion'] as bool
          : true,
      isResolved: json['isResolved'] == true,
      replyToId: json['replyToId']?.toString() ?? json['parentId']?.toString(),
      replyText:
          json['replyText']?.toString() ??
          json['instructorReply']?.toString() ??
          json['reply']?.toString(),
      repliedByName:
          json['repliedByName']?.toString() ?? json['replyAuthor']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'lessonId': lessonId,
      'userId': userId,
      'userName': userName,
      if (userAvatar != null) 'userAvatar': userAvatar,
      'timestampSeconds': timestampSeconds,
      'content': content,
      'createdAt': createdAt.toIso8601String(),
      'isInstructor': isInstructor,
      'isQuestion': isQuestion,
      'isResolved': isResolved,
      if (replyToId != null) 'replyToId': replyToId,
      if (replyText != null) 'replyText': replyText,
      if (repliedByName != null) 'repliedByName': repliedByName,
      if (instructorReply != null) 'instructorReply': instructorReply,
    };
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TimestampComment &&
          runtimeType == other.runtimeType &&
          id == other.id;

  @override
  int get hashCode => id.hashCode;
}
