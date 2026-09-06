import 'dart:convert';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:sqflite/sqflite.dart';

class RoadmapDao {
  final Database _db;

  RoadmapDao(this._db);

  static const String roadmapTable = 'cached_roadmaps';
  static const String progressTable = 'roadmap_node_progress';

  static Future<void> createTables(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $roadmapTable (
        course_id TEXT PRIMARY KEY,
        roadmap_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $progressTable (
        node_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        status TEXT NOT NULL,
        score REAL,
        stars INTEGER DEFAULT 0,
        attempts INTEGER DEFAULT 0,
        completed_at TEXT
      )
    ''');
  }

  /// Saves a roadmap into local SQLite cache.
  Future<void> saveRoadmap(RoadmapDetail roadmap) async {
    await _db.insert(
      roadmapTable,
      {
        'course_id': roadmap.courseId,
        'roadmap_json': jsonEncode(roadmap.toJson()),
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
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

  /// Saves or updates node progress.
  Future<void> saveNodeProgress(UserNodeProgress progress) async {
    await _db.insert(
      progressTable,
      {
        'node_id': progress.nodeId,
        'user_id': progress.userId,
        'status': progress.status.value,
        'score': progress.score,
        'stars': progress.stars,
        'attempts': progress.attempts,
        'completed_at': progress.completedAt?.toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Retrieves progress for all nodes belonging to a user.
  Future<List<UserNodeProgress>> getUserProgressList(String userId) async {
    final rows = await _db.query(
      progressTable,
      where: 'user_id = ?',
      whereArgs: [userId],
    );
    return rows.map((row) {
      return UserNodeProgress(
        nodeId: row['node_id'] as String,
        userId: row['user_id'] as String,
        status: NodeProgressStatus.fromString(row['status'] as String?),
        score: row['score'] as double?,
        stars: (row['stars'] as int?) ?? 0,
        attempts: (row['attempts'] as int?) ?? 0,
        completedAt: row['completed_at'] != null
            ? DateTime.tryParse(row['completed_at'] as String)
            : null,
      );
    }).toList();
  }
}
