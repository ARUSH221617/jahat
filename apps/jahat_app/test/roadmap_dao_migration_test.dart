import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/services/database/migrations.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

/// D1 / T031: `node_progress` becomes keyed by (user_id, node_id).
///
/// Built on a real in-memory SQLite database, starting from the exact table
/// shape a v15 install has, so the migration is exercised as shipped.
void main() {
  sqfliteFfiInit();

  /// The v15 shape: one row per node, whichever learner wrote it last.
  const legacyShape = '''
    CREATE TABLE node_progress (
      node_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      status TEXT NOT NULL,
      score REAL,
      stars INTEGER DEFAULT 0,
      attempts INTEGER DEFAULT 0,
      completed_at TEXT,
      is_synced INTEGER DEFAULT 0
    )
  ''';

  Future<Database> openLegacyDatabase() async {
    final db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
    await db.execute(legacyShape);
    return db;
  }

  Future<void> insertRow(
    Database db, {
    required String nodeId,
    required String userId,
    String status = 'COMPLETED',
    double score = 90,
    int isSynced = 0,
  }) {
    return db.insert('node_progress', {
      'node_id': nodeId,
      'user_id': userId,
      'status': status,
      'score': score,
      'stars': 3,
      'attempts': 1,
      'completed_at': DateTime.utc(2026, 1, 1).toIso8601String(),
      'is_synced': isSynced,
    });
  }

  group('node_progress primary key migration', () {
    late Database db;

    setUp(() async {
      db = await openLegacyDatabase();
    });

    tearDown(() async {
      await db.close();
    });

    test(
      'the key becomes (user_id, node_id) and existing rows survive',
      () async {
        await insertRow(db, nodeId: 'node-a', userId: 'user-1', score: 86);
        await insertRow(
          db,
          nodeId: 'node-b',
          userId: 'user-1',
          status: 'AVAILABLE',
        );

        expect(await RoadmapDao.progressPrimaryKey(db), ['node_id']);

        await RoadmapDao.createTables(db);

        expect(await RoadmapDao.progressPrimaryKey(db), ['user_id', 'node_id']);
        final rows = await db.query(
          'node_progress',
          where: 'user_id = ?',
          whereArgs: ['user-1'],
        );
        expect(rows.length, 2, reason: 'no progress row may be lost');
        final nodeA = rows.firstWhere((r) => r['node_id'] == 'node-a');
        expect(nodeA['score'], 86);
        expect(nodeA['status'], 'COMPLETED');
        expect(nodeA['stars'], 3);
        expect(nodeA['attempts'], 1);
        expect(nodeA['completed_at'], isNotNull);
      },
    );

    test('two learners keep separate rows for the same node', () async {
      await insertRow(db, nodeId: 'node-a', userId: 'user-1', score: 91);
      await RoadmapDao.createTables(db);

      final dao = RoadmapDao(db);
      await dao.saveNodeProgress(
        const UserNodeProgress(
          nodeId: 'node-a',
          userId: 'user-2',
          status: NodeProgressStatus.locked,
        ),
      );

      final rows = await db.query(
        'node_progress',
        where: 'node_id = ?',
        whereArgs: ['node-a'],
      );
      expect(rows.length, 2, reason: 'one row per learner');
      expect(
        (await dao.getNodeProgress('user-1', 'node-a'))?.score,
        91,
        reason: 'the first learner keeps their own row',
      );
      expect(
        (await dao.getNodeProgress('user-2', 'node-a'))?.status,
        NodeProgressStatus.locked,
      );
    });

    test(
      'markNodeProgressSynced only touches the synced learner rows',
      () async {
        await insertRow(db, nodeId: 'node-a', userId: 'user-1', isSynced: 0);
        await RoadmapDao.createTables(db);
        final dao = RoadmapDao(db);
        await dao.saveNodeProgress(
          const UserNodeProgress(
            nodeId: 'node-a',
            userId: 'user-2',
            status: NodeProgressStatus.completed,
          ),
          isSynced: false,
        );

        final pending = await dao.getUnsyncedNodeProgressList('user-1');
        expect(pending.length, 1);
        await dao.markNodeProgressSynced(pending);

        final rows = await db.query(
          'node_progress',
          where: 'node_id = ?',
          whereArgs: ['node-a'],
        );
        final byUser = {for (final r in rows) r['user_id']: r['is_synced']};
        expect(byUser['user-1'], 1, reason: 'the synced row is marked');
        expect(byUser['user-2'], 0, reason: 'the other learner is untouched');
      },
    );

    test(
      'is idempotent: running the migration again changes nothing',
      () async {
        await insertRow(db, nodeId: 'node-a', userId: 'user-1');
        await RoadmapDao.createTables(db);
        final afterFirst = await db.query('node_progress');

        await RoadmapDao.createTables(db);
        await RoadmapDao.rebuildProgressTableIfNeeded(db);

        expect(await db.query('node_progress'), afterFirst);
        expect(await RoadmapDao.progressPrimaryKey(db), ['user_id', 'node_id']);
      },
    );
  });

  group('legacy roadmap_node_progress table', () {
    late Database db;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await db.execute('''
        CREATE TABLE roadmap_node_progress (
          node_id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          status TEXT NOT NULL,
          score REAL,
          stars INTEGER DEFAULT 0,
          attempts INTEGER DEFAULT 0,
          completed_at TEXT,
          is_synced INTEGER DEFAULT 0
        )
      ''');
    });

    tearDown(() async {
      await db.close();
    });

    Future<bool> tableExists(String name) async {
      final rows = await db.rawQuery(
        'SELECT name FROM sqlite_master WHERE type = ? AND name = ?',
        ['table', name],
      );
      return rows.isNotEmpty;
    }

    test('its rows are folded into node_progress and it is dropped', () async {
      await db.insert('roadmap_node_progress', {
        'node_id': 'legacy-node',
        'user_id': 'user-9',
        'status': 'COMPLETED',
        'score': 70.0,
        'stars': 2,
        'attempts': 2,
        'is_synced': 1,
      });

      await Migrations.run(db, 15, 16);

      expect(await tableExists('roadmap_node_progress'), isFalse);
      expect(await RoadmapDao.progressPrimaryKey(db), ['user_id', 'node_id']);
      final carried = await db.query(
        'node_progress',
        where: 'user_id = ? AND node_id = ?',
        whereArgs: ['user-9', 'legacy-node'],
      );
      expect(carried.length, 1, reason: 'the legacy row is not lost');
      expect(carried.first['score'], 70.0);
      expect(carried.first['stars'], 2);
      expect(carried.first['is_synced'], 1);
    });

    test(
      'a node_progress row wins over the legacy copy of the same key',
      () async {
        await db.execute('''
        CREATE TABLE node_progress (
          node_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          status TEXT NOT NULL,
          score REAL,
          stars INTEGER DEFAULT 0,
          attempts INTEGER DEFAULT 0,
          completed_at TEXT,
          is_synced INTEGER DEFAULT 0,
          PRIMARY KEY (user_id, node_id)
        )
      ''');
        await insertRow(db, nodeId: 'shared', userId: 'user-9', score: 99);
        await db.insert('roadmap_node_progress', {
          'node_id': 'shared',
          'user_id': 'user-9',
          'status': 'LOCKED',
          'score': 10.0,
          'is_synced': 0,
        });

        await Migrations.run(db, 15, 16);

        final kept = await db.query(
          'node_progress',
          where: 'user_id = ? AND node_id = ?',
          whereArgs: ['user-9', 'shared'],
        );
        expect(kept.length, 1);
        expect(kept.first['score'], 99, reason: 'the newer row is kept');
      },
    );
  });
}
