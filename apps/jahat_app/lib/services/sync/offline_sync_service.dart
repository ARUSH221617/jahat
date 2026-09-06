import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/logger/logger.dart';

class OfflineSyncService {
  final ApiService _apiService;
  final DatabaseService _dbService;

  OfflineSyncService({
    required ApiService apiService,
    DatabaseService? dbService,
  })  : _apiService = apiService,
        _dbService = dbService ?? DatabaseService();

  /// Synchronizes pending chat messages with the server.
  Future<int> syncPendingChatMessages() async {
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
          AppLogger.log
              .w('[OfflineSyncService] Failed to sync message ${msg.id}: $e');
        }
      }
    } catch (e) {
      AppLogger.log.e('[OfflineSyncService] syncPendingChatMessages error: $e');
    }
    return syncedCount;
  }

  /// Refreshes and caches roadmap and node progress.
  Future<void> prefetchCourseRoadmap(String courseId) async {
    try {
      final roadmap =
          await _apiService.roadmap.getCourseRoadmap(courseId, useCache: false);
      await _dbService.roadmapDao.saveRoadmap(roadmap);

      final progress =
          await _apiService.roadmap.getCourseRoadmapProgress(courseId);
      for (final p in progress.nodesProgress) {
        await _dbService.roadmapDao.saveNodeProgress(p);
      }
      AppLogger.log
          .i('[OfflineSyncService] Roadmap cached for course $courseId');
    } catch (e) {
      AppLogger.log.w('[OfflineSyncService] prefetchCourseRoadmap failed: $e');
    }
  }
}
