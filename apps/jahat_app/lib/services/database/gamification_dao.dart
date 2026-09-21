import 'dart:convert';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:sqflite/sqflite.dart';

class GamificationDao {
  final Database _db;

  GamificationDao(this._db);

  static const String gamificationTable = 'gamification_state';
  static const String petTable = 'pet_state';
  static const String skillTreeTable = 'skill_tree_state';

  static Future<void> createTables(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $gamificationTable (
        user_id TEXT PRIMARY KEY,
        data_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $petTable (
        user_id TEXT PRIMARY KEY,
        pet_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $skillTreeTable (
        course_id TEXT PRIMARY KEY,
        topics_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');
  }

  Future<void> saveSkillTree(
      String courseId, List<SkillTreeTopic> topics) async {
    await _db.insert(
      skillTreeTable,
      {
        'course_id': courseId,
        'topics_json': jsonEncode(topics.map((t) => t.toJson()).toList()),
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<List<SkillTreeTopic>?> getSkillTree(String courseId) async {
    try {
      final rows = await _db.query(
        skillTreeTable,
        where: 'course_id = ?',
        whereArgs: [courseId],
        limit: 1,
      );
      if (rows.isEmpty) return null;
      final jsonStr = rows.first['topics_json'] as String;
      final list = jsonDecode(jsonStr) as List;
      return list
          .map((e) => SkillTreeTopic.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (_) {
      return null;
    }
  }

  Future<void> saveGamification(
      String userId, GamificationSummary summary) async {
    await _db.insert(
      gamificationTable,
      {
        'user_id': userId,
        'data_json': jsonEncode(summary.toJson()),
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<GamificationSummary?> getGamification(String userId) async {
    final rows = await _db.query(
      gamificationTable,
      where: 'user_id = ?',
      whereArgs: [userId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final jsonStr = rows.first['data_json'] as String;
    return GamificationSummary.fromJson(
        jsonDecode(jsonStr) as Map<String, dynamic>);
  }

  Future<void> savePet(String userId, PetModel pet) async {
    await _db.insert(
      petTable,
      {
        'user_id': userId,
        'pet_json': jsonEncode(pet.toJson()),
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<PetModel?> getPet(String userId) async {
    final rows = await _db.query(
      petTable,
      where: 'user_id = ?',
      whereArgs: [userId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final jsonStr = rows.first['pet_json'] as String;
    return PetModel.fromJson(jsonDecode(jsonStr) as Map<String, dynamic>);
  }
}
