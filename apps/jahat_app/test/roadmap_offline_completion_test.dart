import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

void main() {
  sqfliteFfiInit();

  late RoadmapDao roadmapDao;
  late Database db;

  setUp(() async {
    db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
    roadmapDao = RoadmapDao(db);
    await RoadmapDao.createTables(db);
  });

  tearDown(() async {
    await db.close();
  });

  group('RoadmapOfflineCompletionTests (T051)', () {
    const userId = 'user-1';
    const nodeId = 'n1';

    test(
      'persists is_synced = false offline and syncs once connectivity returns',
      () async {
        final progress = UserNodeProgress(
          userId: userId,
          nodeId: nodeId,
          status: NodeProgressStatus.completed,
          score: 100,
          stars: 3,
          attempts: 1,
          completedAt: DateTime.utc(2026, 1, 1),
        );

        await roadmapDao.saveNodeProgress(progress, isSynced: false);

        final unsyncedList = await roadmapDao.getUnsyncedNodeProgressList(
          userId,
        );
        expect(unsyncedList.length, 1);
        expect(unsyncedList.first.nodeId, nodeId);
        expect(unsyncedList.first.userId, userId);

        final rowBeforeSync = await roadmapDao.getNodeProgress(userId, nodeId);
        expect(rowBeforeSync, isNotNull);
        expect(rowBeforeSync!.status, NodeProgressStatus.completed);

        await roadmapDao.markNodeProgressSynced([progress]);

        final unsyncedAfterSync = await roadmapDao.getUnsyncedNodeProgressList(
          userId,
        );
        expect(unsyncedAfterSync, isEmpty);

        final rowAfterSync = await roadmapDao.getNodeProgress(userId, nodeId);
        expect(rowAfterSync, isNotNull);
        expect(rowAfterSync!.status, NodeProgressStatus.completed);
      },
    );

    test('multiple unsynced items only clear the synced ones', () async {
      final progress1 = UserNodeProgress(
        userId: userId,
        nodeId: 'n1',
        status: NodeProgressStatus.completed,
        completedAt: DateTime.utc(2026, 1, 1),
      );
      final progress2 = UserNodeProgress(
        userId: userId,
        nodeId: 'n2',
        status: NodeProgressStatus.completed,
        completedAt: DateTime.utc(2026, 1, 1),
      );

      await roadmapDao.saveNodeProgress(progress1, isSynced: false);
      await roadmapDao.saveNodeProgress(progress2, isSynced: false);

      final unsynced = await roadmapDao.getUnsyncedNodeProgressList(userId);
      expect(unsynced.length, 2);

      await roadmapDao.markNodeProgressSynced([progress1]);

      final remaining = await roadmapDao.getUnsyncedNodeProgressList(userId);
      expect(remaining.length, 1);
      expect(remaining.first.nodeId, 'n2');
    });
  });
}
