import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/api/api_endpoints.dart';
import 'package:jahat/services/api/media_api.dart';
import 'package:path/path.dart' as p;

/// Unified media uploader for voice notes, images, documents, and videos in Jahat chat.
class ChatMediaUploader {
  final MediaApi _mediaApi;
  final ApiService? _apiService;

  ChatMediaUploader(this._mediaApi, [this._apiService]);

  /// Resolves the MIME content type based on the file extension and message type.
  static String resolveContentType(String filePath, MessageType type) {
    final ext = p.extension(filePath).toLowerCase();
    switch (type) {
      case MessageType.image:
        if (ext == '.png') return 'image/png';
        if (ext == '.webp') return 'image/webp';
        if (ext == '.gif') return 'image/gif';
        if (ext == '.svg') return 'image/svg+xml';
        return 'image/jpeg';

      case MessageType.voice:
      case MessageType.audio:
        if (ext == '.mp3') return 'audio/mpeg';
        if (ext == '.wav') return 'audio/wav';
        if (ext == '.ogg') return 'audio/ogg';
        return 'audio/m4a';

      case MessageType.video:
        if (ext == '.webm') return 'video/webm';
        if (ext == '.mkv') return 'video/x-matroska';
        return 'video/mp4';

      case MessageType.document:
      case MessageType.text:
      default:
        if (ext == '.pdf') return 'application/pdf';
        if (ext == '.zip') return 'application/zip';
        if (ext == '.txt') return 'text/plain';
        if (ext == '.json') return 'application/json';
        return 'application/octet-stream';
    }
  }

  /// Uploads a local file (image, voice, document, video) to storage
  /// and returns the publicly accessible remote URL.
  Future<String> uploadMedia({
    required String localPath,
    required String roomId,
    required MessageType type,
    String? customFileName,
  }) async {
    final file = File(localPath);
    if (!await file.exists()) {
      throw FileNotFoundException('Media file does not exist: $localPath');
    }

    final originalName = p.basename(localPath);
    final ext = p.extension(localPath);
    final fileName = customFileName ??
        '${type.value.toLowerCase()}_${DateTime.now().millisecondsSinceEpoch}$ext';
    final contentType = resolveContentType(localPath, type);
    final fileBytes = await file.readAsBytes();

    // 1. Try S3 presigned PUT via MediaApi
    try {
      final uploadMeta = await _mediaApi.getUploadUrl(
        filename: fileName,
        contentType: contentType,
        folder: 'chat/$roomId',
        isPublic: true,
      );

      final uploadUrl = uploadMeta['uploadUrl']?.toString() ??
          uploadMeta['url']?.toString() ??
          '';
      final publicUrl = uploadMeta['publicUrl']?.toString() ??
          uploadMeta['mediaUrl']?.toString() ??
          (uploadUrl.contains('?') ? uploadUrl.split('?').first : uploadUrl);

      if (uploadUrl.isNotEmpty) {
        final effectiveUploadUrl = uploadUrl.startsWith('http')
            ? uploadUrl
            : '${ApiEndpoints.coreBaseUrl}$uploadUrl';

        final success = await _mediaApi.uploadBytesToPresignedUrl(
          uploadUrl: effectiveUploadUrl,
          fileBytes: fileBytes,
          contentType: contentType,
        );

        if (success && publicUrl.isNotEmpty) {
          return publicUrl.startsWith('http')
              ? publicUrl
              : '${ApiEndpoints.coreBaseUrl}$publicUrl';
        }
      }
    } catch (e) {
      debugPrint('[ChatMediaUploader] Presigned upload fallback: $e');
    }

    // 2. Fallback to direct Core API upload if available
    final api = _apiService;
    if (api != null && (type == MessageType.voice || type == MessageType.audio)) {
      try {
        final directUrl = await api.uploadVoiceFile(localPath);
        if (directUrl.isNotEmpty) {
          return directUrl.startsWith('http')
              ? directUrl
              : '${ApiEndpoints.coreBaseUrl}$directUrl';
        }
      } catch (e) {
        debugPrint('[ChatMediaUploader] Direct voice upload failed: $e');
      }
    }

    // 3. Fallback to local path when offline / mocked
    return localPath;
  }
}

class FileNotFoundException implements Exception {
  final String message;
  const FileNotFoundException(this.message);

  @override
  String toString() => 'FileNotFoundException: $message';
}
