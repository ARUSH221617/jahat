import 'dart:async';

import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/services/sync/offline_sync_service.dart';

/// Periodic and event-driven background sync worker (§7).
class SyncWorker {
  final OfflineSyncService _offlineSyncService;
  Timer? _timer;
  bool _isSyncing = false;

  SyncWorker({required ApiService apiService, DatabaseService? dbService})
    : _offlineSyncService = OfflineSyncService(
        apiService: apiService,
        dbService: dbService,
        syncApi: apiService.sync,
      );

  /// Starts background periodic sync interval.
  void startPeriodicSync({Duration interval = const Duration(minutes: 5)}) {
    _timer?.cancel();
    _timer = Timer.periodic(interval, (_) => triggerSync());
    AppLogger.log.i(
      '[SyncWorker] Background sync scheduled every ${interval.inMinutes} minutes',
    );
  }

  /// Manually triggers immediate sync batch.
  Future<SyncReport> triggerSync() async {
    if (_isSyncing) {
      return SyncReport();
    }
    _isSyncing = true;
    try {
      final report = await _offlineSyncService.syncAll();
      AppLogger.log.i('[SyncWorker] Sync executed successfully: $report');
      return report;
    } catch (e) {
      AppLogger.log.e('[SyncWorker] Error during sync: $e');
      return SyncReport(failedCount: 1);
    } finally {
      _isSyncing = false;
    }
  }

  /// Cancels background periodic sync worker.
  void dispose() {
    _timer?.cancel();
  }
}
