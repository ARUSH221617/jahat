import 'dart:convert';
import 'package:jahat/models/exam.dart';
import 'package:jahat/models/exam/exam_model.dart' as modern;
import 'package:jahat/models/exam/pending_exam_submission.dart';
import 'package:jahat/services/database/base_dao.dart';
import 'package:jahat/services/database/database_constants.dart';
import 'package:sqflite/sqflite.dart';

export 'package:jahat/models/exam/pending_exam_submission.dart';

/// A DAO for accessing the `exams` table.
class ExamDao extends BaseDao<Exam> {
  static const String cachedExamsTable = 'cached_exam_details';
  static const String cachedReportsTable = 'cached_exam_reports';
  static const String pendingExamSubmissionsTable = 'pending_exam_submissions';

  /// Creates an [ExamDao].
  ExamDao(Database db)
      : super(db: db, tableName: DatabaseSchema.exams.tableName);

  /// Initializes modern exam caching tables.
  static Future<void> createTables(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $cachedExamsTable (
        exam_id TEXT PRIMARY KEY,
        exam_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $cachedReportsTable (
        submission_id TEXT PRIMARY KEY,
        report_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $pendingExamSubmissionsTable (
        id TEXT PRIMARY KEY,
        exam_id TEXT NOT NULL,
        answers_json TEXT NOT NULL,
        paper_attachment_url TEXT,
        time_spent_seconds INTEGER,
        submission_token TEXT,
        created_at TEXT NOT NULL,
        queued_at TEXT,
        synced INTEGER NOT NULL DEFAULT 0,
        is_synced INTEGER NOT NULL DEFAULT 0,
        synced_at TEXT
      )
    ''');
  }

  /// Enqueues an offline exam submission to be synced when internet connectivity is restored.
  Future<void> enqueuePendingSubmission(
    dynamic submission, {
    String? examId,
    List<dynamic>? answers,
    String? paperAttachmentUrl,
    int? timeSpentSeconds,
    String? submissionToken,
    DateTime? createdAt,
  }) async {
    final PendingExamSubmission item;
    if (submission is PendingExamSubmission) {
      item = submission;
    } else if (submission is Map<String, dynamic>) {
      item = PendingExamSubmission.fromMap(submission);
    } else {
      final id = submission?.toString() ??
          'sub_${DateTime.now().millisecondsSinceEpoch}';
      item = PendingExamSubmission(
        id: id,
        examId: examId ?? '',
        answers: answers ?? const [],
        paperAttachmentUrl: paperAttachmentUrl,
        timeSpentSeconds: timeSpentSeconds,
        submissionToken: submissionToken,
        createdAt: createdAt ?? DateTime.now(),
      );
    }

    await db.insert(
      pendingExamSubmissionsTable,
      item.toMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Retrieves pending offline exam submissions awaiting synchronization.
  Future<List<PendingExamSubmission>> getPendingSubmissions(
      {bool includeSynced = false}) async {
    final rows = await db.query(
      pendingExamSubmissionsTable,
      where: includeSynced ? null : 'synced = ? AND is_synced = ?',
      whereArgs: includeSynced ? null : [0, 0],
      orderBy: 'created_at ASC',
    );
    return rows.map((r) => PendingExamSubmission.fromMap(r)).toList();
  }

  /// Marks an offline pending submission as synchronized.
  Future<void> markSubmissionSynced(String id) async {
    final now = DateTime.now().toIso8601String();
    await db.update(
      pendingExamSubmissionsTable,
      {
        'synced': 1,
        'is_synced': 1,
        'synced_at': now,
      },
      where: 'id = ?',
      whereArgs: [id],
    );
  }

  /// Removes a pending submission by ID.
  Future<void> removePendingSubmission(String id) async {
    await db.delete(
      pendingExamSubmissionsTable,
      where: 'id = ?',
      whereArgs: [id],
    );
  }

  /// Clears all entries from the pending exam submissions table.
  Future<void> clearPendingSubmissions() async {
    await db.delete(pendingExamSubmissionsTable);
  }

  /// Caches an ExamDetail in local SQLite storage.
  Future<void> saveCachedExam(modern.ExamDetail exam) async {
    await db.insert(
      cachedExamsTable,
      {
        'exam_id': exam.id,
        'exam_json': jsonEncode(exam.toJson()),
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Alias for saveCachedExam.
  Future<void> cacheExam(modern.ExamDetail exam) => saveCachedExam(exam);

  /// Retrieves a cached ExamDetail by ID.
  Future<modern.ExamDetail?> getCachedExam(String examId) async {
    final rows = await db.query(
      cachedExamsTable,
      where: 'exam_id = ?',
      whereArgs: [examId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final raw = rows.first['exam_json'] as String;
    return modern.ExamDetail.fromJson(
        jsonDecode(raw) as Map<String, dynamic>);
  }

  /// Caches an ExamReportDetail in local SQLite storage.
  Future<void> saveExamReport(modern.ExamReportDetail report) async {
    await db.insert(
      cachedReportsTable,
      {
        'submission_id': report.submissionId,
        'report_json': jsonEncode(report.toJson()),
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Retrieves a cached ExamReportDetail by submission ID.
  Future<modern.ExamReportDetail?> getExamReport(String submissionId) async {
    final rows = await db.query(
      cachedReportsTable,
      where: 'submission_id = ?',
      whereArgs: [submissionId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final raw = rows.first['report_json'] as String;
    return modern.ExamReportDetail.fromJson(
        jsonDecode(raw) as Map<String, dynamic>);
  }

  /// Deletes a cached exam from local SQLite storage.
  Future<void> deleteCachedExam(String examId) async {
    await db.delete(
      cachedExamsTable,
      where: 'exam_id = ?',
      whereArgs: [examId],
    );
  }

  @override
  Exam fromMap(Map<String, dynamic> map) {
    return Exam.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(Exam entity) {
    return entity.toMap();
  }

  /// Inserts an exam into the database.
  Future<int> insertExam(Exam exam) async {
    return await insert(exam);
  }

  /// Retrieves all exams from the database.
  Future<List<Exam>> getAllExams() async {
    return await findAll();
  }

  /// Retrieves an exam by its ID.
  Future<Exam?> getExam(int id) async {
    return await findById(id);
  }

  /// Updates an exam in the database.
  Future<void> updateExam(Exam exam) async {
    await updateById(exam, id: exam.id);
  }

  /// Deletes an exam from the database.
  Future<void> deleteExam(int id) async {
    await deleteById(id);
  }
}

/// A DAO for accessing the `exam_questions` table.
class ExamQuestionDao extends BaseDao<ExamQuestion> {
  /// Creates an [ExamQuestionDao].
  ExamQuestionDao(Database db)
      : super(db: db, tableName: DatabaseSchema.examQuestions.tableName);

  @override
  ExamQuestion fromMap(Map<String, dynamic> map) {
    return ExamQuestion.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(ExamQuestion entity) {
    return entity.toMap();
  }

  /// Inserts an exam question into the database.
  Future<int> insertExamQuestion(ExamQuestion question) async {
    return await insert(question);
  }

  /// Retrieves all questions for a given exam.
  Future<List<ExamQuestion>> getQuestionsForExam(int examId) async {
    return await findAll(
        where: '${DatabaseSchema.examQuestions.examId} = ?',
        whereArgs: [examId]);
  }
}

/// A DAO for accessing the `exam_question_options` table.
class ExamQuestionOptionDao extends BaseDao<ExamQuestionOption> {
  /// Creates an [ExamQuestionOptionDao].
  ExamQuestionOptionDao(Database db)
      : super(db: db, tableName: DatabaseSchema.examQuestionOptions.tableName);

  @override
  ExamQuestionOption fromMap(Map<String, dynamic> map) {
    return ExamQuestionOption.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(ExamQuestionOption entity) {
    return entity.toMap();
  }

  /// Inserts an exam question option into the database.
  Future<int> insertExamQuestionOption(ExamQuestionOption option) async {
    return await insert(option);
  }

  /// Retrieves all options for a given question.
  Future<List<ExamQuestionOption>> getOptionsForQuestion(int questionId) async {
    return await findAll(
        where: '${DatabaseSchema.examQuestionOptions.examQuestionId} = ?',
        whereArgs: [questionId]);
  }
}

/// A DAO for accessing the `exam_results` table.
class ExamResultDao extends BaseDao<ExamResult> {
  /// Creates an [ExamResultDao].
  ExamResultDao(Database db)
      : super(db: db, tableName: DatabaseSchema.examResults.tableName);

  @override
  ExamResult fromMap(Map<String, dynamic> map) {
    return ExamResult.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(ExamResult entity) {
    return entity.toMap();
  }

  /// Inserts an exam result into the database.
  Future<int> insertExamResult(ExamResult result) async {
    return await insert(result);
  }

  /// Retrieves all results for a given student.
  Future<List<ExamResult>> getResultsForStudent(dynamic studentId) async {
    return await findAll(
        where: '${DatabaseSchema.examResults.studentId} = ?',
        whereArgs: [studentId]);
  }

  /// Retrieves all results for a given exam.
  Future<List<ExamResult>> getResultsForExam(int examId) async {
    return await findAll(
        where: '${DatabaseSchema.examResults.examId} = ?', whereArgs: [examId]);
  }

  /// Retrieves all exam results from the database.
  Future<List<ExamResult>> getAllExamResults() async {
    return await findAll();
  }
}
