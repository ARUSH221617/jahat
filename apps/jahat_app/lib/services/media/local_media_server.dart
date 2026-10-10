import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/utils/env.dart';
import 'package:jahat/utils/xor_cipher.dart';
import 'package:path/path.dart' as p;

/// Ephemeral Local Loopback HTTP Server for secure offline HLS playback.
///
/// Binds to `127.0.0.1:<ephemeral_port>` and serves:
/// - Dynamic rewritten HLS playlists (.m3u8)
/// - AES-128 decryption keys in transient RAM with timed license validation
/// - Encrypted .ts segments with HTTP Range request support
class LocalMediaServer {
  static final LocalMediaServer _instance = LocalMediaServer._internal();

  factory LocalMediaServer({OfflineMediaDao? offlineMediaDao}) {
    if (offlineMediaDao != null) {
      _instance._offlineMediaDao = offlineMediaDao;
    }
    return _instance;
  }

  LocalMediaServer._internal();

  OfflineMediaDao? _offlineMediaDao;
  HttpServer? _server;

  /// Whether the loopback server is currently running.
  bool get isRunning => _server != null;

  /// Current bound port of the loopback server, or null if stopped.
  int? get port => _server?.port;

  /// Starts the ephemeral local loopback server on an auto-assigned port.
  Future<int> start() async {
    if (_server != null) {
      return _server!.port;
    }

    _server = await HttpServer.bind(
      InternetAddress.loopbackIPv4,
      0, // Ephemeral port
    );

    _server!.listen(
      _handleRequest,
      onError: (err, stack) {
        AppLogger.log.e(
          '[LocalMediaServer] Server error: $err',
          error: err,
          stackTrace: stack,
        );
      },
      cancelOnError: false,
    );

    AppLogger.log.i('[LocalMediaServer] Bound to 127.0.0.1:${_server!.port}');
    return _server!.port;
  }

  /// Stops the loopback server and frees the port.
  Future<void> stop() async {
    if (_server != null) {
      final oldPort = _server!.port;
      await _server!.close(force: true);
      _server = null;
      AppLogger.log.i('[LocalMediaServer] Stopped on port $oldPort');
    }
  }

  /// Generates the loopback playback URL for a downloaded lesson.
  String getPlaybackUrl(String lessonId) {
    if (_server == null) {
      throw StateError('LocalMediaServer is not running. Call start() first.');
    }
    return 'http://127.0.0.1:${_server!.port}/offline/$lessonId/playlist.m3u8';
  }

  OfflineMediaDao _getDao() {
    return _offlineMediaDao ?? DatabaseService().offlineMediaDao;
  }

  Future<void> _handleRequest(HttpRequest request) async {
    // Add CORS headers for native player & web compatibility
    request.response.headers.set('Access-Control-Allow-Origin', '*');
    request.response.headers.set(
      'Access-Control-Allow-Methods',
      'GET, HEAD, OPTIONS',
    );
    request.response.headers.set(
      'Access-Control-Allow-Headers',
      'Range, Content-Type, Accept',
    );

    if (request.method == 'OPTIONS') {
      request.response.statusCode = HttpStatus.noContent;
      await request.response.close();
      return;
    }

    final path = request.uri.path;
    final segments = request.uri.pathSegments;

    try {
      // Path format: /offline/<lessonId>/...
      if (segments.length >= 2 && segments[0] == 'offline') {
        final lessonId = segments[1];

        if (segments.length == 3 && segments[2] == 'playlist.m3u8') {
          await _handlePlaylistRequest(request, lessonId);
          return;
        } else if (segments.length == 3 && segments[2] == 'key') {
          await _handleKeyRequest(request, lessonId);
          return;
        } else if (segments.length >= 4 && segments[2] == 'segments') {
          final filename = segments.sublist(3).join('/');
          await _handleSegmentRequest(request, lessonId, filename);
          return;
        }
      }

      // Default 404 for unknown endpoints
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('Not Found: $path');
      await request.response.close();
    } catch (e, stack) {
      AppLogger.log.e(
        '[LocalMediaServer] Request handling failed for $path: $e',
        error: e,
        stackTrace: stack,
      );
      try {
        request.response.statusCode = HttpStatus.internalServerError;
        request.response.write('Internal Server Error');
        await request.response.close();
      } catch (_) {}
    }
  }

  /// Handles GET `/offline/<lessonId>/playlist.m3u8`
  Future<void> _handlePlaylistRequest(
    HttpRequest request,
    String lessonId,
  ) async {
    final media = await _getDao().getByLessonId(lessonId);
    if (media == null) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('Offline lesson not found');
      await request.response.close();
      return;
    }

    final playlistFile = File(media.localPlaylistPath);
    if (!await playlistFile.exists()) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('Local playlist file missing');
      await request.response.close();
      return;
    }

    final originalContent = await playlistFile.readAsString();
    final rewritten = _rewritePlaylist(
      originalContent,
      lessonId,
      _server!.port,
    );

    request.response.statusCode = HttpStatus.ok;
    request.response.headers.contentType = ContentType(
      'application',
      'vnd.apple.mpegurl',
      charset: 'utf-8',
    );
    request.response.headers.set(
      HttpHeaders.cacheControlHeader,
      'no-cache, no-store',
    );
    request.response.write(rewritten);
    await request.response.close();
  }

  /// Rewrites the M3U8 manifest so keys and segments point to the local loopback server.
  String _rewritePlaylist(String content, String lessonId, int port) {
    final baseUrl = 'http://127.0.0.1:$port/offline/$lessonId';
    final lines = LineSplitter.split(content).toList();
    final outputLines = <String>[];

    for (var line in lines) {
      final trimmed = line.trim();
      if (trimmed.isEmpty) {
        outputLines.add(line);
        continue;
      }

      if (trimmed.startsWith('#EXT-X-KEY:')) {
        // Rewrite URI="<any_key_url>" to URI="http://127.0.0.1:<port>/offline/<lessonId>/key"
        final rewrittenLine = trimmed.replaceAllMapped(
          RegExp(r'URI="([^"]*)"'),
          (match) => 'URI="$baseUrl/key"',
        );
        outputLines.add(rewrittenLine);
      } else if (!trimmed.startsWith('#')) {
        // Line represents a media segment file (.ts)
        final uri = Uri.tryParse(trimmed);
        final segmentFilename = uri != null
            ? p.basename(uri.path)
            : p.basename(trimmed);
        outputLines.add('$baseUrl/segments/$segmentFilename');
      } else {
        // Retain standard HLS tags intact
        outputLines.add(line);
      }
    }

    return outputLines.join('\n');
  }

  /// Handles GET `/offline/<lessonId>/key`
  /// Validates timed license and decrypts the AES-128 key into transient RAM only.
  Future<void> _handleKeyRequest(HttpRequest request, String lessonId) async {
    final media = await _getDao().getByLessonId(lessonId);
    if (media == null) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('License key not found');
      await request.response.close();
      return;
    }

    // License expiry validation (7-day default enforced)
    if (media.isExpired) {
      AppLogger.log.w(
        '[LocalMediaServer] Offline license expired for lesson: $lessonId',
      );
      request.response.statusCode = HttpStatus.forbidden;
      request.response.headers.contentType = ContentType.json;
      request.response.write(
        jsonEncode({
          'error': 'license_expired',
          'message': 'اعتبار کلید آفلاین به پایان رسیده است. لطفاً جهت تمدید به اینترنت متصل شوید.',
          'expired_at': media.keyExpiresAt.toIso8601String(),
        }),
      );
      await request.response.close();
      return;
    }

    try {
      // Decrypt 16-byte key strictly in transient RAM
      final cipherKey = Env.get('XOR_CIPHER_KEY');
      final cipher = XorCipher(
        cipherKey.isNotEmpty ? cipherKey : 'jahat_secure_storage_xor_key_32c',
      );

      final encryptedBytes = _hexToBytes(media.encryptedKeyHex);
      final rawKeyBytes = cipher.decrypt(encryptedBytes);

      request.response.statusCode = HttpStatus.ok;
      request.response.headers.contentType = ContentType(
        'application',
        'octet-stream',
      );
      request.response.headers.contentLength = rawKeyBytes.length;
      request.response.headers.set(
        HttpHeaders.cacheControlHeader,
        'no-store, no-cache, must-revalidate',
      );
      request.response.add(rawKeyBytes);
      await request.response.close();
    } catch (e, stack) {
      AppLogger.log.e(
        '[LocalMediaServer] Key decryption error: $e',
        error: e,
        stackTrace: stack,
      );
      request.response.statusCode = HttpStatus.internalServerError;
      request.response.write('Key decryption error');
      await request.response.close();
    }
  }

  /// Handles GET `/offline/<lessonId>/segments/<filename>` with HTTP Range streaming.
  Future<void> _handleSegmentRequest(
    HttpRequest request,
    String lessonId,
    String filename,
  ) async {
    final media = await _getDao().getByLessonId(lessonId);
    if (media == null) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('Segment lesson not found');
      await request.response.close();
      return;
    }

    final normalizedFolder = p.normalize(media.localFolderPath);
    final targetPath = p.normalize(p.join(normalizedFolder, filename));

    // Security: Prevent path traversal attacks
    if (!p.isWithin(normalizedFolder, targetPath)) {
      request.response.statusCode = HttpStatus.forbidden;
      request.response.write('Access denied');
      await request.response.close();
      return;
    }

    final segmentFile = File(targetPath);
    if (!await segmentFile.exists()) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('Segment file not found: $filename');
      await request.response.close();
      return;
    }

    final fileLength = await segmentFile.length();
    final rangeHeader = request.headers.value(HttpHeaders.rangeHeader);

    if (rangeHeader != null) {
      // Range: bytes=start-end
      final match = RegExp(r'^bytes=(\d*)-(\d*)$')
          .firstMatch(rangeHeader.trim());
      if (match != null) {
        final startStr = match.group(1);
        final endStr = match.group(2);

        int start = (startStr != null && startStr.isNotEmpty)
            ? int.parse(startStr)
            : 0;
        int end = (endStr != null && endStr.isNotEmpty)
            ? int.parse(endStr)
            : fileLength - 1;

        if (start >= fileLength) {
          request.response.statusCode = HttpStatus.requestedRangeNotSatisfiable;
          request.response.headers.set(
            HttpHeaders.contentRangeHeader,
            'bytes */$fileLength',
          );
          await request.response.close();
          return;
        }

        if (end >= fileLength) {
          end = fileLength - 1;
        }

        final chunkSize = (end - start + 1);

        request.response.statusCode = HttpStatus.partialContent;
        request.response.headers.set(HttpHeaders.acceptRangesHeader, 'bytes');
        request.response.headers.set(
          HttpHeaders.contentRangeHeader,
          'bytes $start-$end/$fileLength',
        );
        request.response.headers.contentLength = chunkSize;
        request.response.headers.contentType = ContentType('video', 'mp2t');

        await request.response.addStream(segmentFile.openRead(start, end + 1));
        await request.response.close();
        return;
      }
    }

    // Standard Full Content Response
    request.response.statusCode = HttpStatus.ok;
    request.response.headers.set(HttpHeaders.acceptRangesHeader, 'bytes');
    request.response.headers.contentLength = fileLength;
    request.response.headers.contentType = ContentType('video', 'mp2t');

    await request.response.addStream(segmentFile.openRead());
    await request.response.close();
  }

  static Uint8List _hexToBytes(String hex) {
    final cleanHex = hex.trim();
    final len = cleanHex.length;
    final result = Uint8List(len ~/ 2);
    for (var i = 0; i < len; i += 2) {
      result[i ~/ 2] = int.parse(cleanHex.substring(i, i + 2), radix: 16);
    }
    return result;
  }
}
