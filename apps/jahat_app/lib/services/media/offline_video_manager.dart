import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/services/api/api_endpoints.dart';
import 'package:jahat/services/api/media_api.dart';
import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/services/media/local_media_server.dart';
import 'package:jahat/utils/env.dart';
import 'package:jahat/utils/xor_cipher.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

/// Progress event emitted during offline download lifecycle.
class OfflineDownloadProgressEvent {
  final String lessonId;
  final double progress; // 0.0 - 1.0
  final int downloadedBytes;
  final int totalBytes;
  final OfflineMediaStatus status;
  final String? errorMessage;

  const OfflineDownloadProgressEvent({
    required this.lessonId,
    required this.progress,
    required this.downloadedBytes,
    required this.totalBytes,
    required this.status,
    this.errorMessage,
  });
}

/// Orchestrates encrypted offline HLS video downloads, segment fetching,
/// local manifest rewriting, and license lifecycle management.
class OfflineVideoManager {
  static final OfflineVideoManager _instance = OfflineVideoManager._internal();

  factory OfflineVideoManager({
    OfflineMediaDao? offlineMediaDao,
    Dio? dio,
    MediaApi? mediaApi,
    Directory? customBaseDir,
  }) {
    if (offlineMediaDao != null) _instance._offlineMediaDao = offlineMediaDao;
    if (dio != null) _instance._dio = dio;
    if (mediaApi != null) _instance._mediaApi = mediaApi;
    if (customBaseDir != null) _instance._customBaseDir = customBaseDir;
    return _instance;
  }

  OfflineVideoManager._internal();

  OfflineMediaDao? _offlineMediaDao;
  Dio? _dio;
  MediaApi? _mediaApi;
  Directory? _customBaseDir;

  final Map<String, CancelToken> _activeCancelTokens = {};
  final StreamController<OfflineDownloadProgressEvent> _progressController =
      StreamController<OfflineDownloadProgressEvent>.broadcast();

  Stream<OfflineDownloadProgressEvent> get progressStream =>
      _progressController.stream;

  /// Stream filtered for a specific lessonId.
  Stream<OfflineDownloadProgressEvent> watchLesson(String lessonId) {
    return _progressController.stream.where((e) => e.lessonId == lessonId);
  }

  OfflineMediaDao get _dao =>
      _offlineMediaDao ?? DatabaseService().offlineMediaDao;

  Dio get _httpClient => _dio ?? createAppDio();

  Future<Directory> _getBaseDirectory() async {
    if (_customBaseDir != null) return _customBaseDir!;
    try {
      final docDir = await getApplicationDocumentsDirectory();
      return docDir;
    } catch (_) {
      return Directory.systemTemp;
    }
  }

  /// Downloads and stores an encrypted HLS video lesson for offline viewing.
  Future<void> enqueueLessonDownload({
    required String lessonId,
    required String courseId,
    required String lessonTitle,
    required String courseTitle,
    required String hlsMasterUrl,
    required String assetId,
    int? durationSec,
    List<VideoChapter>? chapters,
    List<InVideoQuiz>? quizzes,
    Uint8List? preloadedKeyBytes,
  }) async {
    final cancelToken = CancelToken();
    _activeCancelTokens[lessonId] = cancelToken;

    final baseDir = await _getBaseDirectory();
    final lessonFolder = Directory(
      p.join(baseDir.path, 'offline_media', lessonId),
    );
    await lessonFolder.create(recursive: true);

    try {
      _progressController.add(
        OfflineDownloadProgressEvent(
          lessonId: lessonId,
          progress: 0.0,
          downloadedBytes: 0,
          totalBytes: 0,
          status: OfflineMediaStatus.downloading,
        ),
      );

      // 1. Acquire and encrypt 16-byte AES-128 key
      Uint8List rawKey;
      if (preloadedKeyBytes != null && preloadedKeyBytes.length == 16) {
        rawKey = preloadedKeyBytes;
      } else {
        rawKey = await _fetchMediaKey(assetId);
      }

      final cipherKey = Env.get('XOR_CIPHER_KEY');
      final cipher = XorCipher(
        cipherKey.isNotEmpty ? cipherKey : 'jahat_secure_storage_xor_key_32c',
      );
      final encryptedKeyBytes = cipher.encrypt(rawKey);
      final encryptedKeyHex = _bytesToHex(encryptedKeyBytes);
      final keyExpiresAt = DateTime.now().add(const Duration(days: 7));

      // 2. Fetch target variant playlist
      final playlistResolution = await _resolveAndFetchPlaylist(
        hlsMasterUrl,
        cancelToken,
      );

      final playlistFile = File(p.join(lessonFolder.path, 'playlist.m3u8'));
      await playlistFile.writeAsString(playlistResolution.content);

      final segmentUrls = playlistResolution.segmentUrls;
      final segmentRelativePaths = playlistResolution.segmentRelativePaths;
      final totalSegments = segmentUrls.length;

      // 3. Save initial database entry
      final offlineModel = OfflineMediaModel(
        lessonId: lessonId,
        courseId: courseId,
        assetId: assetId,
        lessonTitle: lessonTitle,
        courseTitle: courseTitle,
        durationSec: durationSec ?? 0,
        totalBytes: 0,
        downloadedBytes: 0,
        status: OfflineMediaStatus.downloading,
        localFolderPath: lessonFolder.path,
        localPlaylistPath: playlistFile.path,
        encryptedKeyHex: encryptedKeyHex,
        keyExpiresAt: keyExpiresAt,
        chaptersJson: chapters != null
            ? jsonEncode(chapters.map((c) => c.toJson()).toList())
            : null,
        quizzesJson: quizzes != null
            ? jsonEncode(quizzes.map((q) => q.toJson()).toList())
            : null,
        createdAt: DateTime.now(),
      );
      await _dao.save(offlineModel);

      // 4. Download media segments (.ts) with bounded concurrency (pool of 3)
      final seen = <String, int>{};
      final segmentFilenames = <String>[];
      for (int i = 0; i < totalSegments; i++) {
        final relPath = segmentRelativePaths[i];
        final count = seen[relPath] ?? 0;
        seen[relPath] = count + 1;
        final baseFilename = LocalMediaServer.getSegmentFilename(relPath, i);
        final filename = count == 0 ? baseFilename : '${i}_$baseFilename';
        segmentFilenames.add(filename);
      }

      // Save metadata for resume capabilities
      final metadataFile = File(p.join(lessonFolder.path, 'metadata.json'));
      await metadataFile.writeAsString(
        jsonEncode({
          'hlsMasterUrl': hlsMasterUrl,
          'assetId': assetId,
          'totalSegments': totalSegments,
          'segmentUrls': segmentUrls,
          'segmentRelativePaths': segmentRelativePaths,
          'segmentFilenames': segmentFilenames,
        }),
      );

      int totalBytesAccumulated = 0;
      int completedSegments = 0;

      final tasks = List.generate(
        totalSegments,
        (i) => (
          index: i,
          url: segmentUrls[i],
          path: p.join(lessonFolder.path, segmentFilenames[i]),
        ),
      );

      Future<void> processSegment(
        ({int index, String url, String path}) task,
      ) async {
        final bytes = await _downloadSegmentSafely(
          segUrl: task.url,
          targetPath: task.path,
          cancelToken: cancelToken,
        );

        completedSegments++;
        totalBytesAccumulated += bytes;

        final estimatedTotal =
            (totalBytesAccumulated / completedSegments * totalSegments).round();
        final totalBytesToReport = estimatedTotal > totalBytesAccumulated
            ? estimatedTotal
            : totalBytesAccumulated;
        final currentProgress = completedSegments / totalSegments;

        _progressController.add(
          OfflineDownloadProgressEvent(
            lessonId: lessonId,
            progress: currentProgress,
            downloadedBytes: totalBytesAccumulated,
            totalBytes: totalBytesToReport,
            status: OfflineMediaStatus.downloading,
          ),
        );

        // Update DB periodically
        if (completedSegments % 5 == 0 || completedSegments == totalSegments) {
          await _dao.updateProgress(
            lessonId,
            totalBytesAccumulated,
            totalBytes: totalBytesToReport,
          );
        }
      }

      await _runWithBoundedConcurrency(
        tasks,
        concurrency: 3,
        worker: processSegment,
        cancelToken: cancelToken,
      );

      // Verify all segments exist on disk and are not empty
      int verifiedTotalBytes = 0;
      for (final filename in segmentFilenames) {
        final f = File(p.join(lessonFolder.path, filename));
        if (!await f.exists() || await f.length() == 0) {
          throw Exception('Segment verification failed on disk for $filename');
        }
        verifiedTotalBytes += await f.length();
      }

      // 5. Mark completed in DB
      await _dao.markCompleted(lessonId, totalBytes: verifiedTotalBytes);
      _activeCancelTokens.remove(lessonId);

      _progressController.add(
        OfflineDownloadProgressEvent(
          lessonId: lessonId,
          progress: 1.0,
          downloadedBytes: verifiedTotalBytes,
          totalBytes: verifiedTotalBytes,
          status: OfflineMediaStatus.completed,
        ),
      );
      AppLogger.log.i(
        '[OfflineVideoManager] Lesson $lessonId downloaded successfully ($verifiedTotalBytes bytes).',
      );
    } on DioException catch (e) {
      if (e.type == DioExceptionType.cancel) {
        AppLogger.log.i(
          '[OfflineVideoManager] Download paused/canceled for lesson $lessonId',
        );
        await _dao.updateStatus(lessonId, OfflineMediaStatus.paused);
        _progressController.add(
          OfflineDownloadProgressEvent(
            lessonId: lessonId,
            progress: 0.0,
            downloadedBytes: 0,
            totalBytes: 0,
            status: OfflineMediaStatus.paused,
          ),
        );
      } else {
        AppLogger.log.e(
          '[OfflineVideoManager] Network error downloading $lessonId: $e',
        );
        await _dao.updateStatus(lessonId, OfflineMediaStatus.failed);
        _progressController.add(
          OfflineDownloadProgressEvent(
            lessonId: lessonId,
            progress: 0.0,
            downloadedBytes: 0,
            totalBytes: 0,
            status: OfflineMediaStatus.failed,
            errorMessage: e.message,
          ),
        );
      }
      _activeCancelTokens.remove(lessonId);
      rethrow;
    } catch (e, stack) {
      AppLogger.log.e(
        '[OfflineVideoManager] Unexpected download failure: $e',
        error: e,
        stackTrace: stack,
      );
      await _dao.updateStatus(lessonId, OfflineMediaStatus.failed);
      _progressController.add(
        OfflineDownloadProgressEvent(
          lessonId: lessonId,
          progress: 0.0,
          downloadedBytes: 0,
          totalBytes: 0,
          status: OfflineMediaStatus.failed,
          errorMessage: e.toString(),
        ),
      );
      _activeCancelTokens.remove(lessonId);
      rethrow;
    }
  }

  /// Pauses an active download.
  Future<void> pauseDownload(String lessonId) async {
    final token = _activeCancelTokens[lessonId];
    if (token != null && !token.isCancelled) {
      token.cancel('Paused by user');
      _activeCancelTokens.remove(lessonId);
    }
    await _dao.updateStatus(lessonId, OfflineMediaStatus.paused);
  }

  /// Resumes a paused or failed download.
  Future<void> resumeDownload(String lessonId) async {
    final media = await _dao.getByLessonId(lessonId);
    if (media == null) return;

    final playlistFile = File(media.localPlaylistPath);
    if (!await playlistFile.exists()) {
      await _dao.updateStatus(lessonId, OfflineMediaStatus.failed);
      return;
    }

    final cancelToken = CancelToken();
    _activeCancelTokens[lessonId] = cancelToken;

    try {
      await _dao.updateStatus(lessonId, OfflineMediaStatus.downloading);

      final metadataFile = File(p.join(media.localFolderPath, 'metadata.json'));
      List<String> segmentUrls = [];
      List<String> segmentFilenames = [];

      if (await metadataFile.exists()) {
        try {
          final metaJson = jsonDecode(
            await metadataFile.readAsString(),
          ) as Map<String, dynamic>;
          segmentUrls =
              (metaJson['segmentUrls'] as List?)
                  ?.map((e) => e.toString())
                  .toList() ??
              [];
          segmentFilenames =
              (metaJson['segmentFilenames'] as List?)
                  ?.map((e) => e.toString())
                  .toList() ??
              [];
        } catch (e) {
          AppLogger.log.w(
            '[OfflineVideoManager] Failed to read metadata.json for $lessonId: $e',
          );
        }
      }

      // If metadata was missing or incomplete, reconstruct from playlistFile
      if (segmentFilenames.isEmpty ||
          segmentUrls.length != segmentFilenames.length) {
        segmentFilenames.clear();
        segmentUrls.clear();
        final content = await playlistFile.readAsString();
        final lines = LineSplitter.split(content).toList();
        final seen = <String, int>{};
        int segIndex = 0;

        for (var line in lines) {
          final trimmed = line.trim();
          if (trimmed.isNotEmpty && !trimmed.startsWith('#')) {
            final count = seen[trimmed] ?? 0;
            seen[trimmed] = count + 1;
            final baseFilename = LocalMediaServer.getSegmentFilename(
              trimmed,
              segIndex,
            );
            final filename = count == 0
                ? baseFilename
                : '${segIndex}_$baseFilename';
            segmentFilenames.add(filename);
            segmentUrls.add(trimmed);
            segIndex++;
          }
        }
      }

      final totalSegments = segmentFilenames.length < segmentUrls.length
          ? segmentFilenames.length
          : segmentUrls.length;
      if (totalSegments == 0) {
        throw Exception('No segments found in playlist for lesson $lessonId');
      }

      // Check missing segments and calculate already downloaded bytes
      int totalBytesAccumulated = 0;
      int completedSegments = 0;

      for (int i = 0; i < totalSegments; i++) {
        final segPath = p.join(media.localFolderPath, segmentFilenames[i]);
        final segFile = File(segPath);
        if (await segFile.exists() && await segFile.length() > 0) {
          totalBytesAccumulated += await segFile.length();
          completedSegments++;
        }
      }

      // If all or some segments already exist, emit initial progress
      if (completedSegments > 0) {
        final estimatedTotal =
            (totalBytesAccumulated / completedSegments * totalSegments).round();
        final totalBytesToReport = estimatedTotal > totalBytesAccumulated
            ? estimatedTotal
            : totalBytesAccumulated;
        _progressController.add(
          OfflineDownloadProgressEvent(
            lessonId: lessonId,
            progress: completedSegments / totalSegments,
            downloadedBytes: totalBytesAccumulated,
            totalBytes: totalBytesToReport,
            status: OfflineMediaStatus.downloading,
          ),
        );
      }

      // Download any missing segments with bounded concurrency
      final tasks = List.generate(
        totalSegments,
        (i) => (
          index: i,
          url: segmentUrls[i],
          path: p.join(media.localFolderPath, segmentFilenames[i]),
        ),
      );

      Future<void> processSegment(
        ({int index, String url, String path}) task,
      ) async {
        final segFile = File(task.path);
        // Skip already downloaded and non-empty segments
        if (await segFile.exists() && await segFile.length() > 0) {
          return;
        }

        // If URL is not absolute (e.g. reconstructed from relative playlist lines without metadata), skip network download
        if (task.url.isEmpty || !task.url.startsWith('http')) {
          AppLogger.log.w(
            '[OfflineVideoManager] Skipping segment ${task.index}: invalid remote URL (${task.url})',
          );
          return;
        }

        final bytes = await _downloadSegmentSafely(
          segUrl: task.url,
          targetPath: task.path,
          cancelToken: cancelToken,
        );

        completedSegments++;
        totalBytesAccumulated += bytes;

        final estimatedTotal =
            (totalBytesAccumulated / completedSegments * totalSegments).round();
        final totalBytesToReport = estimatedTotal > totalBytesAccumulated
            ? estimatedTotal
            : totalBytesAccumulated;
        final currentProgress = completedSegments / totalSegments;

        _progressController.add(
          OfflineDownloadProgressEvent(
            lessonId: lessonId,
            progress: currentProgress,
            downloadedBytes: totalBytesAccumulated,
            totalBytes: totalBytesToReport,
            status: OfflineMediaStatus.downloading,
          ),
        );

        if (completedSegments % 5 == 0 || completedSegments == totalSegments) {
          await _dao.updateProgress(
            lessonId,
            totalBytesAccumulated,
            totalBytes: totalBytesToReport,
          );
        }
      }

      await _runWithBoundedConcurrency(
        tasks,
        concurrency: 3,
        worker: processSegment,
        cancelToken: cancelToken,
      );

      // Verify all segments exist on disk and are non-empty
      bool allValid = true;
      int verifiedTotalBytes = 0;
      for (final filename in segmentFilenames) {
        final f = File(p.join(media.localFolderPath, filename));
        if (!await f.exists() || await f.length() == 0) {
          allValid = false;
          break;
        }
        verifiedTotalBytes += await f.length();
      }

      if (!allValid) {
        throw Exception('Not all segments were verified on disk after resume');
      }

      await _dao.markCompleted(lessonId, totalBytes: verifiedTotalBytes);
      _activeCancelTokens.remove(lessonId);

      _progressController.add(
        OfflineDownloadProgressEvent(
          lessonId: lessonId,
          progress: 1.0,
          downloadedBytes: verifiedTotalBytes,
          totalBytes: verifiedTotalBytes,
          status: OfflineMediaStatus.completed,
        ),
      );
    } on DioException catch (e) {
      if (e.type == DioExceptionType.cancel) {
        await _dao.updateStatus(lessonId, OfflineMediaStatus.paused);
        _progressController.add(
          OfflineDownloadProgressEvent(
            lessonId: lessonId,
            progress: 0.0,
            downloadedBytes: 0,
            totalBytes: 0,
            status: OfflineMediaStatus.paused,
          ),
        );
      } else {
        await _dao.updateStatus(lessonId, OfflineMediaStatus.failed);
        _progressController.add(
          OfflineDownloadProgressEvent(
            lessonId: lessonId,
            progress: 0.0,
            downloadedBytes: 0,
            totalBytes: 0,
            status: OfflineMediaStatus.failed,
            errorMessage: e.message,
          ),
        );
      }
      _activeCancelTokens.remove(lessonId);
    } catch (e) {
      _activeCancelTokens.remove(lessonId);
      await _dao.updateStatus(lessonId, OfflineMediaStatus.failed);
      _progressController.add(
        OfflineDownloadProgressEvent(
          lessonId: lessonId,
          progress: 0.0,
          downloadedBytes: 0,
          totalBytes: 0,
          status: OfflineMediaStatus.failed,
          errorMessage: e.toString(),
        ),
      );
    }
  }

  /// Cancels an in-progress download and cleans up temporary files.
  Future<void> cancelDownload(String lessonId) async {
    final token = _activeCancelTokens[lessonId];
    if (token != null && !token.isCancelled) {
      token.cancel('Cancelled by user');
      _activeCancelTokens.remove(lessonId);
    }
    await deleteOfflineMedia(lessonId);
  }

  /// Completely deletes downloaded files and removes database record.
  Future<void> deleteOfflineMedia(String lessonId) async {
    final media = await _dao.getByLessonId(lessonId);
    if (media != null) {
      try {
        final folder = Directory(media.localFolderPath);
        if (await folder.exists()) {
          await folder.delete(recursive: true);
        }
      } catch (e) {
        AppLogger.log.w('[OfflineVideoManager] Folder delete warning: $e');
      }
    }
    await _dao.delete(lessonId);
    _progressController.add(
      OfflineDownloadProgressEvent(
        lessonId: lessonId,
        progress: 0.0,
        downloadedBytes: 0,
        totalBytes: 0,
        status: OfflineMediaStatus.queued,
      ),
    );
  }

  /// Renews a timed license key by connecting to the online media key endpoint.
  Future<bool> renewLicense(String lessonId) async {
    final media = await _dao.getByLessonId(lessonId);
    if (media == null) return false;

    try {
      final rawKey = await _fetchMediaKey(media.assetId);
      final cipherKey = Env.get('XOR_CIPHER_KEY');
      final cipher = XorCipher(
        cipherKey.isNotEmpty ? cipherKey : 'jahat_secure_storage_xor_key_32c',
      );
      final encryptedBytes = cipher.encrypt(rawKey);
      final encryptedHex = _bytesToHex(encryptedBytes);
      final newExpiry = DateTime.now().add(const Duration(days: 7));

      await _dao.updateKey(
        lessonId,
        encryptedKeyHex: encryptedHex,
        keyExpiresAt: newExpiry,
      );
      AppLogger.log.i(
        '[OfflineVideoManager] Successfully renewed license for lesson $lessonId',
      );
      return true;
    } catch (e) {
      AppLogger.log.e(
        '[OfflineVideoManager] Failed to renew license for $lessonId: $e',
      );
      return false;
    }
  }

  Future<OfflineMediaModel?> getOfflineMedia(String lessonId) =>
      _dao.getByLessonId(lessonId);

  Future<List<OfflineMediaModel>> getAllDownloadedMedia() => _dao.getAll();

  Future<int> getTotalStorageUsage() => _dao.getTotalStorageUsage();

  /// Fetches raw 16-byte key from media API or CoreApiClient.
  Future<Uint8List> _fetchMediaKey(String assetId) async {
    if (_mediaApi != null) {
      try {
        return await _mediaApi!.getMediaKey(assetId);
      } catch (_) {}
    }

    final keyUrl =
        '${ApiEndpoints.coreBaseUrl}${ApiEndpoints.mediaKey(assetId)}';
    final res = await _httpClient.get<List<int>>(
      keyUrl,
      options: Options(responseType: ResponseType.bytes),
    );
    if (res.data != null && res.data!.isNotEmpty) {
      return Uint8List.fromList(res.data!);
    }
    throw Exception('Failed to retrieve 16-byte AES key for asset: $assetId');
  }

  /// Resolves master playlist into a variant playlist and extracts segment URLs and relative paths.
  Future<
    ({
      String content,
      List<String> segmentUrls,
      List<String> segmentRelativePaths,
    })
  >
  _resolveAndFetchPlaylist(String masterUrl, CancelToken cancelToken) async {
    final effectiveMasterUrl = ApiEndpoints.resolveUrl(masterUrl);

    final res = await _httpClient.get<String>(
      effectiveMasterUrl,
      options: Options(responseType: ResponseType.plain),
      cancelToken: cancelToken,
    );
    final text = res.data ?? '';

    // Direct video file fallback (e.g. MP4 or single video stream)
    if (!text.contains('#EXTM3U')) {
      final synthetic = '''#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:3600
#EXTINF:3600.0,
video.mp4
#EXT-X-ENDLIST''';
      return (
        content: synthetic,
        segmentUrls: [effectiveMasterUrl],
        segmentRelativePaths: ['video.mp4'],
      );
    }

    String targetVariantUrl = effectiveMasterUrl;
    String targetVariantContent = text;

    // Check if master playlist
    if (text.contains('#EXT-X-STREAM-INF')) {
      final lines = LineSplitter.split(text).toList();
      String? bestVariantPath;

      for (int i = 0; i < lines.length - 1; i++) {
        final line = lines[i].trim();
        if (line.startsWith('#EXT-X-STREAM-INF')) {
          final nextLine = lines[i + 1].trim();
          if (!nextLine.startsWith('#') && nextLine.isNotEmpty) {
            // Prefer 720p or 480p
            if (line.contains('1280x720') || line.contains('720p')) {
              bestVariantPath = nextLine;
              break;
            }
            bestVariantPath ??= nextLine;
          }
        }
      }

      if (bestVariantPath != null) {
        final resolvedUri = Uri.parse(effectiveMasterUrl)
            .resolve(bestVariantPath);
        targetVariantUrl = resolvedUri.toString();

        final variantRes = await _httpClient.get<String>(
          targetVariantUrl,
          options: Options(responseType: ResponseType.plain),
          cancelToken: cancelToken,
        );
        targetVariantContent = variantRes.data ?? '';
      }
    }

    // Extract segment URLs and relative paths
    final segmentUrls = <String>[];
    final segmentRelativePaths = <String>[];
    final variantUri = Uri.parse(targetVariantUrl);
    final contentLines = LineSplitter.split(targetVariantContent).toList();

    for (var line in contentLines) {
      final trimmed = line.trim();
      if (trimmed.isNotEmpty && !trimmed.startsWith('#')) {
        final segUri = variantUri.resolve(trimmed);
        segmentUrls.add(segUri.toString());
        segmentRelativePaths.add(trimmed);
      }
    }

    return (
      content: targetVariantContent,
      segmentUrls: segmentUrls,
      segmentRelativePaths: segmentRelativePaths,
    );
  }

  /// Safely downloads a segment using a `.part` temporary file and atomic rename,
  /// with up to [maxRetries] retries on network transient failures.
  Future<int> _downloadSegmentSafely({
    required String segUrl,
    required String targetPath,
    required CancelToken cancelToken,
    int maxRetries = 2,
  }) async {
    final segFile = File(targetPath);
    if (await segFile.exists()) {
      final len = await segFile.length();
      if (len > 0) return len;
    }

    final partFile = File('$targetPath.part');
    int attempts = 0;

    while (true) {
      if (cancelToken.isCancelled) {
        throw DioException(
          requestOptions: RequestOptions(path: segUrl),
          type: DioExceptionType.cancel,
          message: 'Download cancelled by user',
        );
      }

      try {
        if (await partFile.exists()) {
          try {
            await partFile.delete();
          } catch (_) {}
        }

        await _httpClient.download(
          segUrl,
          partFile.path,
          cancelToken: cancelToken,
        );

        if (!await partFile.exists() || await partFile.length() == 0) {
          throw Exception('Downloaded segment is empty: $targetPath');
        }

        if (await segFile.exists()) {
          try {
            await segFile.delete();
          } catch (_) {}
        }

        try {
          await partFile.rename(targetPath);
        } catch (_) {
          await partFile.copy(targetPath);
          await partFile.delete();
        }

        return await File(targetPath).length();
      } catch (e) {
        if (cancelToken.isCancelled || attempts >= maxRetries) {
          if (await partFile.exists()) {
            try {
              await partFile.delete();
            } catch (_) {}
          }
          rethrow;
        }
        attempts++;
        final delayMs = 500 * (1 << (attempts - 1));
        await Future.delayed(Duration(milliseconds: delayMs));
      }
    }
  }

  /// Runs tasks with bounded concurrency (worker pool).
  Future<void> _runWithBoundedConcurrency<T>(
    List<T> items, {
    required int concurrency,
    required Future<void> Function(T item) worker,
    required CancelToken cancelToken,
  }) async {
    if (items.isEmpty) return;
    int nextIndex = 0;
    Object? firstError;
    StackTrace? firstStackTrace;

    final workerCount = concurrency < items.length ? concurrency : items.length;
    final workers = List.generate(workerCount, (_) async {
      while (true) {
        if (cancelToken.isCancelled || firstError != null) break;
        if (nextIndex >= items.length) break;
        final indexToProcess = nextIndex++;

        try {
          await worker(items[indexToProcess]);
        } catch (e, st) {
          firstError ??= e;
          firstStackTrace ??= st;
          break;
        }
      }
    });

    await Future.wait(workers);

    if (firstError != null) {
      Error.throwWithStackTrace(
        firstError!,
        firstStackTrace ?? StackTrace.current,
      );
    }
  }

  static String _bytesToHex(Uint8List bytes) {
    return bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  }
}
