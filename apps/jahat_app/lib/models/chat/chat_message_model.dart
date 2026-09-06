import 'package:flutter/foundation.dart';

enum MessageType {
  text('TEXT'),
  image('IMAGE'),
  video('VIDEO'),
  audio('AUDIO'),
  voice('VOICE'),
  document('DOCUMENT');

  final String value;
  const MessageType(this.value);

  static MessageType fromString(String? val) {
    return MessageType.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => MessageType.text,
    );
  }
}

enum MessageDeliveryStatus {
  pending('PENDING'),
  sent('SENT'),
  delivered('DELIVERED'),
  read('READ'),
  failed('FAILED');

  final String value;
  const MessageDeliveryStatus(this.value);

  static MessageDeliveryStatus fromString(String? val) {
    return MessageDeliveryStatus.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => MessageDeliveryStatus.sent,
    );
  }
}

@immutable
class ChatMessage {
  final String id;
  final String roomId;
  final String senderId;
  final String senderName;
  final String? senderAvatar;
  final bool isFromMe;
  final MessageType type;
  final String content;
  final String? mediaUrl;
  final int? audioDurationSec;
  final List<double>? waveformSamples;
  final String? replyToMessageId;
  final String? replyToMessageSnippet;
  final MessageDeliveryStatus status;
  final DateTime createdAt;

  const ChatMessage({
    required this.id,
    required this.roomId,
    required this.senderId,
    required this.senderName,
    this.senderAvatar,
    this.isFromMe = false,
    this.type = MessageType.text,
    required this.content,
    this.mediaUrl,
    this.audioDurationSec,
    this.waveformSamples,
    this.replyToMessageId,
    this.replyToMessageSnippet,
    this.status = MessageDeliveryStatus.sent,
    required this.createdAt,
  });

  factory ChatMessage.fromJson(Map<String, dynamic> json,
      {String? currentUserId}) {
    final senderId = json['senderId']?.toString() ?? '';
    final isMe = currentUserId != null
        ? (senderId == currentUserId)
        : (json['isFromMe'] ?? false);

    return ChatMessage(
      id: json['id']?.toString() ?? '',
      roomId: json['roomId']?.toString() ?? '',
      senderId: senderId,
      senderName: json['senderName'] ?? '',
      senderAvatar: json['senderAvatar'],
      isFromMe: isMe,
      type: MessageType.fromString(json['type']?.toString()),
      content: json['content'] ?? '',
      mediaUrl: json['mediaUrl'],
      audioDurationSec: (json['audioDurationSec'] is num)
          ? (json['audioDurationSec'] as num).toInt()
          : null,
      waveformSamples: json['waveformSamples'] is List
          ? (json['waveformSamples'] as List)
              .map((e) => (e as num).toDouble())
              .toList()
          : null,
      replyToMessageId: json['replyToMessageId']?.toString(),
      replyToMessageSnippet: json['replyToMessageSnippet']?.toString(),
      status: MessageDeliveryStatus.fromString(json['status']?.toString()),
      createdAt: json['createdAt'] != null
          ? (DateTime.tryParse(json['createdAt']) ?? DateTime.now())
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'roomId': roomId,
      'senderId': senderId,
      'senderName': senderName,
      if (senderAvatar != null) 'senderAvatar': senderAvatar,
      'isFromMe': isFromMe,
      'type': type.value,
      'content': content,
      if (mediaUrl != null) 'mediaUrl': mediaUrl,
      if (audioDurationSec != null) 'audioDurationSec': audioDurationSec,
      if (waveformSamples != null) 'waveformSamples': waveformSamples,
      if (replyToMessageId != null) 'replyToMessageId': replyToMessageId,
      if (replyToMessageSnippet != null)
        'replyToMessageSnippet': replyToMessageSnippet,
      'status': status.value,
      'createdAt': createdAt.toIso8601String(),
    };
  }

  ChatMessage copyWith({
    String? id,
    String? roomId,
    String? senderId,
    String? senderName,
    String? senderAvatar,
    bool? isFromMe,
    MessageType? type,
    String? content,
    String? mediaUrl,
    int? audioDurationSec,
    List<double>? waveformSamples,
    String? replyToMessageId,
    String? replyToMessageSnippet,
    MessageDeliveryStatus? status,
    DateTime? createdAt,
  }) {
    return ChatMessage(
      id: id ?? this.id,
      roomId: roomId ?? this.roomId,
      senderId: senderId ?? this.senderId,
      senderName: senderName ?? this.senderName,
      senderAvatar: senderAvatar ?? this.senderAvatar,
      isFromMe: isFromMe ?? this.isFromMe,
      type: type ?? this.type,
      content: content ?? this.content,
      mediaUrl: mediaUrl ?? this.mediaUrl,
      audioDurationSec: audioDurationSec ?? this.audioDurationSec,
      waveformSamples: waveformSamples ?? this.waveformSamples,
      replyToMessageId: replyToMessageId ?? this.replyToMessageId,
      replyToMessageSnippet:
          replyToMessageSnippet ?? this.replyToMessageSnippet,
      status: status ?? this.status,
      createdAt: createdAt ?? this.createdAt,
    );
  }
}
