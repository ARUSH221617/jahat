import 'dart:convert';

import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:sqflite/sqflite.dart';

class RoadmapDao {
  final Database _db;

  RoadmapDao(this._db);

  static const String roadmapTable = 'cached_roadmaps';
  static const String progressTable = 'node_progress';
  static const String legacyProgressTable = 'roadmap_node_progress';
  static const String roadmapProgressTable = 'cached_roadmap_progress';

  /// Column list shared by the table definition and the primary-key rebuild.
  static const String _progressColumns =
      'node_id, user_id, status, score, stars, attempts, completed_at, is_synced';

  /// The one definition of `node_progress`, keyed by (user_id, node_id).
  static String _createProgressTableSql({
    required bool ifNotExists,
    String name = progressTable,
  }) {
    final guard = ifNotExists ? 'IF NOT EXISTS ' : '';
    return '''
      CREATE TABLE $guard$name (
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
    ''';
  }

  static Future<void> createTables(DatabaseExecutor db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $roadmapTable (
        course_id TEXT PRIMARY KEY,
        roadmap_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute(_createProgressTableSql(ifNotExists: true));

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $roadmapProgressTable (
        roadmap_id TEXT PRIMARY KEY,
        progress_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    try {
      await db.execute(
        'CREATE INDEX IF NOT EXISTS idx_node_progress_user_synced ON $progressTable (user_id, is_synced)',
      );
    } catch (_) {}

    await rebuildProgressTableIfNeeded(db);
    await foldLegacyProgressTable(db);
  }

  /// The primary key columns of `node_progress` as SQLite declares them, in
  /// key order. Empty when the table does not exist.
  static Future<List<String>> progressPrimaryKey(DatabaseExecutor db) async {
    final rows = await db.rawQuery('PRAGMA table_info($progressTable)');
    final keyColumns =
        rows.where((row) => ((row['pk'] as num?)?.toInt() ?? 0) > 0).toList()
          ..sort(
            (a, b) =>
                (a['pk'] as num).toInt().compareTo((b['pk'] as num).toInt()),
          );
    return keyColumns.map((row) => row['name'] as String).toList();
  }

  /// Rebuilds `node_progress` when its primary key is not `(user_id, node_id)`.
  ///
  /// The table used to be keyed by `node_id` alone, so on a shared device one
  /// learner's row overwrote another's for the same node (D1). Rows are
  /// carried over unchanged. Safe to call on every open: it does nothing once
  /// the key is composite, and nothing when the table does not exist.
  ///
  /// The copy and the swap run in one transaction, so an interrupted run
  /// leaves the original table in place rather than half a rebuild.
  static Future<void> rebuildProgressTableIfNeeded(DatabaseExecutor db) async {
    final key = await progressPrimaryKey(db);
    if (key.isEmpty) return;
    final isComposite =
        key.length == 2 && key[0] == 'user_id' && key[1] == 'node_id';
    if (isComposite) return;

    await _atomically(db, _rebuildProgressTable);
  }

  static Future<void> _rebuildProgressTable(DatabaseExecutor db) async {
    const rebuildTable = '${progressTable}_rebuild';
    await db.execute('DROP TABLE IF EXISTS $rebuildTable');
    await db.execute(
      _createProgressTableSql(ifNotExists: false, name: rebuildTable),
    );
    // The old key was node_id alone, so (user_id, node_id) is unique as well.
    await db.execute('''
      INSERT OR IGNORE INTO $rebuildTable ($_progressColumns)
      SELECT $_progressColumns FROM $progressTable
    ''');
    await db.execute('DROP TABLE $progressTable');
    await db.execute('ALTER TABLE $rebuildTable RENAME TO $progressTable');
    // Dropping the old table dropped its indexes as well.
    await db.execute(
      'CREATE INDEX IF NOT EXISTS idx_node_progress_user_synced ON $progressTable (user_id, is_synced)',
    );
  }

  /// Folds the retired `roadmap_node_progress` table into `node_progress` and
  /// drops it (D1). A no-op once that table is gone.
  ///
  /// The legacy table is dropped only after its rows were copied: a failed
  /// copy throws and keeps the only copy of the learner's progress.
  ///
  /// The copy and the drop run in one transaction.
  static Future<void> foldLegacyProgressTable(DatabaseExecutor db) async {
    final existing = await db.rawQuery(
      'SELECT name FROM sqlite_master WHERE type = ? AND name = ?',
      ['table', legacyProgressTable],
    );
    if (existing.isEmpty) return;

    await _atomically(db, _foldLegacyProgressTable);
  }

  static Future<void> _foldLegacyProgressTable(DatabaseExecutor db) async {
    // A legacy-only database reaches this before node_progress exists.
    await db.execute(_createProgressTableSql(ifNotExists: true));
    await db.execute('''
      INSERT OR IGNORE INTO $progressTable ($_progressColumns)
      SELECT $_progressColumns FROM $legacyProgressTable
    ''');
    await db.execute('DROP TABLE $legacyProgressTable');
  }

  /// Runs [work] in one transaction when [db] can open one, or inline when
  /// the caller already did (a nested transaction is an error in sqflite).
  static Future<void> _atomically(
    DatabaseExecutor db,
    Future<void> Function(DatabaseExecutor) work,
  ) async {
    if (db is Database) {
      await db.transaction((txn) => work(txn));
    } else {
      await work(db);
    }
  }

  /// Saves a roadmap into local SQLite cache.
  Future<void> saveRoadmap(RoadmapDetail roadmap) async {
    await _db.insert(roadmapTable, {
      'course_id': roadmap.courseId,
      'roadmap_json': jsonEncode(roadmap.toJson()),
      'updated_at': DateTime.now().toIso8601String(),
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  /// Retrieves a roadmap from local SQLite cache.
  Future<RoadmapDetail?> getRoadmap(String courseId) async {
    final rows = await _db.query(
      roadmapTable,
      where: 'course_id = ?',
      whereArgs: [courseId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final jsonStr = rows.first['roadmap_json'] as String;
    return RoadmapDetail.fromJson(jsonDecode(jsonStr) as Map<String, dynamic>);
  }

  /// Deletes a roadmap from local SQLite cache.
  Future<void> deleteRoadmap(String courseId) async {
    await _db.delete(
      roadmapTable,
      where: 'course_id = ?',
      whereArgs: [courseId],
    );
  }

  /// Saves overall roadmap progress into local SQLite cache.
  Future<void> saveRoadmapProgress(UserRoadmapProgress progress) async {
    await _db.insert(roadmapProgressTable, {
      'roadmap_id': progress.roadmapId,
      'progress_json': jsonEncode(progress.toJson()),
      'updated_at': DateTime.now().toIso8601String(),
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  /// Retrieves overall roadmap progress from local SQLite cache.
  Future<UserRoadmapProgress?> getRoadmapProgress(String roadmapId) async {
    final rows = await _db.query(
      roadmapProgressTable,
      where: 'roadmap_id = ?',
      whereArgs: [roadmapId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final jsonStr = rows.first['progress_json'] as String;
    return UserRoadmapProgress.fromJson(
      jsonDecode(jsonStr) as Map<String, dynamic>,
    );
  }

  /// Deletes overall roadmap progress from local SQLite cache.
  Future<void> deleteRoadmapProgress(String roadmapId) async {
    await _db.delete(
      roadmapProgressTable,
      where: 'roadmap_id = ?',
      whereArgs: [roadmapId],
    );
  }

  /// Saves or updates node progress.
  ///
  /// The row belongs to one learner: `node_progress` is keyed by
  /// (user_id, node_id), so a second learner on the same device gets a
  /// separate row for the same node.
  Future<void> saveNodeProgress(
    UserNodeProgress progress, {
    bool isSynced = false,
  }) async {
    final values = {
      'node_id': progress.nodeId,
      'user_id': progress.userId,
      'status': progress.status.value,
      'score': progress.score,
      'stars': progress.stars,
      'attempts': progress.attempts,
      'completed_at': progress.completedAt?.toIso8601String(),
      'is_synced': isSynced ? 1 : 0,
    };
    try {
      await _db.insert(
        progressTable,
        values,
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    } catch (_) {
      await createTables(_db);
      await _db.insert(
        progressTable,
        values,
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
  }

  /// Batch saves multiple node progress items in a single transaction.
  Future<void> saveAllNodeProgress(
    List<UserNodeProgress> progressList, {
    bool isSynced = true,
  }) async {
    if (progressList.isEmpty) return;
    try {
      await _executeBatchSave(progressList, isSynced);
    } catch (_) {
      await createTables(_db);
      await _executeBatchSave(progressList, isSynced);
    }
  }

  Future<void> _executeBatchSave(
    List<UserNodeProgress> progressList,
    bool isSynced,
  ) async {
    final batch = _db.batch();
    for (final p in progressList) {
      final values = {
        'node_id': p.nodeId,
        'user_id': p.userId,
        'status': p.status.value,
        'score': p.score,
        'stars': p.stars,
        'attempts': p.attempts,
        'completed_at': p.completedAt?.toIso8601String(),
        'is_synced': isSynced ? 1 : 0,
      };
      batch.insert(
        progressTable,
        values,
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  /// Retrieves unsynced node progress for a user.
  Future<List<UserNodeProgress>> getUnsyncedNodeProgressList(
    String userId,
  ) async {
    final rows = await _db.query(
      progressTable,
      where: 'user_id = ? AND is_synced = 0',
      whereArgs: [userId],
    );
    return rows.map(_progressFromRow).toList();
  }

  /// Marks node progress items as synced.
  ///
  /// Each item is one learner's row: the table is keyed by
  /// (user_id, node_id), and a node id alone could match several learners.
  Future<void> markNodeProgressSynced(List<UserNodeProgress> synced) async {
    if (synced.isEmpty) return;
    final batch = _db.batch();
    for (final item in synced) {
      batch.update(
        progressTable,
        {'is_synced': 1},
        where: 'user_id = ? AND node_id = ?',
        whereArgs: [item.userId, item.nodeId],
      );
    }
    await batch.commit(noResult: true);
  }

  /// Retrieves one learner's progress for a single node.
  Future<UserNodeProgress?> getNodeProgress(
    String userId,
    String nodeId,
  ) async {
    final rows = await _db.query(
      progressTable,
      where: 'user_id = ? AND node_id = ?',
      whereArgs: [userId, nodeId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return _progressFromRow(rows.first);
  }

  /// Retrieves progress for all nodes belonging to a user.
  Future<List<UserNodeProgress>> getUserProgressList(String userId) async {
    final rows = await _db.query(
      progressTable,
      where: 'user_id = ?',
      whereArgs: [userId],
    );
    return rows.map(_progressFromRow).toList();
  }

  static UserNodeProgress _progressFromRow(Map<String, dynamic> row) {
    final completedAt = row['completed_at'] as String?;
    return UserNodeProgress(
      nodeId: row['node_id'] as String,
      userId: row['user_id'] as String,
      status: NodeProgressStatus.fromString(row['status'] as String?),
      score: (row['score'] as num?)?.toDouble(),
      stars: (row['stars'] as int?) ?? 0,
      attempts: (row['attempts'] as int?) ?? 0,
      completedAt: completedAt != null ? DateTime.tryParse(completedAt) : null,
    );
  }

  /// Clears all cached roadmap data and node progress.
  Future<void> clearAll() async {
    final batch = _db.batch();
    batch.delete(roadmapTable);
    batch.delete(progressTable);
    batch.delete(roadmapProgressTable);
    await batch.commit(noResult: true);
  }
}
