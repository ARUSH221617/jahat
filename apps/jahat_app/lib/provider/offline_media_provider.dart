import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/media/offline_video_manager.dart';

@immutable
class OfflineMediaState {
  final List<OfflineMediaModel> items;
  final int totalStorageBytes;
  final bool isLoading;
  final Map<String, OfflineDownloadProgressEvent> activeProgress;
  final String? errorMessage;

  const OfflineMediaState({
    this.items = const [],
    this.totalStorageBytes = 0,
    this.isLoading = false,
    this.activeProgress = const {},
    this.errorMessage,
  });

  OfflineMediaModel? getItem(String lessonId) {
    try {
      return items.firstWhere((item) => item.lessonId == lessonId);
    } catch (_) {
      return null;
    }
  }

  bool isDownloaded(String lessonId) {
    final item = getItem(lessonId);
    return item != null && item.status == OfflineMediaStatus.completed;
  }

  bool isDownloading(String lessonId) {
    final item = getItem(lessonId);
    if (item?.status == OfflineMediaStatus.downloading) return true;
    final progress = activeProgress[lessonId];
    return progress?.status == OfflineMediaStatus.downloading;
  }

  bool isPaused(String lessonId) {
    final item = getItem(lessonId);
    return item?.status == OfflineMediaStatus.paused;
  }

  bool isExpired(String lessonId) {
    final item = getItem(lessonId);
    return item?.isExpired ?? false;
  }

  double getProgress(String lessonId) {
    final active = activeProgress[lessonId];
    if (active != null) return active.progress;
    final item = getItem(lessonId);
    return item?.progress ?? 0.0;
  }

  OfflineMediaState copyWith({
    List<OfflineMediaModel>? items,
    int? totalStorageBytes,
    bool? isLoading,
    Map<String, OfflineDownloadProgressEvent>? activeProgress,
    String? errorMessage,
  }) {
    return OfflineMediaState(
      items: items ?? this.items,
      totalStorageBytes: totalStorageBytes ?? this.totalStorageBytes,
      isLoading: isLoading ?? this.isLoading,
      activeProgress: activeProgress ?? this.activeProgress,
      errorMessage: errorMessage,
    );
  }
}

class OfflineMediaNotifier extends AppNotifier<OfflineMediaState> {
  OfflineVideoManager? _manager;
  StreamSubscription<OfflineDownloadProgressEvent>? _sub;

  OfflineMediaNotifier([this._manager]);

  OfflineVideoManager get manager {
    if (_manager != null) return _manager!;
    final r = refOrNull;
    if (r != null) return r.read(offlineVideoManagerProvider);
    return OfflineVideoManager();
  }

  @override
  OfflineMediaState build() {
    try {
      _manager ??= ref.watch(offlineVideoManagerProvider);
    } catch (_) {}

    _sub?.cancel();
    _sub = manager.progressStream.listen(_onProgressEvent);

    Future.microtask(() => refreshDownloads());

    return const OfflineMediaState(isLoading: true);
  }

  void _onProgressEvent(OfflineDownloadProgressEvent event) {
    final updatedMap = Map<String, OfflineDownloadProgressEvent>.from(
      state.activeProgress,
    );
    updatedMap[event.lessonId] = event;

    state = state.copyWith(activeProgress: updatedMap);

    if (event.status == OfflineMediaStatus.completed ||
        event.status == OfflineMediaStatus.failed ||
        event.status == OfflineMediaStatus.paused) {
      refreshDownloads();
    }
  }

  /// Reloads all offline media records and total storage usage.
  Future<void> refreshDownloads() async {
    try {
      final items = await manager.getAllDownloadedMedia();
      final usage = await manager.getTotalStorageUsage();
      state = state.copyWith(
        items: items,
        totalStorageBytes: usage,
        isLoading: false,
        errorMessage: null,
      );
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
    }
  }

  /// Enqueues a video lesson for background offline download.
  Future<void> startDownload({
    required String lessonId,
    required String courseId,
    required String lessonTitle,
    required String courseTitle,
    required String hlsMasterUrl,
    required String assetId,
    int? durationSec,
    List<VideoChapter>? chapters,
    List<InVideoQuiz>? quizzes,
  }) async {
    try {
      await manager.enqueueLessonDownload(
        lessonId: lessonId,
        courseId: courseId,
        lessonTitle: lessonTitle,
        courseTitle: courseTitle,
        hlsMasterUrl: hlsMasterUrl,
        assetId: assetId,
        durationSec: durationSec,
        chapters: chapters,
        quizzes: quizzes,
      );
      await refreshDownloads();
    } catch (e) {
      state = state.copyWith(errorMessage: e.toString());
    }
  }

  /// Pauses an active download.
  Future<void> pauseDownload(String lessonId) async {
    await manager.pauseDownload(lessonId);
    await refreshDownloads();
  }

  /// Resumes a paused download.
  Future<void> resumeDownload(String lessonId) async {
    await manager.resumeDownload(lessonId);
    await refreshDownloads();
  }

  /// Cancels and removes a download.
  Future<void> cancelDownload(String lessonId) async {
    await manager.cancelDownload(lessonId);
    final updated = Map<String, OfflineDownloadProgressEvent>.from(
      state.activeProgress,
    );
    updated.remove(lessonId);
    state = state.copyWith(activeProgress: updated);
    await refreshDownloads();
  }

  /// Deletes offline media files from disk and database.
  Future<void> deleteDownload(String lessonId) async {
    await manager.deleteOfflineMedia(lessonId);
    final updated = Map<String, OfflineDownloadProgressEvent>.from(
      state.activeProgress,
    );
    updated.remove(lessonId);
    state = state.copyWith(activeProgress: updated);
    await refreshDownloads();
  }

  /// Renews the 7-day timed offline license.
  Future<bool> renewLicense(String lessonId) async {
    final success = await manager.renewLicense(lessonId);
    if (success) {
      await refreshDownloads();
    }
    return success;
  }
}

final offlineVideoManagerProvider = Provider<OfflineVideoManager>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  return OfflineVideoManager(
    dio: apiService.coreClient.coreDio,
    mediaApi: apiService.media,
  );
});

final offlineMediaProvider =
    NotifierProvider<OfflineMediaNotifier, OfflineMediaState>(
      OfflineMediaNotifier.new,
    );
