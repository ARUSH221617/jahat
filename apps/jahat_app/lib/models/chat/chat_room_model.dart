import 'package:flutter/foundation.dart';
import 'chat_message_model.dart';

enum ChatRoomType {
  direct('DIRECT'),
  group('GROUP'),
  channel('CHANNEL'),
  support('SUPPORT');

  final String value;
  const ChatRoomType(this.value);

  static ChatRoomType fromString(String? val) {
    return ChatRoomType.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => ChatRoomType.direct,
    );
  }
}

@immutable
class ChatRoom {
  final String id;
  final String title;
  final String? subtitle;
  final String? avatarUrl;
  final ChatRoomType type;
  final int unreadCount;
  final bool isOnline;
  final ChatMessage? lastMessage;
  final DateTime updatedAt;

  const ChatRoom({
    required this.id,
    required this.title,
    this.subtitle,
    this.avatarUrl,
    required this.type,
    this.unreadCount = 0,
    this.isOnline = false,
    this.lastMessage,
    required this.updatedAt,
  });

  factory ChatRoom.fromJson(Map<String, dynamic> json) {
    return ChatRoom(
      id: json['id']?.toString() ?? '',
      title: json['title'] ?? '',
      subtitle: json['subtitle'],
      avatarUrl: json['avatarUrl'],
      type: ChatRoomType.fromString(json['type']?.toString()),
      unreadCount: (json['unreadCount'] is num)
          ? (json['unreadCount'] as num).toInt()
          : 0,
      isOnline: json['isOnline'] ?? false,
      lastMessage: json['lastMessage'] is Map<String, dynamic>
          ? ChatMessage.fromJson(json['lastMessage'])
          : null,
      updatedAt: json['updatedAt'] != null
          ? (DateTime.tryParse(json['updatedAt']) ?? DateTime.now())
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      if (subtitle != null) 'subtitle': subtitle,
      if (avatarUrl != null) 'avatarUrl': avatarUrl,
      'type': type.value,
      'unreadCount': unreadCount,
      'isOnline': isOnline,
      if (lastMessage != null) 'lastMessage': lastMessage!.toJson(),
      'updatedAt': updatedAt.toIso8601String(),
    };
  }
}
