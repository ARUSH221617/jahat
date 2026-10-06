import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/provider/sync_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database/chat_dao.dart';
import 'package:jahat/services/database/exam_dao.dart';
import 'package:jahat/services/database/gamification_dao.dart';
import 'package:jahat/services/database/remedial_dao.dart';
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
    late ApiService fakeApiService;
    late OfflineSyncService syncService;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await ExamDao.createTables(db);
      await ChatDao.createTables(db);
      await RemedialDao.createTables(db);
      await GamificationDao.createTables(db);
      dbService = DatabaseService.forTesting(db);

      fakeExamsApi = FakeExamsApi();
      fakeCommentsApi = FakeCommentsApi();
      fakeAnalyticsApi = FakeAnalyticsApi();

      fakeApiService = ApiService.forTesting(
        customExamsApi: fakeExamsApi,
        customCommentsApi: fakeCommentsApi,
        customAnalyticsApi: fakeAnalyticsApi,
      );

      syncService = OfflineSyncService(
        apiService: fakeApiService,
        dbService: dbService,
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
    late OfflineSyncService syncService;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await ExamDao.createTables(db);
      await ChatDao.createTables(db);
      await RemedialDao.createTables(db);
      await GamificationDao.createTables(db);
      dbService = DatabaseService.forTesting(db);

      fakeExamsApi = FakeExamsApi();
      final apiService = ApiService.forTesting(
        customExamsApi: fakeExamsApi,
        customCommentsApi: FakeCommentsApi(),
        customAnalyticsApi: FakeAnalyticsApi(),
      );

      syncService = OfflineSyncService(
        apiService: apiService,
        dbService: dbService,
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
}
