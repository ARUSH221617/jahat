import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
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
  final RoadmapApi? _roadmapApi;

  RoadmapNotifier(
    this._apiService, [
    DatabaseService? dbService,
    this._roadmapApi,
  ]) : _dbService = dbService ?? DatabaseService(),
       super(const RoadmapState());

  Future<RoadmapDao?> _getDao() async {
    try {
      await _dbService.database;
      return _dbService.roadmapDao;
    } catch (e) {
      AppLogger.log.w('[RoadmapNotifier] Failed to initialize database: $e');
      return null;
    }
  }

  /// Loads roadmap and student progress for a course with offline SQLite caching.
  Future<void> loadRoadmap(String courseId, {bool forceRefresh = false}) async {
    state = state.copyWith(isLoading: true, error: null);

    // 1. Try loading from local DB first for instant offline display
    if (!forceRefresh) {
      try {
        final dao = await _getDao();
        final cachedRoadmap = await dao?.getRoadmap(courseId);
        if (cachedRoadmap != null) {
          final cachedProgress = await dao?.getRoadmapProgress(
            cachedRoadmap.id,
          );
          final activeId = _computeActiveNodeId(cachedRoadmap, cachedProgress);
          state = state.copyWith(
            roadmap: cachedRoadmap,
            progress: cachedProgress,
            activeNodeId: activeId,
            isLoading: false,
          );
        }
      } catch (e) {
        AppLogger.log.w(
          '[RoadmapNotifier] Failed to load from local cache: $e',
        );
      }
    }

    // 2. Fetch fresh roadmap and progress from Core API / RoadmapApi
    try {
      final freshRoadmap = _roadmapApi != null
          ? await _roadmapApi.getCourseRoadmap(
              courseId,
              useCache: !forceRefresh,
            )
          : await _apiService.roadmap.getCourseRoadmap(
              courseId,
              useCache: !forceRefresh,
            );
      final freshProgress = _roadmapApi != null
          ? await _roadmapApi.getCourseRoadmapProgress(courseId)
          : await _apiService.roadmap.getCourseRoadmapProgress(courseId);

      final activeId = _computeActiveNodeId(freshRoadmap, freshProgress);

      // Cache fresh data locally
      final dao = await _getDao();
      if (dao != null) {
        await dao.saveRoadmap(freshRoadmap);
        await dao.saveRoadmapProgress(freshProgress);
        await dao.saveAllNodeProgress(freshProgress.nodesProgress);
      }

      state = state.copyWith(
        roadmap: freshRoadmap,
        progress: freshProgress,
        activeNodeId: activeId,
        isLoading: false,
      );
    } catch (e, stack) {
      AppLogger.reportError(
        e,
        stack,
        '[RoadmapNotifier] Failed to load roadmap from API',
      );
      // Fall back to local DAO
      try {
        final dao = await _getDao();
        final cachedRoadmap = await dao?.getRoadmap(courseId);
        if (cachedRoadmap != null) {
          final cachedProgress = await dao?.getRoadmapProgress(
            cachedRoadmap.id,
          );
          final activeId = _computeActiveNodeId(cachedRoadmap, cachedProgress);
          state = state.copyWith(
            roadmap: cachedRoadmap,
            progress: cachedProgress,
            activeNodeId: activeId,
            isLoading: false,
          );
          return;
        }
      } catch (_) {}

      if (state.roadmap == null) {
        state = state.copyWith(
          isLoading: false,
          error: 'خطا در دریافت نقشه راه آموزشی',
        );
      } else {
        state = state.copyWith(isLoading: false);
      }
    }
  }

  /// Forces a fresh reload bypassing local cache.
  Future<void> refreshRoadmap(String courseId) async {
    await loadRoadmap(courseId, forceRefresh: true);
  }

  /// Sets the currently focused active node ID.
  void setActiveNode(String nodeId) {
    state = state.copyWith(activeNodeId: nodeId);
  }

  String? _computeActiveNodeId(
    RoadmapDetail roadmap,
    UserRoadmapProgress? progress,
  ) {
    if (roadmap.nodes.isEmpty) return null;

    // First node that is inProgress
    for (final node in roadmap.nodes) {
      final nodeProg = progress?.progressForNode(node.id);
      if (nodeProg?.status == NodeProgressStatus.inProgress) {
        return node.id;
      }
    }

    // First node that is available
    for (final node in roadmap.nodes) {
      final nodeProg = progress?.progressForNode(node.id);
      if (nodeProg?.status == NodeProgressStatus.available) {
        return node.id;
      }
    }

    // First non-completed node
    for (final node in roadmap.nodes) {
      final nodeProg = progress?.progressForNode(node.id);
      if (nodeProg?.status != NodeProgressStatus.completed) {
        return node.id;
      }
    }

    return roadmap.nodes.first.id;
  }

  /// Updates node completion state locally and on the server.
  Future<void> completeNode(
    String nodeId, {
    int stars = 3,
    double score = 100.0,
  }) async {
    final roadmap = state.roadmap;
    if (roadmap == null) return;

    final existingProgress =
        state.progress ??
        UserRoadmapProgress(
          roadmapId: roadmap.id,
          status: 'IN_PROGRESS',
          currentOrder: 1,
          nodesProgress: const [],
        );

    final updatedNodesProgress = List<UserNodeProgress>.from(
      existingProgress.nodesProgress,
    );
    final idx = updatedNodesProgress.indexWhere((p) => p.nodeId == nodeId);

    final updatedProg = UserNodeProgress(
      nodeId: nodeId,
      userId: existingProgress.nodesProgress.isNotEmpty
          ? existingProgress.nodesProgress.first.userId
          : '',
      status: NodeProgressStatus.completed,
      score: score,
      stars: stars,
      completedAt: DateTime.now(),
      attempts: (idx != -1 ? updatedNodesProgress[idx].attempts : 0) + 1,
    );

    if (idx != -1) {
      updatedNodesProgress[idx] = updatedProg;
    } else {
      updatedNodesProgress.add(updatedProg);
    }

    // Unlock the next node in sequential order
    final currentNodeIndex = roadmap.nodes.indexWhere((n) => n.id == nodeId);
    String? nextActiveId;

    final dao = await _getDao();
    if (currentNodeIndex != -1 && currentNodeIndex + 1 < roadmap.nodes.length) {
      final nextNode = roadmap.nodes[currentNodeIndex + 1];
      final nextIdx = updatedNodesProgress.indexWhere(
        (p) => p.nodeId == nextNode.id,
      );

      final nextProg = nextIdx != -1
          ? updatedNodesProgress[nextIdx]
          : UserNodeProgress(
              nodeId: nextNode.id,
              userId: updatedProg.userId,
              status: NodeProgressStatus.locked,
            );

      if (nextProg.status == NodeProgressStatus.locked) {
        final unlockedProg = nextProg.copyWith(
          status: NodeProgressStatus.available,
        );
        if (nextIdx != -1) {
          updatedNodesProgress[nextIdx] = unlockedProg;
        } else {
          updatedNodesProgress.add(unlockedProg);
        }
        await dao?.saveNodeProgress(unlockedProg);
      }
      nextActiveId = nextNode.id;
    } else {
      nextActiveId = nodeId;
    }

    final allCompleted =
        updatedNodesProgress
            .where((p) => p.status == NodeProgressStatus.completed)
            .length ==
        roadmap.nodes.length;

    final newProgress = UserRoadmapProgress(
      roadmapId: roadmap.id,
      status: allCompleted ? 'COMPLETED' : 'IN_PROGRESS',
      currentOrder: currentNodeIndex != -1
          ? currentNodeIndex + 2
          : existingProgress.currentOrder,
      nodesProgress: updatedNodesProgress,
    );

    state = state.copyWith(progress: newProgress, activeNodeId: nextActiveId);

    await dao?.saveNodeProgress(updatedProg);
    await dao?.saveRoadmapProgress(newProgress);
  }
}

final roadmapProvider = StateNotifierProvider<RoadmapNotifier, RoadmapState>((
  ref,
) {
  final apiService = ref.watch(apiServiceProvider);
  final roadmapApi = ref.watch(roadmapApiProvider);
  final dbService = DatabaseService();
  return RoadmapNotifier(apiService, dbService, roadmapApi);
});
