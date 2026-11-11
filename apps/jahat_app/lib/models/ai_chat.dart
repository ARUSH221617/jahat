import 'package:intl/intl.dart';

class AiChatSession {
  final int? id;
  final String sessionUid;
  final String? title;
  final Map<String, dynamic>? metadata;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final DateTime? lastMessageAt;

  AiChatSession({
    this.id,
    required this.sessionUid,
    this.title,
    this.metadata,
    this.createdAt,
    this.updatedAt,
    this.lastMessageAt,
  });

  AiChatSession copyWith({
    int? id,
    String? sessionUid,
    String? title,
    Map<String, dynamic>? metadata,
    DateTime? createdAt,
    DateTime? updatedAt,
    DateTime? lastMessageAt,
  }) {
    return AiChatSession(
      id: id ?? this.id,
      sessionUid: sessionUid ?? this.sessionUid,
      title: title ?? this.title,
      metadata: metadata ?? this.metadata,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      lastMessageAt: lastMessageAt ?? this.lastMessageAt,
    );
  }

  String get displayTitle {
    final trimmed = title?.trim();
    if (trimmed == null || trimmed.isEmpty) {
      return 'گفتگوی جدید';
    }
    return trimmed;
  }

  DateTime? get lastActivity {
    return lastMessageAt ?? updatedAt ?? createdAt;
  }

  factory AiChatSession.fromMap(Map<String, dynamic> map) {
    return AiChatSession(
      id: _asInt(map['id']),
      sessionUid:
          (map['sessionUid'] ??
                  map['session_uid'] ??
                  map['sessionId'] ??
                  map['session_id'] ??
                  '')
              .toString(),
      title: map['title']?.toString(),
      metadata: _asMap(map['metadata']),
      createdAt: _parseTimestamp(map['createdAt'] ?? map['created_at']),
      updatedAt: _parseTimestamp(map['updatedAt'] ?? map['updated_at']),
      lastMessageAt: _parseTimestamp(
        map['lastMessageAt'] ?? map['last_message_at'],
      ),
    );
  }

  static int? _asInt(dynamic value) {
    if (value is int) {
      return value;
    }
    if (value is String) {
      return int.tryParse(value);
    }
    return null;
  }

  static Map<String, dynamic>? _asMap(dynamic value) {
    if (value is Map<String, dynamic>) {
      return value;
    }
    if (value is Map) {
      return Map<String, dynamic>.from(value);
    }
    return null;
  }
}

class AiChatMessage {
  final int? id;
  final String role;
  final String content;
  final Map<String, dynamic>? metadata;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  AiChatMessage({
    this.id,
    required this.role,
    required this.content,
    this.metadata,
    this.createdAt,
    this.updatedAt,
  });

  factory AiChatMessage.fromMap(Map<String, dynamic> map) {
    return AiChatMessage(
      id: AiChatSession._asInt(map['id']),
      role: (map['role'] ?? '').toString(),
      content: (map['content'] ?? '').toString(),
      metadata: AiChatSession._asMap(map['metadata']),
      createdAt: _parseTimestamp(map['createdAt'] ?? map['created_at']),
      updatedAt: _parseTimestamp(map['updatedAt'] ?? map['updated_at']),
    );
  }
}

DateTime? _parseTimestamp(dynamic value) {
  if (value == null) {
    return null;
  }
  if (value is DateTime) {
    return value;
  }
  if (value is String) {
    final parsed = DateTime.tryParse(value);
    if (parsed != null) {
      return parsed;
    }
    try {
      return DateFormat('yyyy-MM-dd HH:mm:ss').parse(value);
    } catch (_) {
      return null;
    }
  }
  return null;
}
