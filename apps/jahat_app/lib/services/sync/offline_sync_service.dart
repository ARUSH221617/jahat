import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/logger/app_log_buffer.dart';
import 'package:jahat/services/logger/logger.dart';

/// Detailed result report for synchronized offline resources.
class SyncReport {
  final int syncedChats;
  final int syncedExams;
  final int syncedRemedial;
  final int failedCount;
  final DateTime timestamp;

  SyncReport({
    this.syncedChats = 0,
    this.syncedExams = 0,
    this.syncedRemedial = 0,
    this.failedCount = 0,
    DateTime? timestamp,
  }) : timestamp = timestamp ?? DateTime.now();

  int get totalSynced => syncedChats + syncedExams + syncedRemedial;
  bool get hasErrors => failedCount > 0;
  bool get isSuccess => failedCount == 0;

  SyncReport copyWith({
    int? syncedChats,
    int? syncedExams,
    int? syncedRemedial,
    int? failedCount,
    DateTime? timestamp,
  }) {
    return SyncReport(
      syncedChats: syncedChats ?? this.syncedChats,
      syncedExams: syncedExams ?? this.syncedExams,
      syncedRemedial: syncedRemedial ?? this.syncedRemedial,
      failedCount: failedCount ?? this.failedCount,
      timestamp: timestamp ?? this.timestamp,
    );
  }

  Map<String, dynamic> toMap() => {
    'syncedChats': syncedChats,
    'syncedExams': syncedExams,
    'syncedRemedial': syncedRemedial,
    'failedCount': failedCount,
    'totalSynced': totalSynced,
    'timestamp': timestamp.toIso8601String(),
  };

  @override
  String toString() =>
      'SyncReport(syncedChats: $syncedChats, syncedExams: $syncedExams, syncedRemedial: $syncedRemedial, failedCount: $failedCount)';
}

class OfflineSyncService {
  final ApiService apiService;
  final DatabaseService _dbService;
  final SyncApi? syncApi;

  ApiService get _apiService => apiService;
  SyncApi? get _syncApi => syncApi;

  int _lastChatFailures = 0;
  int _lastExamFailures = 0;
  int _lastRemedialFailures = 0;

  OfflineSyncService({
    required this.apiService,
    DatabaseService? dbService,
    this.syncApi,
  }) : _dbService = dbService ?? DatabaseService();

  /// Synchronizes pending chat messages with the server.
  Future<int> syncPendingChatMessages() async {
    _lastChatFailures = 0;
    int syncedCount = 0;
    try {
      final pendingList = await _dbService.chatDao.getPendingMessages();
      for (final msg in pendingList) {
        try {
          await _apiService.comments.createComment(
            targetType: 'CHAT_ROOM',
            targetId: msg.roomId,
            content: msg.content,
          );
          await _dbService.chatDao.saveMessage(
            msg.copyWith(status: MessageDeliveryStatus.sent),
          );
          syncedCount++;
        } catch (e) {
          _lastChatFailures++;
          AppLogger.log.w(
            '[OfflineSyncService] Failed to sync message ${msg.id}: $e',
          );
        }
      }
    } catch (e) {
      _lastChatFailures++;
      AppLogger.log.e('[OfflineSyncService] syncPendingChatMessages error: $e');
    }
    return syncedCount;
  }

  /// Reads queued exam submissions and pushes them to `_apiService.exam.submitExamAnswers`.
  Future<int> syncPendingExamSubmissions() async {
    _lastExamFailures = 0;
    int syncedCount = 0;
    try {
      final pendingList = await _dbService.examDao.getPendingSubmissions();
      for (final sub in pendingList) {
        try {
          await _apiService.exam.submitExamAnswers(
            sub.examId,
            sub.answers,
            submissionToken: sub.submissionToken,
            paperAttachmentUrl: sub.paperAttachmentUrl,
            timeSpentSeconds: sub.timeSpentSeconds,
          );
          await _dbService.examDao.markSubmissionSynced(sub.id);
          syncedCount++;
        } catch (e) {
          _lastExamFailures++;
          AppLogger.log.w(
            '[OfflineSyncService] Failed to sync exam submission ${sub.id}: $e',
          );
        }
      }
    } catch (e) {
      _lastExamFailures++;
      AppLogger.log.e(
        '[OfflineSyncService] syncPendingExamSubmissions error: $e',
      );
    }
    return syncedCount;
  }

  /// Synchronizes offline completed remedial interventions.
  Future<int> syncPendingRemedialActions() async {
    _lastRemedialFailures = 0;
    int syncedCount = 0;
    try {
      final pendingList = await _dbService.remedialDao
          .getPendingSyncInterventions();
      final syncedActionIds = <String>[];
      for (final item in pendingList) {
        final actionId = item['action_id']?.toString() ?? '';
        if (actionId.isEmpty) continue;
        try {
          final topicId = item['topic_id']?.toString() ?? '';
          final conceptId = topicId.isNotEmpty ? topicId : actionId;
          await _apiService.remedial.requestReassessment(conceptId: conceptId);
          syncedActionIds.add(actionId);
          syncedCount++;
        } catch (e) {
          _lastRemedialFailures++;
          AppLogger.log.w(
            '[OfflineSyncService] Failed to sync remedial action $actionId: $e',
          );
        }
      }
      if (syncedActionIds.isNotEmpty) {
        await _dbService.remedialDao.markInterventionsSynced(syncedActionIds);
      }
    } catch (e) {
      _lastRemedialFailures++;
      AppLogger.log.e(
        '[OfflineSyncService] syncPendingRemedialActions error: $e',
      );
    }
    return syncedCount;
  }

  /// Synchronizes gamification stats from remote server and updates local cache.
  Future<bool> syncGamificationState() async {
    try {
      final userId =
          (await AuthService.getCurrentUserId())?.toString() ?? 'default';
      final fresh = await _apiService.analytics.getDashboardAnalytics();
      await _dbService.gamificationDao.saveGamification(userId, fresh);
      return true;
    } catch (e) {
      AppLogger.log.w(
        '[OfflineSyncService] Failed to sync gamification state: $e',
      );
      return false;
    }
  }

  /// Counts queued chat, exam, remedial, and roadmap work.
  Future<int> getPendingCount() async {
    int total = 0;
    try {
      final chatPending = await _dbService.chatDao.getPendingMessages();
      total += chatPending.length;
    } catch (_) {}
    try {
      final examPending = await _dbService.examDao.getPendingSubmissions();
      total += examPending.length;
    } catch (_) {}
    try {
      final remedialPending = await _dbService.remedialDao
          .getPendingSyncInterventions();
      total += remedialPending.length;
    } catch (_) {}
    try {
      final userId =
          (await AuthService.getCurrentUserId())?.toString() ?? 'default';
      final roadmapPending = await _dbService.roadmapDao
          .getUnsyncedNodeProgressList(userId);
      total += roadmapPending.length;
    } catch (_) {}
    return total;
  }

  /// Orchestrates chat, exam, remedial, and gamification sync.
  Future<SyncReport> syncAllPendingData() async {
    final syncedChats = await syncPendingChatMessages();
    final syncedExams = await syncPendingExamSubmissions();
    final syncedRemedial = await syncPendingRemedialActions();
    final gamificationSynced = await syncGamificationState();

    final totalFailures =
        _lastChatFailures +
        _lastExamFailures +
        _lastRemedialFailures +
        (gamificationSynced ? 0 : 1);

    return SyncReport(
      syncedChats: syncedChats,
      syncedExams: syncedExams,
      syncedRemedial: syncedRemedial,
      failedCount: totalFailures,
      timestamp: DateTime.now(),
    );
  }

  /// Full synchronization orchestration including batch API push to POST /api/v1/sync/batch.
  Future<SyncReport> syncAll() async {
    int syncedBatchExams = 0;
    var batchFailures = 0;
    try {
      final pendingExams = await _dbService.examDao.getPendingSubmissions();
      final userId =
          (await AuthService.getCurrentUserId())?.toString() ?? 'default';
      final nodeProgressList = await _dbService.roadmapDao
          .getUnsyncedNodeProgressList(userId);

      final activeSyncApi = _syncApi;
      if (activeSyncApi != null &&
          (pendingExams.isNotEmpty || nodeProgressList.isNotEmpty)) {
        final serializedExams = pendingExams
            .map(
              (e) => {
                'id': e.id,
                'examId': e.examId,
                'answers': e.answers,
                'submissionToken': e.submissionToken,
                'paperAttachmentUrl': e.paperAttachmentUrl,
                'timeSpentSeconds': e.timeSpentSeconds,
                'createdAt': e.createdAt.toIso8601String(),
              },
            )
            .toList();
        final payload = {
          'pendingExams': serializedExams,
          'submissions': serializedExams,
          'examSubmissions': serializedExams,
          'nodeProgress': nodeProgressList.map((p) => p.toJson()).toList(),
        };
        await _syncBatchWithBackoff(activeSyncApi, payload);
        for (final sub in pendingExams) {
          await _dbService.examDao.markSubmissionSynced(sub.id);
          syncedBatchExams++;
        }
        if (nodeProgressList.isNotEmpty) {
          await _dbService.roadmapDao.markNodeProgressSynced(nodeProgressList);
        }
      }
    } catch (e) {
      batchFailures = 1;
      AppLogger.log.w('[OfflineSyncService] batch sync error: $e');
    }

    final pendingReport = await syncAllPendingData();
    final report = pendingReport.copyWith(
      syncedExams: pendingReport.syncedExams + syncedBatchExams,
      failedCount: pendingReport.failedCount + batchFailures,
    );
    AppLogger.diagnostics.record(
      AppLogSource.sync,
      'Sync finished with ${report.failedCount} failures',
      level: report.hasErrors ? AppLogLevel.warning : AppLogLevel.info,
    );
    return report;
  }

  /// Retries batch sync with exponential backoff so transient offline/network
  /// blips do not drop unsynced node progress (`T048`).
  Future<void> _syncBatchWithBackoff(
    SyncApi api,
    Map<String, dynamic> payload, {
    int maxAttempts = 3,
  }) async {
    Object? lastError;
    for (int attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        await api.syncBatch(payload);
        return;
      } catch (e) {
        lastError = e;
        if (attempt + 1 < maxAttempts) {
          await Future.delayed(Duration(milliseconds: 500 * (1 << attempt)));
        }
      }
    }
    if (lastError != null) throw lastError;
  }

  /// Refreshes and caches roadmap and node progress.
  Future<void> prefetchCourseRoadmap(String courseId) async {
    try {
      final roadmap = await _apiService.roadmap.getCourseRoadmap(
        courseId,
        useCache: false,
      );
      await _dbService.roadmapDao.saveRoadmap(roadmap);

      final progress = await _apiService.roadmap.getCourseRoadmapProgress(
        courseId,
      );
      for (final p in progress.nodesProgress) {
        await _dbService.roadmapDao.saveNodeProgress(p, isSynced: true);
      }
      AppLogger.log.i(
        '[OfflineSyncService] Roadmap cached for course $courseId',
      );
    } catch (e) {
      AppLogger.log.w('[OfflineSyncService] prefetchCourseRoadmap failed: $e');
    }
  }
}
