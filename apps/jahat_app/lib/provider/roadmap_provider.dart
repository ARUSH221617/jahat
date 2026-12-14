import 'dart:async' show unawaited;

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/models/roadmap/roadmap_unlock.dart';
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
  final RoadmapRewards? lastRewards;
  final int unsyncedCount;

  const RoadmapState({
    this.roadmap,
    this.progress,
    this.isLoading = false,
    this.error,
    this.activeNodeId,
    this.lastRewards,
    this.unsyncedCount = 0,
  });

  RoadmapState copyWith({
    RoadmapDetail? roadmap,
    UserRoadmapProgress? progress,
    bool? isLoading,
    String? error,
    String? activeNodeId,
    RoadmapRewards? lastRewards,
    int? unsyncedCount,
  }) {
    return RoadmapState(
      roadmap: roadmap ?? this.roadmap,
      progress: progress ?? this.progress,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
      activeNodeId: activeNodeId ?? this.activeNodeId,
      lastRewards: lastRewards ?? this.lastRewards,
      unsyncedCount: unsyncedCount ?? this.unsyncedCount,
    );
  }
}

class RoadmapNotifier extends AppNotifier<RoadmapState> {
  ApiService? _apiService;
  DatabaseService? _dbService;
  RoadmapApi? _roadmapApi;
  CancelToken? _activeLoadCancelToken;
  int _loadRequestId = 0;

  RoadmapNotifier([
    this._apiService,
    DatabaseService? dbService,
    this._roadmapApi,
  ]) : _dbService = dbService ?? DatabaseService();

  @override
  RoadmapState build() {
    try {
      _apiService ??= ref.watch(apiServiceProvider);
      _roadmapApi ??= ref.watch(roadmapApiProvider);
      ref.onDispose(() {
        _activeLoadCancelToken?.cancel('Notifier disposed');
        _activeLoadCancelToken = null;
      });
    } catch (_) {}
    _dbService ??= DatabaseService();
    return const RoadmapState();
  }

  ApiService get apiService =>
      _apiService ??
      (refOrNull != null
          ? ref.read(apiServiceProvider)
          : ApiService.forTesting());

  RoadmapApi? get roadmapApi =>
      _roadmapApi ?? (refOrNull != null ? ref.read(roadmapApiProvider) : null);

  DatabaseService get dbService => _dbService ?? DatabaseService();

  Future<RoadmapDao?> _getDao() async {
    try {
      await dbService.database;
      return dbService.roadmapDao;
    } catch (e) {
      AppLogger.log.w('[RoadmapNotifier] Failed to initialize database: $e');
      return null;
    }
  }

  /// Loads roadmap and student progress for a course with offline SQLite caching.
  Future<void> loadRoadmap(String courseId, {bool forceRefresh = false}) async {
    final requestId = ++_loadRequestId;
    if (_activeLoadCancelToken != null &&
        !_activeLoadCancelToken!.isCancelled) {
      _activeLoadCancelToken!.cancel('Superseded by new roadmap load');
    }
    final cancelToken = CancelToken();
    _activeLoadCancelToken = cancelToken;

    state = state.copyWith(isLoading: true, error: null);

    // 1. Try loading from local DB first for instant offline display
    if (!forceRefresh) {
      try {
        final dao = await _getDao();
        final cachedRoadmap = await dao?.getRoadmap(courseId);
        if (requestId != _loadRequestId || cancelToken.isCancelled) return;
        if (cachedRoadmap != null) {
          final cachedProgress = await dao?.getRoadmapProgress(
            cachedRoadmap.id,
          );
          if (requestId != _loadRequestId || cancelToken.isCancelled) return;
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

    if (requestId != _loadRequestId || cancelToken.isCancelled) return;

    // 2. Fetch fresh roadmap and progress from Core API / RoadmapApi
    try {
      final rApi = roadmapApi;
      final freshRoadmap = rApi != null
          ? await rApi.getCourseRoadmap(
              courseId,
              useCache: !forceRefresh,
              cancelToken: cancelToken,
            )
          : await apiService.roadmap.getCourseRoadmap(
              courseId,
              useCache: !forceRefresh,
              cancelToken: cancelToken,
            );
      if (requestId != _loadRequestId || cancelToken.isCancelled) return;

      final freshProgress = rApi != null
          ? await rApi.getCourseRoadmapProgress(
              courseId,
              cancelToken: cancelToken,
            )
          : await apiService.roadmap.getCourseRoadmapProgress(
              courseId,
              cancelToken: cancelToken,
            );
      if (requestId != _loadRequestId || cancelToken.isCancelled) return;

      final activeId = _computeActiveNodeId(freshRoadmap, freshProgress);

      // Cache fresh data locally
      final dao = await _getDao();
      if (requestId != _loadRequestId || cancelToken.isCancelled) return;
      if (dao != null) {
        await dao.saveRoadmap(freshRoadmap);
        await dao.saveRoadmapProgress(freshProgress);
        await dao.saveAllNodeProgress(freshProgress.nodesProgress);
      }
      if (requestId != _loadRequestId || cancelToken.isCancelled) return;

      state = state.copyWith(
        roadmap: freshRoadmap,
        progress: freshProgress,
        activeNodeId: activeId,
        isLoading: false,
      );
    } on DioException catch (e, stack) {
      if (e.type == DioExceptionType.cancel ||
          requestId != _loadRequestId ||
          cancelToken.isCancelled) {
        return;
      }
      await _handleLoadFailure(courseId, requestId, cancelToken, e, stack);
    } catch (e, stack) {
      if (requestId != _loadRequestId || cancelToken.isCancelled) {
        return;
      }
      await _handleLoadFailure(courseId, requestId, cancelToken, e, stack);
    }
  }

  Future<void> _handleLoadFailure(
    String courseId,
    int requestId,
    CancelToken cancelToken,
    Object e,
    StackTrace stack,
  ) async {
    unawaited(
      AppLogger.reportError(
        e,
        stack,
        '[RoadmapNotifier] Failed to load roadmap from API',
      ),
    );
    // Fall back to local DAO
    try {
      final dao = await _getDao();
      final cachedRoadmap = await dao?.getRoadmap(courseId);
      if (requestId != _loadRequestId || cancelToken.isCancelled) return;
      if (cachedRoadmap != null) {
        final cachedProgress = await dao?.getRoadmapProgress(cachedRoadmap.id);
        if (requestId != _loadRequestId || cancelToken.isCancelled) return;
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

    if (requestId != _loadRequestId || cancelToken.isCancelled) return;
    if (state.roadmap == null) {
      state = state.copyWith(
        isLoading: false,
        error: 'خطا در دریافت نقشه راه آموزشی',
      );
    } else {
      state = state.copyWith(isLoading: false);
    }
  }

  /// Forces a fresh reload bypassing local cache.
  Future<void> refreshRoadmap(String courseId) async {
    await loadRoadmap(courseId, forceRefresh: true);
  }

  /// Conditional delta refresh on return from a lesson/exam: fetches only
  /// the learner's progress without re-downloading the entire roadmap graph (`T049`).
  Future<void> refreshProgress(String courseId) async {
    final roadmap = state.roadmap;
    if (roadmap == null || roadmap.courseId != courseId) {
      await loadRoadmap(courseId);
      return;
    }
    final requestId = _loadRequestId;
    final cancelToken = CancelToken();
    try {
      final rApi = roadmapApi ?? apiService.roadmap;
      final remoteProgress = await rApi.getCourseRoadmapProgress(
        courseId,
        cancelToken: cancelToken,
      );
      if (requestId != _loadRequestId) return;
      final activeId = _computeActiveNodeId(roadmap, remoteProgress);
      final dao = await _getDao();
      if (requestId != _loadRequestId) return;
      await dao?.saveRoadmapProgress(remoteProgress);
      await dao?.saveAllNodeProgress(remoteProgress.nodesProgress);
      final userId = remoteProgress.nodesProgress.isNotEmpty
          ? remoteProgress.nodesProgress.first.userId
          : '';
      final unsynced = userId.isNotEmpty
          ? (await dao?.getUnsyncedNodeProgressList(userId))?.length ?? 0
          : 0;
      if (requestId != _loadRequestId) return;
      state = state.copyWith(
        progress: remoteProgress,
        activeNodeId: activeId,
        unsyncedCount: unsynced,
      );
    } on DioException catch (e) {
      if (e.type == DioExceptionType.cancel) return;
      AppLogger.log.w('[RoadmapNotifier] Failed to delta-refresh progress: $e');
    } catch (e) {
      AppLogger.log.w('[RoadmapNotifier] Failed to delta-refresh progress: $e');
    }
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

    final isRoadmapCompleted =
        progress?.isCompleted == true ||
        (roadmap.nodes.isNotEmpty &&
            roadmap.nodes.every(
              (n) =>
                  progress?.progressForNode(n.id)?.status ==
                  NodeProgressStatus.completed,
            ));

    // When the user has completed the entire roadmap, no node should be targeted
    if (isRoadmapCompleted) {
      return null;
    }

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

    return null;
  }

  /// Updates node completion state locally and on the server, returning any
  /// server-granted XP/gems rewards.
  Future<RoadmapRewards?> completeNode(
    String nodeId, {
    int stars = 3,
    double score = 100.0,
  }) async {
    final roadmap = state.roadmap;
    if (roadmap == null) return null;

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

    // Open every node whose own rule is now satisfied by the learner's
    // progress (A5). The same rule the server applies on sync; a MIN_SCORE
    // node stays closed below its threshold and a MANUAL_BY_ADMIN node is
    // only ever opened by an admin.
    final currentNodeIndex = roadmap.nodes.indexWhere((n) => n.id == nodeId);

    final dao = await _getDao();
    final sortedNodes = List<RoadmapNode>.from(roadmap.nodes)
      ..sort((a, b) => a.order.compareTo(b.order));
    UserNodeProgress? progressOf(String id) {
      for (final p in updatedNodesProgress) {
        if (p.nodeId == id) return p;
      }
      return null;
    }

    for (final candidate in sortedNodes) {
      if (candidate.id == nodeId) continue;
      final candidateIdx = updatedNodesProgress.indexWhere(
        (p) => p.nodeId == candidate.id,
      );
      final candidateProg = candidateIdx != -1
          ? updatedNodesProgress[candidateIdx]
          : UserNodeProgress(
              nodeId: candidate.id,
              userId: updatedProg.userId,
              status: NodeProgressStatus.locked,
            );
      if (candidateProg.status != NodeProgressStatus.locked) continue;

      final prerequisite = resolvePrerequisite(candidate, sortedNodes);
      final satisfied = isUnlockRuleSatisfied(
        candidate,
        prerequisite == null ? null : progressOf(prerequisite.id),
      );
      if (!satisfied) continue;

      final unlockedProg = candidateProg.copyWith(
        status: NodeProgressStatus.available,
      );
      if (candidateIdx != -1) {
        updatedNodesProgress[candidateIdx] = unlockedProg;
      } else {
        updatedNodesProgress.add(unlockedProg);
      }
      await dao?.saveNodeProgress(unlockedProg);
    }

    // The active node is the first open one after the node just completed;
    // when nothing follows, the completed node stays active.
    String? nextActiveId;
    if (currentNodeIndex != -1) {
      for (final candidate in sortedNodes) {
        if (candidate.order <= roadmap.nodes[currentNodeIndex].order) continue;
        final prog = progressOf(candidate.id);
        if (prog != null && prog.status != NodeProgressStatus.locked) {
          nextActiveId = candidate.id;
          break;
        }
      }
    }
    nextActiveId ??= nodeId;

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

    // Persist completion on the backend
    try {
      final rApi = roadmapApi ?? apiService.roadmap;
      final result = await rApi.completeRoadmapNodeWithRewards(
        roadmap.courseId,
        nodeId,
        score: score,
        stars: stars,
      );
      final remoteProgress = result.progress;
      final remoteActiveId = _computeActiveNodeId(roadmap, remoteProgress);
      state = state.copyWith(
        progress: remoteProgress,
        activeNodeId: remoteActiveId,
        lastRewards: result.rewards,
        unsyncedCount: 0,
      );
      await dao?.saveRoadmapProgress(remoteProgress);
      await dao?.saveAllNodeProgress(remoteProgress.nodesProgress);
      await dao?.markNodeProgressSynced([updatedProg]);
      return result.rewards;
    } catch (e) {
      AppLogger.log.w('[RoadmapNotifier] Failed to sync node completion: $e');
      state = state.copyWith(unsyncedCount: state.unsyncedCount + 1);
      return null;
    }
  }

  /// Records that an exam or lesson attempt started for [nodeId] by
  /// incrementing `attempts` and marking the node `IN_PROGRESS` (unless
  /// already completed).
  Future<void> startAttempt(String nodeId) async {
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
    final existingNode = idx != -1 ? updatedNodesProgress[idx] : null;

    if (existingNode?.status == NodeProgressStatus.completed) return;

    final userId =
        existingNode?.userId ??
        (existingProgress.nodesProgress.isNotEmpty
            ? existingProgress.nodesProgress.first.userId
            : '');

    final updatedProg = UserNodeProgress(
      nodeId: nodeId,
      userId: userId,
      status: NodeProgressStatus.inProgress,
      score: existingNode?.score,
      stars: existingNode?.stars ?? 0,
      attempts: (existingNode?.attempts ?? 0) + 1,
      completedAt: existingNode?.completedAt,
    );

    if (idx != -1) {
      updatedNodesProgress[idx] = updatedProg;
    } else {
      updatedNodesProgress.add(updatedProg);
    }

    final newProgress = UserRoadmapProgress(
      roadmapId: existingProgress.roadmapId,
      status: existingProgress.status,
      currentOrder: existingProgress.currentOrder,
      nodesProgress: updatedNodesProgress,
    );

    state = state.copyWith(progress: newProgress);

    final dao = await _getDao();
    await dao?.saveNodeProgress(updatedProg);
    await dao?.saveRoadmapProgress(newProgress);
  }

  /// Marks [nodeId] as `FAILED` locally when an attempt ends below the pass
  /// threshold, preserving the recorded `attempts` count for retry.
  Future<void> failAttempt(String nodeId, {double? score}) async {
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
    final existingNode = idx != -1 ? updatedNodesProgress[idx] : null;

    if (existingNode?.status == NodeProgressStatus.completed) return;

    final userId =
        existingNode?.userId ??
        (existingProgress.nodesProgress.isNotEmpty
            ? existingProgress.nodesProgress.first.userId
            : '');

    final updatedProg = UserNodeProgress(
      nodeId: nodeId,
      userId: userId,
      status: NodeProgressStatus.failed,
      score: score ?? existingNode?.score,
      stars: existingNode?.stars ?? 0,
      attempts: existingNode?.attempts ?? 1,
      completedAt: existingNode?.completedAt,
    );

    if (idx != -1) {
      updatedNodesProgress[idx] = updatedProg;
    } else {
      updatedNodesProgress.add(updatedProg);
    }

    final newProgress = UserRoadmapProgress(
      roadmapId: existingProgress.roadmapId,
      status: existingProgress.status,
      currentOrder: existingProgress.currentOrder,
      nodesProgress: updatedNodesProgress,
    );

    state = state.copyWith(progress: newProgress, activeNodeId: nodeId);

    final dao = await _getDao();
    await dao?.saveNodeProgress(updatedProg);
    await dao?.saveRoadmapProgress(newProgress);
  }
}

/// Global active course ID provider synchronized across Roadmap and Skill Tree.
class ActiveCourseIdNotifier extends Notifier<String?> {
  @override
  String? build() => null;

  void setCourseId(String courseId) {
    state = courseId;
  }
}

final activeCourseIdProvider =
    NotifierProvider<ActiveCourseIdNotifier, String?>(
      ActiveCourseIdNotifier.new,
    );

final roadmapProvider = NotifierProvider<RoadmapNotifier, RoadmapState>(
  RoadmapNotifier.new,
);
