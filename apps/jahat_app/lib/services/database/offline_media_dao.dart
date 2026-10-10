import 'package:jahat/models/media/offline_media_model.dart';
import 'package:sqflite/sqflite.dart';

/// SQLite Data Access Object for Encrypted Offline HLS Media downloads and license keys.
class OfflineMediaDao {
  final DatabaseExecutor _db;

  OfflineMediaDao(this._db);

  static const String tableName = 'offline_media';

  /// Creates offline media table and performance indexes.
  static Future<void> createTables(DatabaseExecutor db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $tableName (
        lesson_id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL,
        asset_id TEXT NOT NULL,
        lesson_title TEXT NOT NULL,
        course_title TEXT NOT NULL,
        duration_sec INTEGER NOT NULL,
        total_bytes INTEGER NOT NULL,
        downloaded_bytes INTEGER DEFAULT 0,
        status TEXT NOT NULL,
        local_folder_path TEXT NOT NULL,
        local_playlist_path TEXT NOT NULL,
        encrypted_key_hex TEXT NOT NULL,
        key_expires_at TEXT NOT NULL,
        chapters_json TEXT,
        quizzes_json TEXT,
        created_at TEXT NOT NULL,
        completed_at TEXT
      )
    ''');

    await db.execute(
      'CREATE INDEX IF NOT EXISTS idx_offline_media_course_id ON $tableName (course_id)',
    );
    await db.execute(
      'CREATE INDEX IF NOT EXISTS idx_offline_media_status ON $tableName (status)',
    );
  }

  /// Saves or updates an offline media item.
  Future<void> save(OfflineMediaModel model) async {
    await _db.insert(
      tableName,
      model.toMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Retrieves an offline media entry by lessonId.
  Future<OfflineMediaModel?> getByLessonId(String lessonId) async {
    final results = await _db.query(
      tableName,
      where: 'lesson_id = ?',
      whereArgs: [lessonId],
      limit: 1,
    );

    if (results.isEmpty) return null;
    return OfflineMediaModel.fromMap(results.first);
  }

  /// Retrieves all offline media items ordered by creation date descending.
  Future<List<OfflineMediaModel>> getAll() async {
    final results = await _db.query(tableName, orderBy: 'created_at DESC');
    return results.map((e) => OfflineMediaModel.fromMap(e)).toList();
  }

  /// Retrieves all offline media items for a specific course.
  Future<List<OfflineMediaModel>> getByCourseId(String courseId) async {
    final results = await _db.query(
      tableName,
      where: 'course_id = ?',
      whereArgs: [courseId],
      orderBy: 'created_at ASC',
    );
    return results.map((e) => OfflineMediaModel.fromMap(e)).toList();
  }

  /// Updates downloaded bytes progress for a lesson.
  Future<void> updateProgress(
    String lessonId,
    int downloadedBytes, {
    int? totalBytes,
  }) async {
    final values = <String, dynamic>{
      'downloaded_bytes': downloadedBytes,
      'status': OfflineMediaStatus.downloading.toDbString(),
    };
    if (totalBytes != null && totalBytes > 0) {
      values['total_bytes'] = totalBytes;
    }

    await _db.update(
      tableName,
      values,
      where: 'lesson_id = ?',
      whereArgs: [lessonId],
    );
  }

  /// Updates status for a lesson.
  Future<void> updateStatus(String lessonId, OfflineMediaStatus status) async {
    await _db.update(
      tableName,
      {'status': status.toDbString()},
      where: 'lesson_id = ?',
      whereArgs: [lessonId],
    );
  }

  /// Marks a download as completed.
  Future<void> markCompleted(String lessonId, {int? totalBytes}) async {
    final values = <String, dynamic>{
      'status': OfflineMediaStatus.completed.toDbString(),
      'completed_at': DateTime.now().toIso8601String(),
    };
    if (totalBytes != null && totalBytes > 0) {
      values['total_bytes'] = totalBytes;
      values['downloaded_bytes'] = totalBytes;
    }

    await _db.update(
      tableName,
      values,
      where: 'lesson_id = ?',
      whereArgs: [lessonId],
    );
  }

  /// Updates the cached encrypted key and expiration date for license renewal.
  Future<void> updateKey(
    String lessonId, {
    required String encryptedKeyHex,
    required DateTime keyExpiresAt,
  }) async {
    await _db.update(
      tableName,
      {
        'encrypted_key_hex': encryptedKeyHex,
        'key_expires_at': keyExpiresAt.toIso8601String(),
        'status': OfflineMediaStatus.completed.toDbString(),
      },
      where: 'lesson_id = ?',
      whereArgs: [lessonId],
    );
  }

  /// Deletes an offline media record from the database.
  Future<int> delete(String lessonId) async {
    return await _db.delete(
      tableName,
      where: 'lesson_id = ?',
      whereArgs: [lessonId],
    );
  }

  /// Calculates total bytes used by offline media on disk.
  Future<int> getTotalStorageUsage() async {
    final result = await _db.rawQuery('''
      SELECT SUM(downloaded_bytes) as total_usage
      FROM $tableName
      WHERE status IN ('COMPLETED', 'DOWNLOADING', 'PAUSED')
    ''');

    if (result.isNotEmpty && result.first['total_usage'] != null) {
      return (result.first['total_usage'] as num).toInt();
    }
    return 0;
  }
}
