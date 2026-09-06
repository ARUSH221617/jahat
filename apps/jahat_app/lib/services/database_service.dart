import 'package:jahat/services/database/exam_dao.dart';
import 'package:jahat/services/database/cache_dao.dart';
import 'package:jahat/services/database/chat_dao.dart';
import 'package:jahat/services/database/gamification_dao.dart';
import 'package:jahat/services/database/migrations.dart';
import 'package:jahat/services/database/order_dao.dart';
import 'package:jahat/services/database/payment_dao.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:jahat/services/database/setting_dao.dart';
import 'package:jahat/services/database/user_dao.dart';
import 'package:flutter/foundation.dart';
import 'package:path/path.dart';
import 'package:sqflite/sqflite.dart';
import 'package:sqflite_common_ffi_web/sqflite_ffi_web.dart';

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

  DatabaseService._internal();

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

  /// Returns the database instance, initializing it if necessary.
  Future<Database> get database async {
    if (_database != null) return _database!;
    _database = await _initDatabase();
    return _database!;
  }

  Future<Database> _initDatabase() async {
    // Initialize the database factory based on the platform
    if (kIsWeb) {
      // For web, use the web database factory
      databaseFactory = databaseFactoryFfiWeb;
    }

    String path;
    if (kIsWeb) {
      // For web, use a logical name instead of a file path
      path = 'alc_database.db';
    } else {
      path = join(await getDatabasesPath(), 'alc_database.db');
    }

    final db = await openDatabase(
      path,
      version:
          9, // Incremented to version 9 for roadmap, chat, and gamification DAOs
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
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        await Migrations.run(db, oldVersion, newVersion);
        if (oldVersion < 9) {
          await RoadmapDao.createTables(db);
          await ChatDao.createTables(db);
          await GamificationDao.createTables(db);
        }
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
  }
}
