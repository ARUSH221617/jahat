import 'package:jahat/services/database/exam_dao.dart';
import 'package:jahat/services/database/cache_dao.dart';
import 'package:jahat/services/database/chat_dao.dart';
import 'package:jahat/services/database/gamification_dao.dart';
import 'package:jahat/services/database/migrations.dart';
import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:jahat/services/database/order_dao.dart';
import 'package:jahat/services/database/payment_dao.dart';
import 'package:jahat/services/database/remedial_dao.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:jahat/services/database/setting_dao.dart';
import 'package:jahat/services/database/user_dao.dart';
import 'package:flutter/foundation.dart';
import 'package:path/path.dart';
import 'package:sqflite/sqflite.dart';
import 'package:jahat/services/database/database_factory_helper.dart';

/// A service that manages the application's database.
class DatabaseService {
  static DatabaseService _instance = DatabaseService._internal();
  static Database? _database;

  factory DatabaseService() {
    return _instance;
  }

  @visibleForTesting
  static void setMockInstance(DatabaseService instance) {
    _instance = instance;
  }

  Future<Database>? _initFuture;

  DatabaseService._internal();

  /// Creates a DatabaseService instance bound to a test or custom in-memory database.
  @visibleForTesting
  DatabaseService.forTesting(Database db) {
    _database = db;
    _initDaos(db);
  }

  // DAOs
  late final UserDao userDao;
  late final SettingDao settingDao;
  late final ExamDao examDao;
  late final ExamQuestionDao examQuestionDao;
  late final ExamQuestionOptionDao examQuestionOptionDao;
  late final ExamResultDao examResultDao;
  late final OrderDao orderDao;
  late final PaymentDao paymentDao;
  late final CacheDao cacheDao;
  late final RoadmapDao roadmapDao;
  late final ChatDao chatDao;
  late final GamificationDao gamificationDao;
  late final RemedialDao remedialDao;
  late final OfflineMediaDao offlineMediaDao;

  /// Returns the database instance, initializing it if necessary.
  Future<Database> get database async {
    if (_database != null) return _database!;
    _initFuture ??= _initDatabase();
    return await _initFuture!;
  }

  Future<Database> _initDatabase() async {
    initDatabaseFactory();

    String path;
    if (kIsWeb) {
      // For web, use a logical name instead of a file path
      path = 'alc_database.db';
    } else {
      path = join(await getDatabasesPath(), 'alc_database.db');
    }

    final db = await openDatabase(
      path,
      version: 14, // Incremented to version 14 for node_progress creation, legacy progress migration & self-healing
      onConfigure: (db) async {
        if (!kIsWeb) {
          await db.execute('PRAGMA foreign_keys = ON');
        }
      },
      onCreate: (db, version) async {
        await Migrations.createTables(db);
        await RoadmapDao.createTables(db);
        await ChatDao.createTables(db);
        await GamificationDao.createTables(db);
        await RemedialDao.createTables(db);
        await ExamDao.createTables(db);
        await OfflineMediaDao.createTables(db);
        await Migrations.createIndexes(db);
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        await Migrations.run(db, oldVersion, newVersion);
      },
      onOpen: (db) async {
        // Defensive self-healing: ensure all DAO tables and indexes exist even if a migration was bypassed
        await RoadmapDao.createTables(db);
        await ChatDao.createTables(db);
        await GamificationDao.createTables(db);
        await RemedialDao.createTables(db);
        await ExamDao.createTables(db);
        await OfflineMediaDao.createTables(db);
      },
    );

    _initDaos(db);
    return db;
  }

  void _initDaos(Database db) {
    userDao = UserDao(db);
    settingDao = SettingDao(db);
    examDao = ExamDao(db);
    examQuestionDao = ExamQuestionDao(db);
    examQuestionOptionDao = ExamQuestionOptionDao(db);
    examResultDao = ExamResultDao(db);
    orderDao = OrderDao(db);
    paymentDao = PaymentDao(db);
    cacheDao = CacheDao(db);
    roadmapDao = RoadmapDao(db);
    chatDao = ChatDao(db);
    gamificationDao = GamificationDao(db);
    remedialDao = RemedialDao(db);
    offlineMediaDao = OfflineMediaDao(db);
  }

  // Delegation helpers for pending exam submissions queue
  Future<void> enqueuePendingSubmission(
    dynamic submission, {
    String? examId,
    List<dynamic>? answers,
    String? paperAttachmentUrl,
    int? timeSpentSeconds,
    String? submissionToken,
    DateTime? createdAt,
  }) => examDao.enqueuePendingSubmission(
    submission,
    examId: examId,
    answers: answers,
    paperAttachmentUrl: paperAttachmentUrl,
    timeSpentSeconds: timeSpentSeconds,
    submissionToken: submissionToken,
    createdAt: createdAt,
  );

  Future<List<PendingExamSubmission>> getPendingSubmissions({
    bool includeSynced = false,
  }) => examDao.getPendingSubmissions(includeSynced: includeSynced);

  Future<void> enqueuePendingExamSubmission(
    dynamic submission, {
    String? examId,
    List<dynamic>? answers,
    String? paperAttachmentUrl,
    int? timeSpentSeconds,
    String? submissionToken,
    DateTime? createdAt,
  }) => enqueuePendingSubmission(
    submission,
    examId: examId,
    answers: answers,
    paperAttachmentUrl: paperAttachmentUrl,
    timeSpentSeconds: timeSpentSeconds,
    submissionToken: submissionToken,
    createdAt: createdAt,
  );

  Future<List<PendingExamSubmission>> getPendingExamSubmissions({
    bool includeSynced = false,
  }) => getPendingSubmissions(includeSynced: includeSynced);

  Future<void> markSubmissionSynced(String id) =>
      examDao.markSubmissionSynced(id);

  Future<void> removePendingSubmission(String id) =>
      examDao.removePendingSubmission(id);
}
