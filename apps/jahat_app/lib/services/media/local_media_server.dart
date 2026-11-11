import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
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
  String? _sessionToken;

  /// Whether the loopback server is currently running.
  bool get isRunning => _server != null;

  /// Current bound port of the loopback server, or null if stopped.
  int? get port => _server?.port;

  /// Ephemeral 256-bit session token for securing local key delivery.
  String? get sessionToken => _sessionToken;

  /// Starts the ephemeral local loopback server on an auto-assigned port.
  Future<int> start() async {
    if (_server != null) {
      return _server!.port;
    }

    final rnd = math.Random.secure();
    final tokenBytes = Uint8List(32);
    for (int i = 0; i < 32; i++) {
      tokenBytes[i] = rnd.nextInt(256);
    }
    _sessionToken = base64Url.encode(tokenBytes);

    _server = await HttpServer.bind(
      InternetAddress.loopbackIPv4,
      0, // Ephemeral port
    );

    _server!.listen(
      _handleRequest,
      onError: (Object err, StackTrace stack) {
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
      _sessionToken = null;
      AppLogger.log.i('[LocalMediaServer] Stopped on port $oldPort');
    }
  }

  /// Generates the loopback playback URL for a downloaded lesson.
  String getPlaybackUrl(String lessonId) {
    if (_server == null) {
      throw StateError('LocalMediaServer is not running. Call start() first.');
    }
    final stParam = _sessionToken != null ? '?st=$_sessionToken' : '';
    return 'http://127.0.0.1:${_server!.port}/offline/$lessonId/playlist.m3u8$stParam';
  }

  OfflineMediaDao _getDao() {
    return _offlineMediaDao ?? DatabaseService().offlineMediaDao;
  }

  Future<void> _handleRequest(HttpRequest request) async {
    // Add CORS headers for native player & web compatibility restricted strictly to loopback
    final origin = request.headers.value('origin');
    if (origin != null) {
      final originUri = Uri.tryParse(origin);
      final isLoopback =
          originUri != null &&
          (originUri.host == 'localhost' || originUri.host == '127.0.0.1');
      if (isLoopback) {
        request.response.headers.set('Access-Control-Allow-Origin', origin);
      } else {
        request.response.headers.set(
          'Access-Control-Allow-Origin',
          'http://127.0.0.1',
        );
      }
    } else {
      request.response.headers.set(
        'Access-Control-Allow-Origin',
        'http://127.0.0.1',
      );
    }
    request.response.headers.set(
      'Access-Control-Allow-Methods',
      'GET, HEAD, OPTIONS',
    );
    request.response.headers.set(
      'Access-Control-Allow-Headers',
      'Range, Content-Type, Accept',
    );
    request.response.headers.set('Accept-Ranges', 'bytes');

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
        } else if (segments.length == 3 &&
            (segments[2] == 'video' ||
                segments[2] == 'video.mp4' ||
                segments[2] == 'video.webm')) {
          await _handleDirectVideoRequest(request, lessonId);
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

  /// Generates a sanitized, collision-free local filename for an HLS media segment.
  /// Converts folder separators to underscores (e.g. `url_462/chunk.ts` -> `url_462_chunk.ts`)
  /// to preserve uniqueness across subdirectories while keeping standard names (`chunk-000.ts`) intact.
  static String getSegmentFilename(String rawUriOrPath, int index) {
    final clean = rawUriOrPath.split('?').first.trim();
    Uri? uri = Uri.tryParse(clean);
    String rawPath = clean;
    if (uri != null && uri.hasScheme) {
      rawPath = uri.path;
    }
    while (rawPath.startsWith('/') || rawPath.startsWith('\\')) {
      rawPath = rawPath.substring(1);
    }
    final sanitized = rawPath.replaceAll('/', '_').replaceAll('\\', '_');
    if (sanitized.isEmpty) {
      return 'seg_${index.toString().padLeft(4, '0')}.ts';
    }
    return sanitized;
  }

  /// Handles GET `/offline/<lessonId>/playlist.m3u8`
  Future<void> _handlePlaylistRequest(
    HttpRequest request,
    String lessonId,
  ) async {
    // Ephemeral session token authentication check
    final st = request.uri.queryParameters['st'];
    if (_sessionToken != null && (st == null || st != _sessionToken)) {
      request.response.statusCode = HttpStatus.forbidden;
      request.response.write('Forbidden: Invalid session token');
      await request.response.close();
      return;
    }

    final media = await _getDao().getByLessonId(lessonId);
    if (media == null) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('Offline lesson not found');
      await request.response.close();
      return;
    }

    final playlistFile = File(media.localPlaylistPath);
    String originalContent = '';
    if (await playlistFile.exists()) {
      originalContent = await playlistFile.readAsString();
    }

    // Direct video fallback (e.g. MP4 downloaded instead of HLS segments)
    if (originalContent.trim().isEmpty ||
        !originalContent.contains('#EXTM3U')) {
      final dur = media.durationSec > 0 ? media.durationSec : 3600;
      originalContent =
          '''#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:$dur
#EXTINF:$dur.0,
video.mp4
#EXT-X-ENDLIST''';
    }

    final rewritten = _rewritePlaylist(
      originalContent,
      lessonId,
      _server!.port,
    );

    final bodyBytes = utf8.encode(rewritten);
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
    request.response.headers.set(HttpHeaders.acceptRangesHeader, 'bytes');
    request.response.headers.contentLength = bodyBytes.length;

    try {
      if (request.method != 'HEAD') {
        request.response.add(bodyBytes);
      }
      await request.response.close();
    } catch (_) {}
  }

  /// Rewrites the M3U8 manifest so keys and segments point to the local loopback server.
  String _rewritePlaylist(String content, String lessonId, int port) {
    final baseUrl = 'http://127.0.0.1:$port/offline/$lessonId';
    final lines = LineSplitter.split(content).toList();
    final outputLines = <String>[];
    int segmentIndex = 0;
    final seen = <String, int>{};

    for (var line in lines) {
      final trimmed = line.trim();
      if (trimmed.isEmpty) {
        outputLines.add(line);
        continue;
      }

      if (trimmed.startsWith('#EXT-X-KEY:')) {
        final stParam = _sessionToken != null ? '?st=$_sessionToken' : '';
        // Rewrite URI="<any_key_url>" to URI="http://127.0.0.1:<port>/offline/<lessonId>/key?st=$_sessionToken"
        final rewrittenLine = trimmed.replaceAllMapped(
          RegExp(r'URI="([^"]*)"'),
          (match) => 'URI="$baseUrl/key$stParam"',
        );
        outputLines.add(rewrittenLine);
      } else if (!trimmed.startsWith('#')) {
        // Line represents a media segment file (.ts)
        final count = seen[trimmed] ?? 0;
        seen[trimmed] = count + 1;
        final baseFilename = getSegmentFilename(trimmed, segmentIndex);
        final segmentFilename = count == 0
            ? baseFilename
            : '${segmentIndex}_$baseFilename';
        segmentIndex++;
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
    // Ephemeral session token authentication check
    final st = request.uri.queryParameters['st'];
    if (_sessionToken == null || st == null || st != _sessionToken) {
      request.response.statusCode = HttpStatus.forbidden;
      request.response.write('Forbidden: Invalid session token');
      await request.response.close();
      return;
    }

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
      request.response.headers.set(HttpHeaders.acceptRangesHeader, 'bytes');

      try {
        if (request.method != 'HEAD') {
          request.response.add(rawKeyBytes);
        }
        await request.response.close();
      } catch (_) {}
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

    var segmentFile = File(targetPath);
    if (!await segmentFile.exists()) {
      // Fallback: check if file was saved with legacy basename
      final fallbackPath = p.normalize(
        p.join(normalizedFolder, p.basename(filename)),
      );
      final fallbackFile = File(fallbackPath);
      if (await fallbackFile.exists()) {
        segmentFile = fallbackFile;
      } else {
        request.response.statusCode = HttpStatus.notFound;
        request.response.write('Segment file not found: $filename');
        await request.response.close();
        return;
      }
    }

    await _streamFileWithRange(request, segmentFile, 'video/mp2t');
  }

  /// Handles direct single-file video playback requests (e.g. offline MP4).
  Future<void> _handleDirectVideoRequest(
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

    final folder = Directory(media.localFolderPath);
    if (!await folder.exists()) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('Local folder not found');
      await request.response.close();
      return;
    }

    File? videoFile;
    if (await File(media.localPlaylistPath).exists() &&
        !media.localPlaylistPath.endsWith('.m3u8')) {
      videoFile = File(media.localPlaylistPath);
    } else {
      final entries = await folder.list().toList();
      for (var entry in entries) {
        if (entry is File) {
          final ext = p.extension(entry.path).toLowerCase();
          if (ext == '.mp4' || ext == '.webm' || ext == '.mkv') {
            videoFile = entry;
            break;
          }
        }
      }
    }

    if (videoFile == null || !await videoFile.exists()) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('Video file not found');
      await request.response.close();
      return;
    }

    await _streamFileWithRange(request, videoFile, 'video/mp4');
  }

  /// Streams a local media file with full HTTP Range request support.
  Future<void> _streamFileWithRange(
    HttpRequest request,
    File file,
    String mimeType,
  ) async {
    final fileLength = await file.length();
    final rangeHeader = request.headers.value(HttpHeaders.rangeHeader);
    final parts = mimeType.split('/');
    final contentType = ContentType(parts[0], parts[1]);

    if (rangeHeader != null) {
      // Range: bytes=start-end, bytes=start-, or bytes=-suffix
      final match = RegExp(r'^bytes=(\d*)-(\d*)$')
          .firstMatch(rangeHeader.trim());
      if (match != null) {
        final startStr = match.group(1);
        final endStr = match.group(2);

        int start;
        int end;

        if (startStr != null &&
            startStr.isNotEmpty &&
            endStr != null &&
            endStr.isNotEmpty) {
          start = int.parse(startStr);
          end = int.parse(endStr);
        } else if (startStr != null && startStr.isNotEmpty) {
          start = int.parse(startStr);
          end = fileLength - 1;
        } else if (endStr != null && endStr.isNotEmpty) {
          final suffixLength = int.parse(endStr);
          start = (fileLength - suffixLength).clamp(0, fileLength - 1);
          end = fileLength - 1;
        } else {
          start = 0;
          end = fileLength - 1;
        }

        if (start >= fileLength || start > end) {
          request.response.statusCode = HttpStatus.requestedRangeNotSatisfiable;
          request.response.headers.set(
            HttpHeaders.contentRangeHeader,
            'bytes */$fileLength',
          );
          try {
            await request.response.close();
          } catch (_) {}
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
        request.response.headers.contentType = contentType;

        try {
          if (request.method != 'HEAD') {
            await request.response.addStream(file.openRead(start, end + 1));
          }
          await request.response.close();
        } catch (_) {}
        return;
      }
    }

    // Standard Full Content Response
    request.response.statusCode = HttpStatus.ok;
    request.response.headers.set(HttpHeaders.acceptRangesHeader, 'bytes');
    request.response.headers.contentLength = fileLength;
    request.response.headers.contentType = contentType;

    try {
      if (request.method != 'HEAD') {
        await request.response.addStream(file.openRead());
      }
      await request.response.close();
    } catch (_) {}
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
