import 'package:jahat/services/database/chat_dao.dart';
import 'package:jahat/services/database/database_constants.dart';
import 'package:jahat/services/database/exam_dao.dart';
import 'package:jahat/services/database/gamification_dao.dart';
import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:jahat/services/database/remedial_dao.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:sqflite/sqflite.dart';

/// A class that handles database migrations.
class Migrations {
  static final List<Function(dynamic)> _migrations = [
    _migrateFrom1To2,
    _migrateFrom2To3,
    _migrateFrom3To4,
    _migrateFrom4To5,
    _migrateFrom5To6, // Add the new migration
    _migrateFrom6To7,
    _migrateFrom7To8,
    _migrateFrom8To9,
    _migrateFrom9To10,
    _migrateFrom10To11,
    _migrateFrom11To12,
    _migrateFrom12To13,
    _migrateFrom13To14,
    _migrateFrom14To15,
    _migrateFrom15To16,
  ];

  static Future<void> run(Database db, int oldVersion, int newVersion) async {
    for (var i = oldVersion; i < newVersion; i++) {
      final index = i - 1;
      if (index < 0 || index >= _migrations.length) continue;
      try {
        await db.transaction((txn) async {
          await _migrations[index](
            txn,
          ); // Pass the transaction directly without casting
        });
      } catch (e) {
        AppLogger.log.e('Error migrating from version $i to ${i + 1}: $e');
        rethrow;
      }
    }
  }

  static Future<void> createTables(Database db) async {
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.users.tableName}(
        ${DatabaseSchema.users.id} TEXT PRIMARY KEY,
        ${DatabaseSchema.users.name} TEXT,
        ${DatabaseSchema.users.role} TEXT DEFAULT 'student',
        ${DatabaseSchema.users.mobile} TEXT UNIQUE,
        ${DatabaseSchema.users.rememberToken} TEXT,
        ${DatabaseSchema.users.avatar} TEXT, -- Added avatar column
        ${DatabaseSchema.users.grade} TEXT,
        ${DatabaseSchema.users.createdAt} INTEGER,
        ${DatabaseSchema.users.updatedAt} INTEGER
      )
    ''');
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.settings.tableName}(
        ${DatabaseSchema.settings.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.settings.key} TEXT UNIQUE,
        ${DatabaseSchema.settings.value} TEXT,
        ${DatabaseSchema.settings.createdAt} INTEGER,
        ${DatabaseSchema.settings.updatedAt} INTEGER
      )
    ''');
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.exams.tableName}(
        ${DatabaseSchema.exams.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.exams.title} TEXT,
        ${DatabaseSchema.exams.description} TEXT,
        ${DatabaseSchema.exams.date} TEXT,
        ${DatabaseSchema.exams.startDate} TEXT,
        ${DatabaseSchema.exams.endDate} TEXT,
        ${DatabaseSchema.exams.duration} INTEGER,
        ${DatabaseSchema.exams.createdAt} INTEGER,
        ${DatabaseSchema.exams.updatedAt} INTEGER
      )
    ''');
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.examQuestions.tableName}(
        ${DatabaseSchema.examQuestions.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.examQuestions.examId} INTEGER,
        ${DatabaseSchema.examQuestions.questionText} TEXT,
        ${DatabaseSchema.examQuestions.questionType} TEXT,
        ${DatabaseSchema.examQuestions.createdAt} INTEGER,
        ${DatabaseSchema.examQuestions.updatedAt} INTEGER,
        FOREIGN KEY (${DatabaseSchema.examQuestions.examId}) REFERENCES ${DatabaseSchema.exams.tableName} (${DatabaseSchema.exams.id}) ON DELETE CASCADE
      )
    ''');
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.examQuestionOptions.tableName}(
        ${DatabaseSchema.examQuestionOptions.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.examQuestionOptions.examQuestionId} INTEGER,
        ${DatabaseSchema.examQuestionOptions.options} TEXT,
        ${DatabaseSchema.examQuestionOptions.correctOption} TEXT,
        ${DatabaseSchema.examQuestionOptions.createdAt} INTEGER,
        ${DatabaseSchema.examQuestionOptions.updatedAt} INTEGER,
        FOREIGN KEY (${DatabaseSchema.examQuestionOptions.examQuestionId}) REFERENCES ${DatabaseSchema.examQuestions.tableName} (${DatabaseSchema.examQuestions.id}) ON DELETE CASCADE
      )
    ''');
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.examResults.tableName}(
        ${DatabaseSchema.examResults.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.examResults.examId} INTEGER,
        ${DatabaseSchema.examResults.studentId} INTEGER,
        ${DatabaseSchema.examResults.score} REAL,
        ${DatabaseSchema.examResults.answers} TEXT,
        ${DatabaseSchema.examResults.createdAt} INTEGER,
        ${DatabaseSchema.examResults.updatedAt} INTEGER,
        FOREIGN KEY (${DatabaseSchema.examResults.examId}) REFERENCES ${DatabaseSchema.exams.tableName} (${DatabaseSchema.exams.id}) ON DELETE CASCADE,
        FOREIGN KEY (${DatabaseSchema.examResults.studentId}) REFERENCES ${DatabaseSchema.users.tableName} (${DatabaseSchema.users.id}) ON DELETE CASCADE
      )
    ''');
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.orders.tableName}(
        ${DatabaseSchema.orders.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.orders.orderId} TEXT UNIQUE,
        ${DatabaseSchema.orders.userId} INTEGER,
        ${DatabaseSchema.orders.cartItems} TEXT,
        ${DatabaseSchema.orders.shippingInfo} TEXT,
        ${DatabaseSchema.orders.paymentMethod} TEXT,
        ${DatabaseSchema.orders.total} TEXT,
        ${DatabaseSchema.orders.status} TEXT,
        ${DatabaseSchema.orders.receiptUrl} TEXT,
        ${DatabaseSchema.orders.createdAt} INTEGER,
        ${DatabaseSchema.orders.updatedAt} INTEGER,
        FOREIGN KEY (${DatabaseSchema.orders.userId}) REFERENCES ${DatabaseSchema.users.tableName} (${DatabaseSchema.users.id}) ON DELETE CASCADE
      )
    ''');
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.payments.tableName}(
        ${DatabaseSchema.payments.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.payments.userId} INTEGER,
        ${DatabaseSchema.payments.amount} REAL,
        ${DatabaseSchema.payments.status} TEXT,
        ${DatabaseSchema.payments.receiptUrl} TEXT,
        ${DatabaseSchema.payments.createdAt} INTEGER,
        ${DatabaseSchema.payments.updatedAt} INTEGER,
        FOREIGN KEY (${DatabaseSchema.payments.userId}) REFERENCES ${DatabaseSchema.users.tableName} (${DatabaseSchema.users.id}) ON DELETE CASCADE
      )
    ''');
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.documents.tableName}(
        ${DatabaseSchema.documents.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.documents.userId} INTEGER UNIQUE,
        ${DatabaseSchema.documents.photoIndividualPath} TEXT,
        ${DatabaseSchema.documents.photoIdCardPath} TEXT,
        ${DatabaseSchema.documents.fullName} TEXT,
        ${DatabaseSchema.documents.birthDate} TEXT,
        ${DatabaseSchema.documents.gender} TEXT,
        ${DatabaseSchema.documents.city} TEXT,
        ${DatabaseSchema.documents.address} TEXT,
        ${DatabaseSchema.documents.phoneNumber} TEXT,
        ${DatabaseSchema.documents.studentSignature} TEXT,
        ${DatabaseSchema.documents.parentSignature} TEXT,
        ${DatabaseSchema.documents.createdAt} INTEGER,
        ${DatabaseSchema.documents.updatedAt} INTEGER,
        FOREIGN KEY (${DatabaseSchema.documents.userId}) REFERENCES ${DatabaseSchema.users.tableName} (${DatabaseSchema.users.id}) ON DELETE CASCADE
      )
    ''');
    await db.execute('''
      CREATE TABLE ${DatabaseSchema.cachedResponses.tableName}(
        ${DatabaseSchema.cachedResponses.cacheKey} TEXT PRIMARY KEY,
        ${DatabaseSchema.cachedResponses.userId} INTEGER,
        ${DatabaseSchema.cachedResponses.endpoint} TEXT,
        ${DatabaseSchema.cachedResponses.method} TEXT,
        ${DatabaseSchema.cachedResponses.queryJson} TEXT,
        ${DatabaseSchema.cachedResponses.responseJson} TEXT,
        ${DatabaseSchema.cachedResponses.createdAt} INTEGER,
        ${DatabaseSchema.cachedResponses.updatedAt} INTEGER,
        ${DatabaseSchema.cachedResponses.expiresAt} INTEGER
      )
    ''');

    // Add indexes
    await createIndexes(db);
  }

  /// Creates all core performance indexes across database tables.
  static Future<void> createIndexes(dynamic db) async {
    Future<void> safeIndex(String sql) async {
      try {
        await db.execute(sql);
      } catch (_) {}
    }

    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_users_mobile ON ${DatabaseSchema.users.tableName} (${DatabaseSchema.users.mobile})',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_orders_user_id ON ${DatabaseSchema.orders.tableName} (${DatabaseSchema.orders.userId})',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_payments_user_id ON ${DatabaseSchema.payments.tableName} (${DatabaseSchema.payments.userId})',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_documents_user_id ON ${DatabaseSchema.documents.tableName} (${DatabaseSchema.documents.userId})',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_exam_questions_exam_id ON exam_questions(exam_id)',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_exam_results_exam_id ON exam_results(exam_id)',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_exam_results_student_id ON exam_results(student_id)',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_chat_messages_room_id ON chat_messages(room_id)',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_node_progress_user_synced ON node_progress(user_id, is_synced)',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_cache_user_id ON ${DatabaseSchema.cachedResponses.tableName} (${DatabaseSchema.cachedResponses.userId})',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_cache_expires_at ON ${DatabaseSchema.cachedResponses.tableName} (${DatabaseSchema.cachedResponses.expiresAt})',
    );
    await safeIndex(
      'CREATE INDEX IF NOT EXISTS idx_cache_endpoint ON ${DatabaseSchema.cachedResponses.tableName} (${DatabaseSchema.cachedResponses.endpoint})',
    );
  }

  static Future<void> _migrateFrom1To2(dynamic db) async {
    // Example migration
  }

  static Future<void> _migrateFrom2To3(dynamic db) async {
    try {
      await db.execute(
        "ALTER TABLE ${DatabaseSchema.users.tableName} ADD COLUMN ${DatabaseSchema.users.role} TEXT DEFAULT 'student'",
      );
      await db.execute(
        "ALTER TABLE ${DatabaseSchema.users.tableName} ADD COLUMN status TEXT DEFAULT 'active'",
      );
    } catch (_) {}
  }

  static Future<void> _migrateFrom3To4(dynamic db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS ${DatabaseSchema.orders.tableName}(
        ${DatabaseSchema.orders.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.orders.orderId} TEXT UNIQUE,
        ${DatabaseSchema.orders.userId} INTEGER,
        ${DatabaseSchema.orders.cartItems} TEXT,
        ${DatabaseSchema.orders.shippingInfo} TEXT,
        ${DatabaseSchema.orders.paymentMethod} TEXT,
        ${DatabaseSchema.orders.total} TEXT,
        ${DatabaseSchema.orders.status} TEXT,
        ${DatabaseSchema.orders.receiptUrl} TEXT,
        ${DatabaseSchema.orders.createdAt} INTEGER,
        ${DatabaseSchema.orders.updatedAt} INTEGER
      )
    ''');
    await db.execute('''
      CREATE TABLE IF NOT EXISTS ${DatabaseSchema.payments.tableName}(
        ${DatabaseSchema.payments.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.payments.userId} INTEGER,
        ${DatabaseSchema.payments.amount} REAL,
        ${DatabaseSchema.payments.status} TEXT,
        ${DatabaseSchema.payments.receiptUrl} TEXT,
        ${DatabaseSchema.payments.createdAt} INTEGER,
        ${DatabaseSchema.payments.updatedAt} INTEGER
      )
    ''');
    await db.execute('''
      CREATE TABLE IF NOT EXISTS ${DatabaseSchema.documents.tableName}(
        ${DatabaseSchema.documents.id} INTEGER PRIMARY KEY AUTOINCREMENT,
        ${DatabaseSchema.documents.userId} INTEGER UNIQUE,
        ${DatabaseSchema.documents.photoIndividualPath} TEXT,
        ${DatabaseSchema.documents.photoIdCardPath} TEXT,
        ${DatabaseSchema.documents.fullName} TEXT,
        ${DatabaseSchema.documents.birthDate} TEXT,
        ${DatabaseSchema.documents.gender} TEXT,
        ${DatabaseSchema.documents.city} TEXT,
        ${DatabaseSchema.documents.address} TEXT,
        ${DatabaseSchema.documents.phoneNumber} TEXT,
        ${DatabaseSchema.documents.studentSignature} TEXT,
        ${DatabaseSchema.documents.parentSignature} TEXT,
        ${DatabaseSchema.documents.createdAt} INTEGER,
        ${DatabaseSchema.documents.updatedAt} INTEGER
      )
    ''');
  }

  static Future<void> _migrateFrom4To5(dynamic db) async {
    try {
      await db.execute(
        'ALTER TABLE ${DatabaseSchema.users.tableName} DROP COLUMN email',
      );
      await db.execute(
        'ALTER TABLE ${DatabaseSchema.users.tableName} DROP COLUMN email_verified_at',
      );
      await db.execute(
        'ALTER TABLE ${DatabaseSchema.users.tableName} DROP COLUMN status',
      );
    } catch (_) {}
  }

  static Future<void> _migrateFrom5To6(dynamic db) async {
    try {
      await db.execute(
        'ALTER TABLE ${DatabaseSchema.users.tableName} ADD COLUMN ${DatabaseSchema.users.avatar} TEXT',
      );
    } catch (e) {
      // Handle case where column already exists
      AppLogger.log.w('Avatar column may already exist: $e');
    }
  }

  static Future<void> _migrateFrom6To7(dynamic db) async {
    try {
      await db.execute(
        'ALTER TABLE ${DatabaseSchema.users.tableName} ADD COLUMN ${DatabaseSchema.users.grade} TEXT',
      );
    } catch (e) {
      AppLogger.log.w('Grade column may already exist: $e');
    }
  }

  static Future<void> _migrateFrom7To8(dynamic db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS ${DatabaseSchema.cachedResponses.tableName}(
        ${DatabaseSchema.cachedResponses.cacheKey} TEXT PRIMARY KEY,
        ${DatabaseSchema.cachedResponses.userId} INTEGER,
        ${DatabaseSchema.cachedResponses.endpoint} TEXT,
        ${DatabaseSchema.cachedResponses.method} TEXT,
        ${DatabaseSchema.cachedResponses.queryJson} TEXT,
        ${DatabaseSchema.cachedResponses.responseJson} TEXT,
        ${DatabaseSchema.cachedResponses.createdAt} INTEGER,
        ${DatabaseSchema.cachedResponses.updatedAt} INTEGER,
        ${DatabaseSchema.cachedResponses.expiresAt} INTEGER
      )
    ''');
    await db.execute(
      'CREATE INDEX IF NOT EXISTS idx_cache_user_id ON ${DatabaseSchema.cachedResponses.tableName} (${DatabaseSchema.cachedResponses.userId})',
    );
    await db.execute(
      'CREATE INDEX IF NOT EXISTS idx_cache_expires_at ON ${DatabaseSchema.cachedResponses.tableName} (${DatabaseSchema.cachedResponses.expiresAt})',
    );
    await db.execute(
      'CREATE INDEX IF NOT EXISTS idx_cache_endpoint ON ${DatabaseSchema.cachedResponses.tableName} (${DatabaseSchema.cachedResponses.endpoint})',
    );
  }

  static Future<void> _migrateFrom8To9(dynamic db) async {
    final d = db as DatabaseExecutor;
    await RoadmapDao.createTables(d);
    await ChatDao.createTables(d);
    await GamificationDao.createTables(d);
  }

  static Future<void> _migrateFrom9To10(dynamic db) async {
    await RemedialDao.createTables(db as DatabaseExecutor);
  }

  static Future<void> _migrateFrom10To11(dynamic db) async {
    await ExamDao.createTables(db as DatabaseExecutor);
  }

  static Future<void> _migrateFrom11To12(dynamic db) async {
    await OfflineMediaDao.createTables(db as DatabaseExecutor);
  }

  static Future<void> _migrateFrom12To13(dynamic db) async {
    try {
      await db.execute('''
        CREATE TABLE IF NOT EXISTS node_progress (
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
    } catch (_) {}
    try {
      await db.execute(
        'ALTER TABLE node_progress ADD COLUMN is_synced INTEGER DEFAULT 0',
      );
    } catch (_) {}
    try {
      await db.execute(
        'ALTER TABLE roadmap_node_progress ADD COLUMN is_synced INTEGER DEFAULT 0',
      );
    } catch (_) {}
    try {
      await db.execute(
        'ALTER TABLE ${DatabaseSchema.users.tableName} DROP COLUMN password',
      );
    } catch (_) {}

    await createIndexes(db);
  }

  static Future<void> _migrateFrom13To14(dynamic db) async {
    final d = db as DatabaseExecutor;
    await RoadmapDao.createTables(d);
    await createIndexes(db);
  }

  static Future<void> _migrateFrom14To15(dynamic db) async {
    // Drop the retired Skill Tree cache table; /roadmap covers node progression.
    try {
      await db.execute('DROP TABLE IF EXISTS skill_tree_state');
    } catch (_) {}
  }

  /// `node_progress` becomes keyed by (user_id, node_id) so that learners on
  /// a shared device no longer overwrite each other's progress, and the
  /// retired `roadmap_node_progress` table is folded into it and dropped.
  ///
  /// Both steps are idempotent: `onOpen` runs the same functions on every
  /// launch, so an install that skipped this version still converges.
  static Future<void> _migrateFrom15To16(dynamic db) async {
    final d = db as DatabaseExecutor;
    await RoadmapDao.rebuildProgressTableIfNeeded(d);
    await RoadmapDao.foldLegacyProgressTable(d);
  }
}
