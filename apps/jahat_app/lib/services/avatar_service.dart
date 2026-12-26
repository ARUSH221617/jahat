import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:dio/dio.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:path_provider/path_provider.dart';

/// A service for managing user avatars.
class AvatarService {
  static final AvatarService _instance = AvatarService._internal();

  /// Returns the singleton instance of [AvatarService].
  factory AvatarService() => _instance;
  AvatarService._internal();

  /// Builds a canonical avatar URL from API payload values.
  String? resolveCanonicalAvatarUrl(String? rawAvatar) {
    if (rawAvatar == null || rawAvatar.trim().isEmpty) {
      return null;
    }

    final normalized = rawAvatar.trim();
    if (normalized.startsWith('http://') || normalized.startsWith('https://')) {
      return normalized;
    }

    if (normalized.startsWith('/api/v1/images/') ||
        normalized.startsWith('api/v1/images/')) {
      final path = normalized.replaceFirst(RegExp(r'^/+'), '');
      return '${ApiService.apiBaseUrl}/$path';
    }

    if (normalized.startsWith('/images/') || normalized.startsWith('images/')) {
      final path = normalized.replaceFirst(RegExp(r'^/+'), '');
      return '${ApiService.apiBaseUrl}/$path';
    }

    final clean = normalized.replaceFirst(RegExp(r'^/+'), '');
    return '${ApiService.apiBaseUrl}/api/v1/images/$clean';
  }

  /// Adds/updates a cache-busting query param on avatar URLs.
  String appendCacheBuster(String avatarUrl, int version) {
    final separator = avatarUrl.contains('?') ? '&' : '?';
    return '$avatarUrl${separator}v=$version';
  }

  /// Extracts avatar URL/path from various backend response shapes.
  String? extractAvatarFromUploadResponse(Map<String, dynamic> response) {
    final candidates = <Object?>[
      response['avatar_url'],
      response['avatarUrl'],
      response['avatar'],
      response['url'],
      (response['data'] is Map<String, dynamic>)
          ? (response['data'] as Map<String, dynamic>)['avatar_url']
          : null,
      (response['data'] is Map<String, dynamic>)
          ? (response['data'] as Map<String, dynamic>)['avatar']
          : null,
      (response['user'] is Map<String, dynamic>)
          ? (response['user'] as Map<String, dynamic>)['avatar']
          : null,
      (response['profile'] is Map<String, dynamic>)
          ? (response['profile'] as Map<String, dynamic>)['avatar']
          : null,
    ];

    for (final value in candidates) {
      if (value is String && value.trim().isNotEmpty) {
        return resolveCanonicalAvatarUrl(value);
      }
    }
    return null;
  }

  /// Downloads an avatar from the given [avatarUrl] and saves it locally.
  ///
  /// Returns the local file path of the downloaded avatar, or `null` if the download fails.
  Future<String?> downloadAndSaveAvatar(String avatarUrl, String userId) async {
    // On web, we don't download avatars locally since browsers can't access file system
    if (kIsWeb) {
      return null;
    }

    try {
      // Get the application documents directory
      final Directory appDir = await getApplicationDocumentsDirectory();
      final String avatarDirPath = '${appDir.path}/avatars';

      // Create avatars directory if it doesn't exist
      final Directory avatarDir = Directory(avatarDirPath);
      if (!await avatarDir.exists()) {
        await avatarDir.create(recursive: true);
      }

      // Create a unique filename for the avatar
      final String fileExtension = _getFileExtension(avatarUrl);
      final String fileName = 'user_${userId}_avatar.$fileExtension';
      final String filePath = '$avatarDirPath/$fileName';

      // Download the avatar image with Authorization: Bearer <token> header
      final Dio dio = createAppDio();
      final String? token = await AuthService.getToken();
      AppLogger.log.i(
        'Downloading avatar for user $userId from $avatarUrl with token: $token',
      );
      final Options options = Options(
        headers: token != null ? {'Authorization': 'Bearer $token'} : null,
      );
      await dio.download(avatarUrl, filePath, options: options);

      // Return the local file path
      return filePath;
    } catch (e) {
      await AppLogger.reportError('Error downloading avatar: $e');
      return null;
    }
  }

  /// Removes the local avatar file for a user.
  Future<void> removeLocalAvatar(String userId) async {
    // On web, we don't have local avatars to remove
    if (kIsWeb) {
      return;
    }

    try {
      final Directory appDir = await getApplicationDocumentsDirectory();
      final String avatarDirPath = '${appDir.path}/avatars';
      final Directory avatarDir = Directory(avatarDirPath);

      if (await avatarDir.exists()) {
        // Find and delete avatar files matching the user ID pattern
        await for (final entity in avatarDir.list()) {
          if (entity.path.contains('user_${userId}_avatar.')) {
            final File avatarFile = File(entity.path);
            if (await avatarFile.exists()) {
              await avatarFile.delete();
            }
          }
        }
      }
    } catch (e) {
      await AppLogger.reportError('Error removing avatar: $e');
    }
  }

  /// Gets the file extension from a URL.
  String _getFileExtension(String url) {
    try {
      // Extract extension from URL
      final List<String> pathSegments = url.split('/');
      final String fileName = pathSegments.last;
      if (fileName.contains('.')) {
        return fileName.split('.').last.toLowerCase();
      }
      // Default to jpg if no extension found
      return 'jpg';
    } catch (e) {
      return 'jpg'; // Default extension
    }
  }

  /// Checks if a local avatar file exists and returns its path.
  Future<String?> getLocalAvatarPath(String userId) async {
    // On web, we don't have local avatars
    if (kIsWeb) {
      return null;
    }

    try {
      final Directory appDir = await getApplicationDocumentsDirectory();
      final String avatarDirPath = '${appDir.path}/avatars';
      final Directory avatarDir = Directory(avatarDirPath);

      if (await avatarDir.exists()) {
        // Find avatar file matching the user ID pattern
        await for (final entity in avatarDir.list()) {
          if (entity.path.contains('user_${userId}_avatar.')) {
            final File avatarFile = File(entity.path);
            if (await avatarFile.exists()) {
              return avatarFile.path;
            }
          }
        }
      }
      return null;
    } catch (e) {
      await AppLogger.reportError('Error getting local avatar path: $e');
      return null;
    }
  }

  /// Ensures the avatar for [userId] is cached locally on first load.
  ///
  /// If already cached locally and [forceRefresh] is false, returns the local path.
  /// Otherwise, downloads the avatar from [avatarUrl] and caches it both in the
  /// local avatars directory and via [DefaultCacheManager].
  Future<String?> ensureAvatarCached({
    required String avatarUrl,
    required String userId,
    bool forceRefresh = false,
  }) async {
    if (avatarUrl.trim().isEmpty) return null;

    final trimmed = avatarUrl.trim();

    // Check if it's already an existing local file
    if (!kIsWeb &&
        (trimmed.startsWith('/') ||
            trimmed.startsWith('file://') ||
            trimmed.contains('\\')) &&
        !trimmed.startsWith('/api') &&
        !trimmed.startsWith('/images')) {
      final localPath = trimmed.startsWith('file://')
          ? trimmed.substring(7)
          : trimmed;
      if (File(localPath).existsSync()) {
        return localPath;
      }
    }

    if (!kIsWeb && !forceRefresh) {
      final existingPath = await getLocalAvatarPath(userId);
      if (existingPath != null && File(existingPath).existsSync()) {
        return existingPath;
      }
    }

    final canonicalUrl = resolveCanonicalAvatarUrl(trimmed) ?? trimmed;

    // Warm DefaultCacheManager for instant rendering across CachedNetworkImage widgets
    try {
      await DefaultCacheManager().downloadFile(canonicalUrl);
    } catch (_) {
      // Non-blocking fallback if offline or unreachable
    }

    if (kIsWeb) {
      return canonicalUrl;
    }

    if (forceRefresh) {
      await removeLocalAvatar(userId);
    }

    final localPath = await downloadAndSaveAvatar(canonicalUrl, userId);
    return localPath ?? canonicalUrl;
  }

  /// Returns an [ImageProvider] for user avatar that guarantees caching on first load.
  ///
  /// Checks local cached files first, then falls back to [CachedNetworkImageProvider]
  /// so that network images are automatically cached to disk on first load.
  ImageProvider? getAvatarImageProvider(String? avatar, {String? userId}) {
    if (avatar == null || avatar.trim().isEmpty) return null;
    final trimmed = avatar.trim();

    // 1. Check if avatar string points to a local file
    if (!kIsWeb &&
        (trimmed.startsWith('/') ||
            trimmed.startsWith('file://') ||
            trimmed.contains('\\')) &&
        !trimmed.startsWith('/api') &&
        !trimmed.startsWith('/images')) {
      final localPath = trimmed.startsWith('file://')
          ? trimmed.substring(7)
          : trimmed;
      final file = File(localPath);
      if (file.existsSync()) {
        return FileImage(file);
      }
    }

    final resolved = resolveCanonicalAvatarUrl(trimmed) ?? trimmed;
    return CachedNetworkImageProvider(resolved);
  }
}
