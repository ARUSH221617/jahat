import 'dart:convert';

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
    if (val == null || val.isEmpty) return MessageType.text;
    final normalized = val.toUpperCase().trim();
    switch (normalized) {
      case 'IMAGE':
      case 'IMG':
      case 'PHOTO':
        return MessageType.image;
      case 'VIDEO':
      case 'VID':
        return MessageType.video;
      case 'AUDIO':
        return MessageType.audio;
      case 'VOICE':
      case 'VOICE_NOTE':
      case 'RECORDING':
        return MessageType.voice;
      case 'DOCUMENT':
      case 'DOC':
      case 'FILE':
      case 'PDF':
        return MessageType.document;
      case 'TEXT':
      default:
        return MessageType.values.firstWhere(
          (e) => e.value.toUpperCase() == normalized,
          orElse: () => MessageType.text,
        );
    }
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
  final String? fileName;
  final int? fileSizeBytes;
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
    this.fileName,
    this.fileSizeBytes,
    this.audioDurationSec,
    this.waveformSamples,
    this.replyToMessageId,
    this.replyToMessageSnippet,
    this.status = MessageDeliveryStatus.sent,
    required this.createdAt,
  });

  int? get durationSec => audioDurationSec;

  bool get isVoice => type == MessageType.voice;
  bool get isAudio => type == MessageType.audio || type == MessageType.voice;
  bool get isImage => type == MessageType.image;
  bool get isVideo => type == MessageType.video;
  bool get isDocument => type == MessageType.document;
  bool get isMedia => type != MessageType.text;

  String get formattedDuration {
    final sec = audioDurationSec ?? 0;
    final m = sec ~/ 60;
    final s = sec % 60;
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }

  String? get fileExtension {
    final name = fileName ?? mediaUrl?.split('/').last;
    if (name == null || !name.contains('.')) return null;
    return name.split('.').last.toLowerCase();
  }

  String get formattedFileSize {
    final bytes = fileSizeBytes;
    if (bytes == null || bytes <= 0) return '';
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  factory ChatMessage.fromJson(
    Map<String, dynamic> json, {
    String? currentUserId,
  }) {
    final senderId =
        json['senderId']?.toString() ?? json['sender_id']?.toString() ?? '';
    final isMe = currentUserId != null
        ? (senderId == currentUserId)
        : (json['isFromMe'] ?? json['is_from_me'] ?? false);

    List<double>? parsedWaveforms;
    final rawWaveforms = json['waveformSamples'] ?? json['waveform_samples'];
    if (rawWaveforms is List) {
      parsedWaveforms = rawWaveforms.map((e) => (e as num).toDouble()).toList();
    } else if (rawWaveforms is String && rawWaveforms.isNotEmpty) {
      try {
        final decoded = jsonDecode(rawWaveforms);
        if (decoded is List) {
          parsedWaveforms = decoded.map((e) => (e as num).toDouble()).toList();
        }
      } catch (_) {}
    }

    final durationVal =
        json['durationSec'] ??
        json['duration_sec'] ??
        json['audioDurationSec'] ??
        json['audio_duration_sec'];
    final sizeVal = json['fileSizeBytes'] ?? json['file_size_bytes'];

    return ChatMessage(
      id: json['id']?.toString() ?? '',
      roomId: json['roomId']?.toString() ?? json['room_id']?.toString() ?? '',
      senderId: senderId,
      senderName:
          json['senderName']?.toString() ??
          json['sender_name']?.toString() ??
          '',
      senderAvatar:
          json['senderAvatar']?.toString() ?? json['sender_avatar']?.toString(),
      isFromMe: isMe is int ? isMe == 1 : (isMe is bool ? isMe : false),
      type: MessageType.fromString(json['type']?.toString()),
      content: json['content']?.toString() ?? '',
      mediaUrl: json['mediaUrl']?.toString() ?? json['media_url']?.toString(),
      fileName: json['fileName']?.toString() ?? json['file_name']?.toString(),
      fileSizeBytes: (sizeVal is num) ? sizeVal.toInt() : null,
      audioDurationSec: (durationVal is num) ? durationVal.toInt() : null,
      waveformSamples: parsedWaveforms,
      replyToMessageId:
          json['replyToMessageId']?.toString() ??
          json['reply_to_id']?.toString() ??
          json['replyToId']?.toString(),
      replyToMessageSnippet:
          json['replyToMessageSnippet']?.toString() ??
          json['reply_to_snippet']?.toString() ??
          json['replyToSnippet']?.toString() ??
          json['reply_snippet']?.toString(),
      status: MessageDeliveryStatus.fromString(json['status']?.toString()),
      createdAt: json['createdAt'] != null
          ? (DateTime.tryParse(json['createdAt'].toString()) ?? DateTime.now())
          : (json['created_at'] != null
                ? (DateTime.tryParse(json['created_at'].toString()) ??
                      DateTime.now())
                : DateTime.now()),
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
      if (fileName != null) 'fileName': fileName,
      if (fileSizeBytes != null) 'fileSizeBytes': fileSizeBytes,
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
    String? fileName,
    int? fileSizeBytes,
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
      fileName: fileName ?? this.fileName,
      fileSizeBytes: fileSizeBytes ?? this.fileSizeBytes,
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
