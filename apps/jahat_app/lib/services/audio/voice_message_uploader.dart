import 'dart:io';

import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/services/api/api_endpoints.dart';
import 'package:jahat/services/api/media_api.dart';
import 'package:uuid/uuid.dart';

import 'hardware_audio_recorder.dart';

/// Helper service responsible for uploading recorded voice payloads to S3/Blob storage
/// and constructing a production [ChatMessage] instance.
class VoiceMessageUploader {
  final MediaApi _mediaApi;

  VoiceMessageUploader(this._mediaApi);

  /// Uploads a local voice recording and returns the constructed [ChatMessage].
  Future<ChatMessage> uploadVoiceMessage({
    required AudioRecordResult recording,
    required String roomId,
    required String currentUserId,
    required String currentUserName,
    String? senderAvatar,
    String? replyToMessageId,
    String? replyToMessageSnippet,
  }) async {
    final file = File(recording.localPath);
    if (!await file.exists()) {
      throw FileNotFoundException(
        'Recorded audio file not found: ${recording.localPath}',
      );
    }

    final fileBytes = await file.readAsBytes();
    final filename = 'voice_${DateTime.now().millisecondsSinceEpoch}.m4a';

    // 1. Request presigned upload URL from MediaApi
    final uploadMeta = await _mediaApi.getUploadUrl(
      filename: filename,
      contentType: 'audio/m4a',
      folder: 'chat_audio/$roomId',
      isPublic: true,
    );

    final uploadUrl =
        uploadMeta['uploadUrl']?.toString() ??
        uploadMeta['url']?.toString() ??
        '';
    final publicMediaUrl =
        uploadMeta['publicUrl']?.toString() ??
        uploadMeta['mediaUrl']?.toString() ??
        (uploadUrl.contains('?') ? uploadUrl.split('?').first : uploadUrl);

    if (uploadUrl.isEmpty) {
      throw Exception('Presigned upload URL missing from media API response');
    }

    final effectiveUploadUrl = uploadUrl.startsWith('http')
        ? uploadUrl
        : '${ApiEndpoints.coreBaseUrl}$uploadUrl';

    // 2. Direct binary PUT upload to S3/Blob storage or local server
    final uploadSuccess = await _mediaApi.uploadBytesToPresignedUrl(
      uploadUrl: effectiveUploadUrl,
      fileBytes: fileBytes,
      contentType: 'audio/m4a',
    );

    if (!uploadSuccess) {
      throw Exception('Failed to upload audio payload to storage provider');
    }

    // 3. Construct ChatMessage conforming to Jahat chat models
    return ChatMessage(
      id: const Uuid().v4(),
      roomId: roomId,
      senderId: currentUserId,
      senderName: currentUserName,
      senderAvatar: senderAvatar,
      isFromMe: true,
      type: MessageType.voice,
      content: 'پیام صوتی',
      mediaUrl: publicMediaUrl,
      fileName: filename,
      fileSizeBytes: recording.fileSizeBytes,
      audioDurationSec: recording.durationSeconds,
      waveformSamples: recording.normalizedWaveform,
      replyToMessageId: replyToMessageId,
      replyToMessageSnippet: replyToMessageSnippet,
      status: MessageDeliveryStatus.sent,
      createdAt: DateTime.now(),
    );
  }
}

class FileNotFoundException implements Exception {
  final String message;
  const FileNotFoundException(this.message);

  @override
  String toString() => 'FileNotFoundException: $message';
}
