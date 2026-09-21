import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/sync/offline_sync_service.dart';

@immutable
class SyncState {
  final bool isSyncing;
  final DateTime? lastSyncTime;
  final int pendingCount;
  final SyncReport? lastReport;
  final String? error;

  const SyncState({
    this.isSyncing = false,
    this.lastSyncTime,
    this.pendingCount = 0,
    this.lastReport,
    this.error,
  });

  SyncState copyWith({
    bool? isSyncing,
    DateTime? lastSyncTime,
    int? pendingCount,
    SyncReport? lastReport,
    String? error,
  }) {
    return SyncState(
      isSyncing: isSyncing ?? this.isSyncing,
      lastSyncTime: lastSyncTime ?? this.lastSyncTime,
      pendingCount: pendingCount ?? this.pendingCount,
      lastReport: lastReport ?? this.lastReport,
      error: error,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SyncState &&
          runtimeType == other.runtimeType &&
          isSyncing == other.isSyncing &&
          lastSyncTime == other.lastSyncTime &&
          pendingCount == other.pendingCount &&
          lastReport == other.lastReport &&
          error == other.error;

  @override
  int get hashCode => Object.hash(
        isSyncing,
        lastSyncTime,
        pendingCount,
        lastReport,
        error,
      );

  @override
  String toString() =>
      'SyncState(isSyncing: $isSyncing, lastSyncTime: $lastSyncTime, pendingCount: $pendingCount, lastReport: $lastReport, error: $error)';
}

class SyncNotifier extends StateNotifier<SyncState> {
  final OfflineSyncService _syncService;

  SyncNotifier(this._syncService) : super(const SyncState()) {
    refreshPendingCount();
  }

  /// Updates current count of unsynced items across all local offline databases.
  Future<void> refreshPendingCount() async {
    try {
      final count = await _syncService.getPendingCount();
      state = state.copyWith(pendingCount: count);
    } catch (_) {}
  }

  /// Manually or automatically initiates a full offline sync orchestration.
  Future<SyncReport?> triggerSync() async {
    if (state.isSyncing) return state.lastReport;

    state = state.copyWith(isSyncing: true, error: null);
    try {
      final report = await _syncService.syncAll();
      final remainingPending = await _syncService.getPendingCount();

      state = state.copyWith(
        isSyncing: false,
        lastSyncTime: report.timestamp,
        lastReport: report,
        pendingCount: remainingPending,
      );
      return report;
    } catch (e) {
      state = state.copyWith(
        isSyncing: false,
        error: e.toString(),
      );
      return null;
    }
  }

  /// Alias for backward compatibility with existing callers.
  Future<SyncReport?> syncNow() => triggerSync();
}

final offlineSyncServiceProvider = Provider<OfflineSyncService>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  final syncApi = ref.watch(syncApiProvider);
  final dbService = DatabaseService();
  return OfflineSyncService(
    apiService: apiService,
    dbService: dbService,
    syncApi: syncApi,
  );
});

final syncProvider = StateNotifierProvider<SyncNotifier, SyncState>((ref) {
  final syncService = ref.watch(offlineSyncServiceProvider);
  return SyncNotifier(syncService);
});
