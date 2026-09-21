import 'dart:convert';
import 'package:jahat/models/ai/remedial_model.dart';
import 'package:jahat/services/cache_service.dart';
import 'package:sqflite/sqflite.dart';

/// Data access object managing SQLite caching for AI remedial plans,
/// topic masteries, and offline completion/scheduling tracking.
class RemedialDao {
  final Database _db;
  final CacheService? _cacheService;

  RemedialDao(this._db, [this._cacheService]);

  static const String reportsTable = 'cached_remedial_plans';
  static const String interventionsTable = 'remedial_interventions';
  static const String topicMasteriesTable = 'topic_masteries';
  static const String dashboardSubmissionId = 'remedial_dashboard_cached';

  /// Creates necessary tables for remedial learning state and offline caching.
  static Future<void> createTables(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $reportsTable (
        submission_id TEXT PRIMARY KEY,
        report_json TEXT NOT NULL,
        predicted_score REAL,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $interventionsTable (
        action_id TEXT PRIMARY KEY,
        submission_id TEXT,
        topic_id TEXT,
        is_completed INTEGER NOT NULL DEFAULT 0,
        scheduled_at TEXT,
        completed_at TEXT,
        synced INTEGER NOT NULL DEFAULT 0
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $topicMasteriesTable (
        topic_id TEXT PRIMARY KEY,
        topic_name TEXT NOT NULL,
        mastery_level TEXT NOT NULL,
        mastery_score REAL NOT NULL,
        practice_count INTEGER NOT NULL DEFAULT 0,
        last_updated TEXT NOT NULL
      )
    ''');
  }

  /// Caches the global or latest remedial dashboard diagnostic report.
  Future<void> cacheDashboard(ExamDiagnosticReport report) async {
    await saveReport(dashboardSubmissionId, report);
  }

  /// Retrieves the cached global remedial dashboard diagnostic report, falling back to latest report.
  Future<ExamDiagnosticReport?> getCachedDashboard() async {
    final cached = await getReport(dashboardSubmissionId);
    if (cached != null) return cached;
    return getLatestReport();
  }

  /// Caches an ExamDiagnosticReport in SQLite.
  Future<void> saveReport(
      String submissionId, ExamDiagnosticReport report) async {
    await _db.insert(
      reportsTable,
      {
        'submission_id': submissionId,
        'report_json': jsonEncode(report.toJson()),
        'predicted_score': report.predictedExamScore ?? report.overallScore,
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );

    if (report.topicMasteries.isNotEmpty) {
      await saveTopicMasteries(report.topicMasteries);
    }
  }

  /// Alias for saveReport using report.submissionId or fallback.
  Future<void> savePlan(ExamDiagnosticReport report,
          {String? submissionId}) =>
      saveReport(
        submissionId ??
            ((report.submissionId != null && report.submissionId!.isNotEmpty)
                ? report.submissionId!
                : 'default'),
        report,
      );

  /// Retrieves cached report for a specific exam submission.
  Future<ExamDiagnosticReport?> getReport(String submissionId) async {
    final rows = await _db.query(
      reportsTable,
      where: 'submission_id = ?',
      whereArgs: [submissionId],
      limit: 1,
    );

    if (rows.isNotEmpty) {
      final jsonStr = rows.first['report_json'] as String;
      return ExamDiagnosticReport.fromJson(
          jsonDecode(jsonStr) as Map<String, dynamic>);
    }

    // CacheService fallback if available
    if (_cacheService != null) {
      final cacheKey = 'ai_remedial_report_$submissionId';
      final lookup = await _cacheService.getCachedJson(cacheKey);
      if (lookup != null && lookup.data is Map<String, dynamic>) {
        return ExamDiagnosticReport.fromJson(
            lookup.data as Map<String, dynamic>);
      }
    }

    return null;
  }

  /// Alias for getReport.
  Future<ExamDiagnosticReport?> getPlan(String submissionId) =>
      getReport(submissionId);

  /// Retrieves the latest cached diagnostic report.
  Future<ExamDiagnosticReport?> getLatestReport() async {
    final rows = await _db.query(
      reportsTable,
      orderBy: 'updated_at DESC',
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final jsonStr = rows.first['report_json'] as String;
    return ExamDiagnosticReport.fromJson(
        jsonDecode(jsonStr) as Map<String, dynamic>);
  }

  /// Saves or updates a single topic mastery.
  Future<void> saveTopicMastery(TopicMastery mastery) async {
    await _db.insert(
      topicMasteriesTable,
      {
        'topic_id': mastery.topicId,
        'topic_name': mastery.topicName,
        'mastery_level': mastery.masteryLevel.value,
        'mastery_score': mastery.masteryScore,
        'practice_count': mastery.practiceCount,
        'last_updated': mastery.lastUpdated.toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Batch saves multiple topic masteries.
  Future<void> saveTopicMasteries(List<TopicMastery> masteries) async {
    if (masteries.isEmpty) return;
    final batch = _db.batch();
    for (final m in masteries) {
      batch.insert(
        topicMasteriesTable,
        {
          'topic_id': m.topicId,
          'topic_name': m.topicName,
          'mastery_level': m.masteryLevel.value,
          'mastery_score': m.masteryScore,
          'practice_count': m.practiceCount,
          'last_updated': m.lastUpdated.toIso8601String(),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  /// Retrieves all cached topic masteries.
  Future<List<TopicMastery>> getAllTopicMasteries() async {
    final rows =
        await _db.query(topicMasteriesTable, orderBy: 'last_updated DESC');
    return rows
        .map((r) => TopicMastery(
              topicId: r['topic_id'] as String,
              topicName: r['topic_name'] as String,
              masteryLevel:
                  MasteryLevel.fromString(r['mastery_level'] as String?),
              masteryScore: (r['mastery_score'] as num).toDouble(),
              practiceCount: (r['practice_count'] as num).toInt(),
              lastUpdated:
                  DateTime.tryParse(r['last_updated'] as String? ?? '') ??
                      DateTime.now(),
            ))
        .toList();
  }

  /// Retrieves single topic mastery by topicId.
  Future<TopicMastery?> getTopicMastery(String topicId) async {
    final rows = await _db.query(
      topicMasteriesTable,
      where: 'topic_id = ?',
      whereArgs: [topicId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final r = rows.first;
    return TopicMastery(
      topicId: r['topic_id'] as String,
      topicName: r['topic_name'] as String,
      masteryLevel: MasteryLevel.fromString(r['mastery_level'] as String?),
      masteryScore: (r['mastery_score'] as num).toDouble(),
      practiceCount: (r['practice_count'] as num).toInt(),
      lastUpdated: DateTime.tryParse(r['last_updated'] as String? ?? '') ??
          DateTime.now(),
    );
  }

  /// Marks an intervention as completed locally for offline tracking.
  Future<void> markInterventionCompleted(
    String actionId, {
    String? submissionId,
    String? topicId,
    DateTime? completedAt,
  }) async {
    final now = (completedAt ?? DateTime.now()).toIso8601String();
    await _db.insert(
      interventionsTable,
      {
        'action_id': actionId,
        'submission_id': submissionId,
        'topic_id': topicId,
        'is_completed': 1,
        'completed_at': now,
        'synced': 0,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Schedules a future study session for an intervention.
  Future<void> scheduleIntervention(
    String actionId,
    DateTime scheduledAt, {
    String? submissionId,
    String? topicId,
  }) async {
    await _db.insert(
      interventionsTable,
      {
        'action_id': actionId,
        'submission_id': submissionId,
        'topic_id': topicId,
        'scheduled_at': scheduledAt.toIso8601String(),
        'synced': 0,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Retrieves all completed intervention IDs.
  Future<List<String>> getCompletedInterventionIds() async {
    final rows = await _db.query(
      interventionsTable,
      columns: ['action_id'],
      where: 'is_completed = ?',
      whereArgs: [1],
    );
    return rows.map((r) => r['action_id'] as String).toList();
  }

  /// Alias for getCompletedInterventionIds.
  Future<List<String>> getOfflineCompletedInterventions() =>
      getCompletedInterventionIds();

  /// Alias for getAllTopicMasteries.
  Future<List<TopicMastery>> getTopicMasteries() => getAllTopicMasteries();


  /// Retrieves all scheduled interventions mapped as {actionId: DateTime}.
  Future<Map<String, DateTime>> getScheduledInterventions() async {
    final rows = await _db.query(
      interventionsTable,
      columns: ['action_id', 'scheduled_at'],
      where: 'scheduled_at IS NOT NULL',
    );
    final map = <String, DateTime>{};
    for (final r in rows) {
      final id = r['action_id'] as String;
      final timeStr = r['scheduled_at'] as String?;
      if (timeStr != null) {
        final dt = DateTime.tryParse(timeStr);
        if (dt != null) map[id] = dt;
      }
    }
    return map;
  }

  /// Retrieves unsynced offline interventions.
  Future<List<Map<String, dynamic>>> getPendingSyncInterventions() async {
    return await _db.query(
      interventionsTable,
      where: 'synced = ?',
      whereArgs: [0],
    );
  }

  /// Marks interventions as synced with remote server.
  Future<void> markInterventionsSynced(List<String> actionIds) async {
    if (actionIds.isEmpty) return;
    final batch = _db.batch();
    for (final id in actionIds) {
      batch.update(
        interventionsTable,
        {'synced': 1},
        where: 'action_id = ?',
        whereArgs: [id],
      );
    }
    await batch.commit(noResult: true);
  }

  /// Clears all remedial cache tables.
  Future<void> clearAll() async {
    await _db.delete(reportsTable);
    await _db.delete(interventionsTable);
    await _db.delete(topicMasteriesTable);
  }
}
