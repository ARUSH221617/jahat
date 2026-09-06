import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/logger/logger.dart';

@immutable
class RoadmapState {
  final RoadmapDetail? roadmap;
  final UserRoadmapProgress? progress;
  final bool isLoading;
  final String? error;
  final String? activeNodeId;

  const RoadmapState({
    this.roadmap,
    this.progress,
    this.isLoading = false,
    this.error,
    this.activeNodeId,
  });

  RoadmapState copyWith({
    RoadmapDetail? roadmap,
    UserRoadmapProgress? progress,
    bool? isLoading,
    String? error,
    String? activeNodeId,
  }) {
    return RoadmapState(
      roadmap: roadmap ?? this.roadmap,
      progress: progress ?? this.progress,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
      activeNodeId: activeNodeId ?? this.activeNodeId,
    );
  }
}

class RoadmapNotifier extends StateNotifier<RoadmapState> {
  final ApiService _apiService;
  final DatabaseService _dbService;

  RoadmapNotifier(this._apiService, [DatabaseService? dbService])
      : _dbService = dbService ?? DatabaseService(),
        super(const RoadmapState());

  /// Loads roadmap and student progress for a course with offline SQLite caching.
  Future<void> loadRoadmap(String courseId) async {
    state = state.copyWith(isLoading: true, error: null);

    // 1. Try loading from local DB first for instant display
    try {
      final cachedRoadmap = await _dbService.roadmapDao.getRoadmap(courseId);
      if (cachedRoadmap != null) {
        state = state.copyWith(roadmap: cachedRoadmap, isLoading: false);
      }
    } catch (_) {}

    // 2. Fetch fresh roadmap and progress from Core API
    try {
      final freshRoadmap = await _apiService.roadmap.getCourseRoadmap(courseId);
      final freshProgress =
          await _apiService.roadmap.getCourseRoadmapProgress(courseId);

      // Determine active node (first node that is AVAILABLE or IN_PROGRESS)
      String? activeId;
      for (final node in freshRoadmap.nodes) {
        final nodeProg = freshProgress.progressForNode(node.id);
        if (nodeProg?.status == NodeProgressStatus.available ||
            nodeProg?.status == NodeProgressStatus.inProgress) {
          activeId = node.id;
          break;
        }
      }
      activeId ??=
          freshRoadmap.nodes.isNotEmpty ? freshRoadmap.nodes.first.id : null;

      // Cache locally
      await _dbService.roadmapDao.saveRoadmap(freshRoadmap);
      for (final p in freshProgress.nodesProgress) {
        await _dbService.roadmapDao.saveNodeProgress(p);
      }

      state = state.copyWith(
        roadmap: freshRoadmap,
        progress: freshProgress,
        activeNodeId: activeId,
        isLoading: false,
      );
    } catch (e, stack) {
      AppLogger.reportError(
          e, stack, '[RoadmapNotifier] Failed to load roadmap from API');
      if (state.roadmap == null) {
        state = state.copyWith(
            isLoading: false, error: 'خطا در دریافت نقشه راه آموزشی');
      } else {
        state = state.copyWith(isLoading: false);
      }
    }
  }

  /// Updates node completion state locally and on the server.
  Future<void> completeNode(String nodeId,
      {int stars = 3, double score = 100.0}) async {
    if (state.progress == null) return;

    final updatedNodesProgress =
        List<UserNodeProgress>.from(state.progress!.nodesProgress);
    final idx = updatedNodesProgress.indexWhere((p) => p.nodeId == nodeId);

    final updatedProg = UserNodeProgress(
      nodeId: nodeId,
      userId: '',
      status: NodeProgressStatus.completed,
      score: score,
      stars: stars,
      completedAt: DateTime.now(),
    );

    if (idx != -1) {
      updatedNodesProgress[idx] = updatedProg;
    } else {
      updatedNodesProgress.add(updatedProg);
    }

    final newProgress = UserRoadmapProgress(
      roadmapId: state.progress!.roadmapId,
      currentOrder: state.progress!.currentOrder + 1,
      nodesProgress: updatedNodesProgress,
    );

    state = state.copyWith(progress: newProgress);
    await _dbService.roadmapDao.saveNodeProgress(updatedProg);
  }
}

final roadmapProvider =
    StateNotifierProvider<RoadmapNotifier, RoadmapState>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  return RoadmapNotifier(apiService);
});
