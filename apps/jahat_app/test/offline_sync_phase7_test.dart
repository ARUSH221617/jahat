import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/core/sync/sync_worker.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/provider/sync_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database/chat_dao.dart';
import 'package:jahat/services/database/exam_dao.dart';
import 'package:jahat/services/database/gamification_dao.dart';
import 'package:jahat/services/database/migrations.dart';
import 'package:jahat/services/database/remedial_dao.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/sync/offline_sync_service.dart';
// ignore: depend_on_referenced_packages
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

class FakeCoreApiClient extends CoreApiClient {
  FakeCoreApiClient() : super(customCoreDio: Dio());
}

class FakeExamsApi extends ExamsApi {
  FakeExamsApi() : super(FakeCoreApiClient());

  final List<Map<String, dynamic>> submissions = [];
  bool shouldFail = false;
  String? failOnExamId;

  @override
  Future<Map<String, dynamic>> submitExamAnswers(
    String id,
    dynamic answers, {
    String? submissionToken,
    String? paperAttachmentUrl,
    int? timeSpentSeconds,
  }) async {
    if (shouldFail || (failOnExamId != null && failOnExamId == id)) {
      throw Exception('Network error submitting exam answers');
    }
    final record = {
      'id': id,
      'answers': answers,
      'submissionToken': submissionToken,
      'paperAttachmentUrl': paperAttachmentUrl,
      'timeSpentSeconds': timeSpentSeconds,
    };
    submissions.add(record);
    return {'success': true, 'submissionId': 'sub_result_$id'};
  }
}

class FakeCommentsApi extends CommentsApi {
  FakeCommentsApi() : super(FakeCoreApiClient());

  final List<Map<String, dynamic>> createdComments = [];
  bool shouldFail = false;

  @override
  Future<Map<String, dynamic>> createComment({
    required String targetType,
    required String targetId,
    required String content,
    String? parentId,
    int? rating,
  }) async {
    if (shouldFail) {
      throw Exception('Network error creating comment');
    }
    final record = {
      'targetType': targetType,
      'targetId': targetId,
      'content': content,
    };
    createdComments.add(record);
    return {'success': true, 'id': 'cmt_${createdComments.length}'};
  }
}

class FakeAnalyticsApi extends AnalyticsApi {
  FakeAnalyticsApi() : super(FakeCoreApiClient());

  int analyticsFetchCount = 0;
  bool shouldFail = false;

  @override
  Future<GamificationSummary> getDashboardAnalytics() async {
    if (shouldFail) {
      throw Exception('Network error fetching analytics');
    }
    analyticsFetchCount++;
    return const GamificationSummary(
      totalXp: 850,
      currentLevel: 4,
      gems: 120,
      streakDays: 7,
    );
  }
}

class FakeRemedialApi extends RemedialApi {
  FakeRemedialApi() : super(FakeCoreApiClient());

  final List<Map<String, dynamic>> reassessments = [];
  bool shouldFail = false;

  @override
  Future<Map<String, dynamic>> requestReassessment({
    required String conceptId,
    String? targetConcept,
  }) async {
    if (shouldFail) {
      throw Exception('Network error requesting remedial reassessment');
    }
    reassessments.add({'conceptId': conceptId, 'targetConcept': targetConcept});
    return {'success': true, 'conceptId': conceptId};
  }
}

class FakeSyncApi extends SyncApi {
  FakeSyncApi() : super(FakeCoreApiClient());

  final List<Map<String, dynamic>> batchPayloads = [];
  bool shouldFail = false;

  @override
  Future<Map<String, dynamic>> syncBatch(Map<String, dynamic> payload) async {
    if (shouldFail) {
      throw Exception('Network error during syncBatch');
    }
    batchPayloads.add(payload);
    return {'success': true, 'syncedCount': 1};
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  sqfliteFfiInit();

  group('Phase 7 - PendingExamSubmission Model', () {
    test('Model serialization, deserialization and copyWith', () {
      final now = DateTime(2025, 3, 10, 14, 30);
      final submission = PendingExamSubmission(
        id: 'sub_queue_1',
        examId: 'exam_math_101',
        answers: [
          {'questionId': 'q1', 'selectedOption': 2},
          {'questionId': 'q2', 'selectedOption': 4},
        ],
        submissionToken: 'idemp_tok_abc123',
        paperAttachmentUrl: 'https://storage.jahat.ir/papers/p1.jpg',
        timeSpentSeconds: 1800,
        queuedAt: now,
      );

      final map = submission.toMap();
      expect(map['id'], equals('sub_queue_1'));
      expect(map['exam_id'], equals('exam_math_101'));
      expect(map['submission_token'], equals('idemp_tok_abc123'));
      expect(
        map['paper_attachment_url'],
        equals('https://storage.jahat.ir/papers/p1.jpg'),
      );
      expect(map['time_spent_seconds'], equals(1800));
      expect(map['synced'], equals(0));

      final fromDb = PendingExamSubmission.fromMap(map);
      expect(fromDb.id, equals('sub_queue_1'));
      expect(fromDb.examId, equals('exam_math_101'));
      expect(fromDb.answers.length, equals(2));
      expect(fromDb.answers[0]['selectedOption'], equals(2));
      expect(fromDb.submissionToken, equals('idemp_tok_abc123'));
      expect(fromDb['examId'], equals('exam_math_101'));

      final json = submission.toJson();
      final fromJson = PendingExamSubmission.fromJson(json);
      expect(fromJson.examId, equals(submission.examId));
      expect(fromJson.timeSpentSeconds, equals(1800));

      final updated = submission.copyWith(
        isSynced: true,
        syncedAt: DateTime(2025, 3, 10, 14, 35),
      );
      expect(updated.isSynced, isTrue);
      expect(updated.syncedAt, isNotNull);
    });

    test('SyncReport calculation helpers', () {
      final report = SyncReport(
        syncedChats: 3,
        syncedExams: 2,
        syncedRemedial: 1,
        failedCount: 0,
      );

      expect(report.totalSynced, equals(6));
      expect(report.isSuccess, isTrue);
      expect(report.hasErrors, isFalse);

      final failedReport = report.copyWith(failedCount: 2);
      expect(failedReport.isSuccess, isFalse);
      expect(failedReport.hasErrors, isTrue);
      expect(failedReport.toMap()['failedCount'], equals(2));
    });
  });

  group('Phase 7 - SQLite Pending Exam Submissions Queue (ExamDao)', () {
    late Database db;
    late DatabaseService dbService;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await ExamDao.createTables(db);
      await ChatDao.createTables(db);
      await RemedialDao.createTables(db);
      await GamificationDao.createTables(db);
      dbService = DatabaseService.forTesting(db);
    });

    tearDown(() async {
      await db.close();
    });

    test(
      'enqueuePendingSubmission and getPendingSubmissions FIFO order',
      () async {
        final sub1 = PendingExamSubmission(
          id: 'sub_1',
          examId: 'exam_1',
          answers: [
            {'q': 1},
          ],
          queuedAt: DateTime(2025, 3, 1, 10, 0),
        );
        final sub2 = PendingExamSubmission(
          id: 'sub_2',
          examId: 'exam_2',
          answers: [
            {'q': 2},
          ],
          queuedAt: DateTime(2025, 3, 1, 10, 5),
        );

        await dbService.enqueuePendingExamSubmission(sub1);
        await dbService.enqueuePendingExamSubmission(sub2);

        final list = await dbService.getPendingExamSubmissions();
        expect(list.length, equals(2));
        expect(list[0].id, equals('sub_1'));
        expect(list[1].id, equals('sub_2'));
      },
    );

    test(
      'markSubmissionSynced sets synced flag and excludes from queue',
      () async {
        final sub = PendingExamSubmission(
          id: 'sub_sync_test',
          examId: 'exam_sync_1',
          answers: [
            {'q': 1},
          ],
        );

        await dbService.examDao.enqueuePendingSubmission(sub);
        var pending = await dbService.examDao.getPendingSubmissions();
        expect(pending.length, equals(1));

        await dbService.examDao.markSubmissionSynced('sub_sync_test');
        pending = await dbService.examDao.getPendingSubmissions();
        expect(pending.isEmpty, isTrue);
      },
    );

    test('removePendingSubmission deletes item completely', () async {
      final sub = PendingExamSubmission(
        id: 'sub_del_test',
        examId: 'exam_del_1',
        answers: [],
      );

      await dbService.examDao.enqueuePendingSubmission(sub);
      await dbService.examDao.removePendingSubmission('sub_del_test');

      final pending = await dbService.examDao.getPendingSubmissions();
      expect(pending.isEmpty, isTrue);
    });
  });

  group('Phase 7 - OfflineSyncService Orchestration', () {
    late Database db;
    late DatabaseService dbService;
    late FakeExamsApi fakeExamsApi;
    late FakeCommentsApi fakeCommentsApi;
    late FakeAnalyticsApi fakeAnalyticsApi;
    late FakeRemedialApi fakeRemedialApi;
    late FakeSyncApi fakeSyncApi;
    late ApiService fakeApiService;
    late OfflineSyncService syncService;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await ExamDao.createTables(db);
      await ChatDao.createTables(db);
      await RemedialDao.createTables(db);
      await GamificationDao.createTables(db);
      await RoadmapDao.createTables(db);
      dbService = DatabaseService.forTesting(db);

      fakeExamsApi = FakeExamsApi();
      fakeCommentsApi = FakeCommentsApi();
      fakeAnalyticsApi = FakeAnalyticsApi();
      fakeRemedialApi = FakeRemedialApi();
      fakeSyncApi = FakeSyncApi();

      fakeApiService = ApiService.forTesting(
        customExamsApi: fakeExamsApi,
        customCommentsApi: fakeCommentsApi,
        customAnalyticsApi: fakeAnalyticsApi,
        customRemedialApi: fakeRemedialApi,
        customSyncApi: fakeSyncApi,
      );

      syncService = OfflineSyncService(
        apiService: fakeApiService,
        dbService: dbService,
        syncApi: fakeSyncApi,
      );
    });

    tearDown(() async {
      await db.close();
    });

    test(
      'syncPendingExamSubmissions pushes queued exams to apiService.exam',
      () async {
        final sub1 = PendingExamSubmission(
          id: 'sub_e1',
          examId: 'exam_physics_1',
          answers: [
            {'q1': 3},
          ],
          submissionToken: 'tok_e1',
          paperAttachmentUrl: 'https://file.ir/p1.png',
          timeSpentSeconds: 900,
        );
        final sub2 = PendingExamSubmission(
          id: 'sub_e2',
          examId: 'exam_physics_2',
          answers: [
            {'q2': 1},
          ],
          submissionToken: 'tok_e2',
        );

        await dbService.examDao.enqueuePendingSubmission(sub1);
        await dbService.examDao.enqueuePendingSubmission(sub2);

        final syncedCount = await syncService.syncPendingExamSubmissions();
        expect(syncedCount, equals(2));
        expect(fakeExamsApi.submissions.length, equals(2));
        expect(fakeExamsApi.submissions[0]['id'], equals('exam_physics_1'));
        expect(
          fakeExamsApi.submissions[0]['submissionToken'],
          equals('tok_e1'),
        );
        expect(
          fakeExamsApi.submissions[0]['paperAttachmentUrl'],
          equals('https://file.ir/p1.png'),
        );

        final remaining = await dbService.examDao.getPendingSubmissions();
        expect(remaining.isEmpty, isTrue);
      },
    );

    test(
      'syncPendingRemedialActions marks offline interventions as synced',
      () async {
        await dbService.remedialDao.markInterventionCompleted(
          'act_geom_01',
          submissionId: 'sub_10',
          topicId: 'topic_geom',
        );
        await dbService.remedialDao.markInterventionCompleted(
          'act_geom_02',
          submissionId: 'sub_10',
          topicId: 'topic_geom',
        );

        var pendingInterventions = await dbService.remedialDao
            .getPendingSyncInterventions();
        expect(pendingInterventions.length, equals(2));

        final synced = await syncService.syncPendingRemedialActions();
        expect(synced, equals(2));

        pendingInterventions = await dbService.remedialDao
            .getPendingSyncInterventions();
        expect(pendingInterventions.isEmpty, isTrue);
      },
    );

    test(
      'syncPendingChatMessages syncs pending messages and updates to sent',
      () async {
        final msg = ChatMessage(
          id: 'msg_offline_1',
          roomId: 'room_math',
          senderId: 'me',
          senderName: 'من',
          content: 'سلام استاد، این پیام در حالت آفلاین ارسال شد',
          status: MessageDeliveryStatus.pending,
          createdAt: DateTime.now(),
        );

        await dbService.chatDao.saveMessage(msg);

        final synced = await syncService.syncPendingChatMessages();
        expect(synced, equals(1));
        expect(fakeCommentsApi.createdComments.length, equals(1));
        expect(
          fakeCommentsApi.createdComments.first['targetId'],
          equals('room_math'),
        );

        final stored = await dbService.chatDao.getMessage('msg_offline_1');
        expect(stored?.status, equals(MessageDeliveryStatus.sent));
      },
    );

    test(
      'syncAllPendingData coordinates all domains and produces SyncReport',
      () async {
        // 1. Seed chat
        await dbService.chatDao.saveMessage(
          ChatMessage(
            id: 'chat_1',
            roomId: 'room_test',
            senderId: 'me',
            senderName: 'من',
            content: 'Hello',
            status: MessageDeliveryStatus.pending,
            createdAt: DateTime.now(),
          ),
        );

        // 2. Seed exam
        await dbService.examDao.enqueuePendingSubmission(
          PendingExamSubmission(
            id: 'sub_all_1',
            examId: 'exam_all_1',
            answers: [
              {'a': 1},
            ],
          ),
        );

        // 3. Seed remedial
        await dbService.remedialDao.markInterventionCompleted('act_all_1');

        // Verify pending count before sync
        final pendingCountBefore = await syncService.getPendingCount();
        expect(pendingCountBefore, equals(3));

        // Execute full orchestration
        final report = await syncService.syncAllPendingData();

        expect(report.syncedChats, equals(1));
        expect(report.syncedExams, equals(1));
        expect(report.syncedRemedial, equals(1));
        expect(report.failedCount, equals(0));
        expect(report.totalSynced, equals(3));
        expect(report.isSuccess, isTrue);

        // Verify pending count after sync
        final pendingCountAfter = await syncService.getPendingCount();
        expect(pendingCountAfter, equals(0));
        expect(fakeAnalyticsApi.analyticsFetchCount, equals(1));
      },
    );

    test('syncAllPendingData tracks failedCount on partial failure', () async {
      // Seed two exams, one configured to fail
      await dbService.examDao.enqueuePendingSubmission(
        PendingExamSubmission(id: 'sub_pass', examId: 'exam_pass', answers: []),
      );
      await dbService.examDao.enqueuePendingSubmission(
        PendingExamSubmission(id: 'sub_fail', examId: 'exam_fail', answers: []),
      );

      fakeExamsApi.failOnExamId = 'exam_fail';

      final report = await syncService.syncAllPendingData();
      expect(report.syncedExams, equals(1));
      expect(report.failedCount, equals(1));
      expect(report.hasErrors, isTrue);

      // Failed submission should still remain pending in SQLite
      final remaining = await dbService.examDao.getPendingSubmissions();
      expect(remaining.length, equals(1));
      expect(remaining.first.id, equals('sub_fail'));
    });
  });

  group('Phase 7 - Riverpod SyncProvider StateNotifier', () {
    late Database db;
    late DatabaseService dbService;
    late FakeExamsApi fakeExamsApi;
    late FakeAnalyticsApi fakeAnalyticsApi;
    late OfflineSyncService syncService;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await ExamDao.createTables(db);
      await ChatDao.createTables(db);
      await RemedialDao.createTables(db);
      await GamificationDao.createTables(db);
      await RoadmapDao.createTables(db);
      dbService = DatabaseService.forTesting(db);

      fakeExamsApi = FakeExamsApi();
      fakeAnalyticsApi = FakeAnalyticsApi();
      final fakeRemedial = FakeRemedialApi();
      final fakeSync = FakeSyncApi();
      final apiService = ApiService.forTesting(
        customExamsApi: fakeExamsApi,
        customCommentsApi: FakeCommentsApi(),
        customAnalyticsApi: fakeAnalyticsApi,
        customRemedialApi: fakeRemedial,
        customSyncApi: fakeSync,
      );

      syncService = OfflineSyncService(
        apiService: apiService,
        dbService: dbService,
        syncApi: fakeSync,
      );
    });

    tearDown(() async {
      await db.close();
    });

    test('SyncNotifier initializes and reflects pending items', () async {
      await dbService.examDao.enqueuePendingSubmission(
        PendingExamSubmission(id: 'p_exam_1', examId: 'e_1', answers: []),
      );

      final notifier = SyncNotifier(syncService);
      await notifier.refreshPendingCount();

      expect(notifier.state.isSyncing, isFalse);
      expect(notifier.state.pendingCount, equals(1));
      expect(notifier.state.lastReport, isNull);
    });

    test('a failed sync retains the last successful timestamp', () async {
      final notifier = SyncNotifier(syncService);
      expect((await notifier.triggerSync())?.isSuccess, isTrue);
      final lastSuccess = notifier.state.lastSyncTime;
      expect(lastSuccess, isNotNull);

      fakeAnalyticsApi.shouldFail = true;
      expect((await notifier.triggerSync())?.failedCount, 1);
      expect(notifier.state.lastSyncTime, lastSuccess);
    });

    test(
      'syncNow performs orchestration, updates timestamp and resets pending',
      () async {
        await dbService.examDao.enqueuePendingSubmission(
          PendingExamSubmission(id: 'p_exam_2', examId: 'e_2', answers: []),
        );

        final notifier = SyncNotifier(syncService);
        await notifier.refreshPendingCount();
        expect(notifier.state.pendingCount, equals(1));

        final report = await notifier.syncNow();
        expect(report, isNotNull);
        expect(report!.syncedExams, equals(1));
        expect(notifier.state.isSyncing, isFalse);
        expect(notifier.state.pendingCount, equals(0));
        expect(notifier.state.lastReport, equals(report));
        expect(notifier.state.lastSyncTime, isNotNull);
      },
    );
  });

  group('Phase 2 - SyncWorker & NodeProgress Dirty Tracking Tests', () {
    late Database db;
    late DatabaseService dbService;
    late FakeExamsApi fakeExamsApi;
    late FakeCommentsApi fakeCommentsApi;
    late FakeAnalyticsApi fakeAnalyticsApi;
    late FakeRemedialApi fakeRemedialApi;
    late FakeSyncApi fakeSyncApi;
    late ApiService fakeApiService;
    late OfflineSyncService syncService;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await ExamDao.createTables(db);
      await ChatDao.createTables(db);
      await RemedialDao.createTables(db);
      await GamificationDao.createTables(db);
      await RoadmapDao.createTables(db);
      dbService = DatabaseService.forTesting(db);

      fakeExamsApi = FakeExamsApi();
      fakeCommentsApi = FakeCommentsApi();
      fakeAnalyticsApi = FakeAnalyticsApi();
      fakeRemedialApi = FakeRemedialApi();
      fakeSyncApi = FakeSyncApi();

      fakeApiService = ApiService.forTesting(
        customExamsApi: fakeExamsApi,
        customCommentsApi: fakeCommentsApi,
        customAnalyticsApi: fakeAnalyticsApi,
        customRemedialApi: fakeRemedialApi,
        customSyncApi: fakeSyncApi,
      );

      syncService = OfflineSyncService(
        apiService: fakeApiService,
        dbService: dbService,
        syncApi: fakeSyncApi,
      );
    });

    tearDown(() async {
      await db.close();
    });

    test('SyncWorker initializes with syncApi and executes triggerSync successfully', () async {
      final worker = SyncWorker(
        apiService: fakeApiService,
        dbService: dbService,
      );
      final report = await worker.triggerSync();
      expect(report, isNotNull);
      expect(report.failedCount, 0);
      worker.dispose();
    });

    test('RoadmapDao tracks is_synced dirty state and syncAll pushes only dirty nodeProgress', () async {
      final p1 = UserNodeProgress(
        nodeId: 'node_math_1',
        userId: 'default',
        status: NodeProgressStatus.completed,
        score: 95.0,
      );
      final p2 = UserNodeProgress(
        nodeId: 'node_math_2',
        userId: 'default',
        status: NodeProgressStatus.inProgress,
        score: 50.0,
      );

      // Save p1 as already synced (e.g. from server prefetch), and p2 as unsynced
      await dbService.roadmapDao.saveNodeProgress(p1, isSynced: true);
      await dbService.roadmapDao.saveNodeProgress(p2, isSynced: false);

      // Verify getUnsyncedNodeProgressList returns only p2
      final unsynced = await dbService.roadmapDao.getUnsyncedNodeProgressList(
        'default',
      );
      expect(unsynced.length, 1);
      expect(unsynced.first.nodeId, 'node_math_2');

      // Call syncAll
      final report = await syncService.syncAll();
      expect(report.failedCount, 0);

      // Verify syncBatch payload only contained node_math_2
      expect(fakeSyncApi.batchPayloads.length, 1);
      final sentNodes = fakeSyncApi.batchPayloads.first['nodeProgress'] as List;
      expect(sentNodes.length, 1);
      expect(sentNodes.first['nodeId'], 'node_math_2');

      // Verify p2 is now marked synced in database
      final remainingUnsynced = await dbService.roadmapDao
          .getUnsyncedNodeProgressList('default');
      expect(remainingUnsynced.isEmpty, isTrue);

      // Calling syncAll a second time should not send nodeProgress again
      await syncService.syncAll();
      expect(fakeSyncApi.batchPayloads.length, 1); // Not sent again
    });

    test('Database migrations do not include plaintext password column and indexes exist', () async {
      final migDb = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await Migrations.createTables(migDb);
      await RoadmapDao.createTables(migDb);
      await ChatDao.createTables(migDb);
      await Migrations.createIndexes(migDb);

      // Verify users table does not have password column
      final tableInfo = await migDb.rawQuery('PRAGMA table_info(users)');
      final columnNames = tableInfo.map((c) => c['name'] as String).toList();
      expect(columnNames.contains('password'), isFalse);
      expect(columnNames.contains('mobile'), isTrue);
      expect(columnNames.contains('role'), isTrue);

      // Verify indexes exist
      final indexList = await migDb.rawQuery(
        'PRAGMA index_list(node_progress)',
      );
      final indexNames = indexList.map((i) => i['name'] as String).toList();
      expect(indexNames.contains('idx_node_progress_user_synced'), isTrue);

      await migDb.close();
    });

    test('Migration from version 13 to 14 creates node_progress table and migrates data', () async {
      final db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      // Simulate version 13 database state where only legacy roadmap_node_progress existed
      await db.execute('''
        CREATE TABLE IF NOT EXISTS roadmap_node_progress (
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
      await db.insert('roadmap_node_progress', {
        'node_id': 'legacy_node_1',
        'user_id': 'user_123',
        'status': 'COMPLETED',
        'score': 95.0,
        'stars': 3,
        'attempts': 1,
        'completed_at': DateTime.now().toIso8601String(),
        'is_synced': 1,
      }, conflictAlgorithm: ConflictAlgorithm.replace);

      // Run migration 13 -> 14
      await Migrations.run(db, 13, 14);

      // Verify node_progress table now exists
      final nodeProgressInfo = await db.rawQuery(
        'PRAGMA table_info(node_progress)',
      );
      expect(nodeProgressInfo.isNotEmpty, isTrue);

      // Verify legacy row was migrated
      final migratedRows = await db.query(
        'node_progress',
        where: 'user_id = ? AND node_id = ?',
        whereArgs: ['user_123', 'legacy_node_1'],
      );
      expect(migratedRows.length, 1);
      expect(migratedRows.first['score'], 95.0);

      // Verify RoadmapDao saveNodeProgress and saveAllNodeProgress succeed
      final dao = RoadmapDao(db);
      await dao.saveNodeProgress(
        const UserNodeProgress(
          nodeId: 'new_node_2',
          userId: 'user_123',
          status: NodeProgressStatus.completed,
          score: 100.0,
        ),
      );
      final readNode = await dao.getNodeProgress('user_123', 'new_node_2');
      expect(readNode?.score, 100.0);

      await db.close();
    });
  });
}
