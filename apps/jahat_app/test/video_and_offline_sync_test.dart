import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database/exam_dao.dart';
import 'package:jahat/services/database/migrations.dart';
import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/media/local_media_server.dart';
import 'package:jahat/services/sync/offline_sync_service.dart';
import 'package:jahat/services/voice/wake_word_matcher.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

class _FakeCommentsApi extends Fake implements CommentsApi {
  final Set<String> failTargetIds;
  final List<String> postedContents = [];

  _FakeCommentsApi({this.failTargetIds = const {}});

  @override
  Future<Map<String, dynamic>> createComment({
    required String targetType,
    required String targetId,
    required String content,
    String? parentId,
    int? rating,
  }) async {
    if (failTargetIds.contains(targetId)) {
      throw Exception('Simulated network error for $targetId');
    }
    postedContents.add(content);
    return {'id': 'srv-${postedContents.length}', 'content': content};
  }
}

class _FakeExamsApi extends Fake implements ExamsApi {
  final Set<String> failExamIds;
  final List<String> submittedExamIds = [];

  _FakeExamsApi({this.failExamIds = const {}});

  @override
  Future<Map<String, dynamic>> submitExamAnswers(
    String id,
    dynamic answers, {
    String? submissionToken,
    String? paperAttachmentUrl,
    int? timeSpentSeconds,
  }) async {
    if (failExamIds.contains(id)) {
      throw Exception('Simulated exam submit error for $id');
    }
    submittedExamIds.add(id);
    return {'ok': true, 'examId': id};
  }
}

void main() {
  late Database db;

  setUpAll(() {
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  });

  setUp(() async {
    db = await databaseFactoryFfi.openDatabase(
      inMemoryDatabasePath,
      options: OpenDatabaseOptions(
        version: 1,
        onCreate: (db, _) async {
          await Migrations.createTables(db);
          await RoadmapDao.createTables(db);
          await ExamDao.createTables(db);
          await OfflineMediaDao.createTables(db);
          await db.execute('''
            CREATE TABLE IF NOT EXISTS chat_messages (
              id TEXT PRIMARY KEY,
              room_id TEXT NOT NULL,
              sender_id TEXT NOT NULL,
              sender_name TEXT NOT NULL,
              sender_avatar TEXT,
              is_from_me INTEGER NOT NULL,
              type TEXT NOT NULL,
              content TEXT NOT NULL,
              media_url TEXT,
              file_name TEXT,
              file_size_bytes INTEGER,
              audio_duration_sec INTEGER,
              waveform_samples TEXT,
              reply_to_id TEXT,
              reply_to_snippet TEXT,
              status TEXT NOT NULL,
              created_at TEXT NOT NULL
            )
          ''');
          await db.execute('''
            CREATE TABLE IF NOT EXISTS chat_rooms (
              id TEXT PRIMARY KEY,
              title TEXT NOT NULL,
              subtitle TEXT,
              avatar_url TEXT,
              type TEXT NOT NULL,
              unread_count INTEGER DEFAULT 0,
              is_online INTEGER DEFAULT 0,
              updated_at TEXT NOT NULL
            )
          ''');
        },
      ),
    );
    DatabaseService.setMockInstance(DatabaseService.forTesting(db));
  });

  tearDown(() async {
    await db.close();
  });

  group('OfflineMediaModel & OfflineMediaDao', () {
    test('computes expiry, progress, and remainingLicenseDays accurately', () {
      final now = DateTime.now();
      final active = OfflineMediaModel(
        lessonId: 'l-1',
        courseId: 'c-1',
        assetId: 'a-1',
        lessonTitle: 'درس ۱',
        courseTitle: 'ریاضی',
        durationSec: 600,
        totalBytes: 1000,
        downloadedBytes: 500,
        status: OfflineMediaStatus.downloading,
        localFolderPath: '/tmp/l-1',
        localPlaylistPath: '/tmp/l-1/playlist.m3u8',
        encryptedKeyHex: 'abcd',
        keyExpiresAt: now.add(const Duration(days: 5, hours: 2)),
        createdAt: now,
      );

      expect(active.isExpired, isFalse);
      expect(active.progress, closeTo(0.5, 1e-9));
      expect(active.remainingLicenseDays, 5);

      final expired = active.copyWith(
        keyExpiresAt: now.subtract(const Duration(hours: 1)),
        totalBytes: 0,
        downloadedBytes: 200,
      );
      expect(expired.isExpired, isTrue);
      expect(expired.progress, 0.0);
      expect(expired.remainingLicenseDays, 0);
      expect(
        OfflineMediaStatus.fromDbString('COMPLETED'),
        OfflineMediaStatus.completed,
      );
      expect(
        OfflineMediaStatus.fromDbString('UNKNOWN_STATUS'),
        OfflineMediaStatus.queued,
      );
    });

    test(
      'OfflineMediaDao saves, queries by lesson/course, and updates progress',
      () async {
        final dao = OfflineMediaDao(db);
        final now = DateTime.now();
        final item = OfflineMediaModel(
          lessonId: 'lesson-10',
          courseId: 'course-2',
          assetId: 'asset-10',
          lessonTitle: 'انتگرال',
          courseTitle: 'حسابان',
          durationSec: 900,
          totalBytes: 4096,
          downloadedBytes: 1024,
          status: OfflineMediaStatus.downloading,
          localFolderPath: '/tmp/lesson-10',
          localPlaylistPath: '/tmp/lesson-10/playlist.m3u8',
          encryptedKeyHex: 'deadbeef',
          keyExpiresAt: now.add(const Duration(days: 7)),
          createdAt: now,
        );

        await dao.save(item);
        final byLesson = await dao.getByLessonId('lesson-10');
        expect(byLesson, isNotNull);
        expect(byLesson!.lessonTitle, 'انتگرال');
        expect(byLesson.downloadedBytes, 1024);

        final byCourse = await dao.getByCourseId('course-2');
        expect(byCourse.length, 1);
        expect(byCourse.first.lessonId, 'lesson-10');

        await dao.updateProgress('lesson-10', 2048, totalBytes: 4096);
        final updated = await dao.getByLessonId('lesson-10');
        expect(updated!.downloadedBytes, 2048);
        expect(updated.status, OfflineMediaStatus.downloading);

        expect(await dao.getTotalStorageUsage(), 2048);

        await dao.markCompleted('lesson-10', totalBytes: 4096);
        final completed = await dao.getByLessonId('lesson-10');
        expect(completed!.status, OfflineMediaStatus.completed);
        expect(completed.downloadedBytes, 4096);
      },
    );
  });

  group('LocalMediaServer', () {
    test('binds loopback, enforces session token, handles OPTIONS/404, rewrites m3u8, and stops', () async {
      final dao = OfflineMediaDao(db);
      final tempDir = Directory.systemTemp.createTempSync('jahat_hls_test_');
      addTearDown(() => tempDir.deleteSync(recursive: true));

      final playlistFile = File(
        '${tempDir.path}${Platform.pathSeparator}playlist.m3u8',
      );
      await playlistFile.writeAsString('''#EXTM3U
#EXT-X-VERSION:3
#EXT-X-KEY:METHOD=AES-128,URI="https://cdn.example.com/key/123"
#EXTINF:5.0,
seg0.ts
#EXT-X-ENDLIST''');

      await dao.save(
        OfflineMediaModel(
          lessonId: 'hls-1',
          courseId: 'c-1',
          assetId: 'a-1',
          lessonTitle: 'HLS Lesson',
          courseTitle: 'Course',
          durationSec: 5,
          totalBytes: 100,
          downloadedBytes: 100,
          status: OfflineMediaStatus.completed,
          localFolderPath: tempDir.path,
          localPlaylistPath: playlistFile.path,
          encryptedKeyHex: '0011',
          keyExpiresAt: DateTime.now().add(const Duration(days: 7)),
          createdAt: DateTime.now(),
        ),
      );

      final server = LocalMediaServer(offlineMediaDao: dao);
      addTearDown(() => server.stop());

      final port = await server.start();
      expect(server.isRunning, isTrue);
      expect(port, greaterThan(0));
      expect(server.sessionToken, isNotNull);

      final playbackUrl = server.getPlaybackUrl('hls-1');
      expect(
        playbackUrl,
        contains('http://127.0.0.1:$port/offline/hls-1/playlist.m3u8?st='),
      );

      final client = HttpClient();
      addTearDown(client.close);

      // OPTIONS preflight returns 204 with loopback CORS.
      final optReq = await client.openUrl(
        'OPTIONS',
        Uri.parse('http://127.0.0.1:$port/offline/hls-1/playlist.m3u8'),
      );
      optReq.headers.set('origin', 'http://localhost:3000');
      final optRes = await optReq.close();
      expect(optRes.statusCode, HttpStatus.noContent);
      expect(
        optRes.headers.value('access-control-allow-origin'),
        'http://localhost:3000',
      );
      await optRes.drain<void>();

      // Unknown endpoint returns 404.
      final notFoundReq = await client.getUrl(
        Uri.parse('http://127.0.0.1:$port/unknown'),
      );
      final notFoundRes = await notFoundReq.close();
      expect(notFoundRes.statusCode, HttpStatus.notFound);
      await notFoundRes.drain<void>();

      // Missing session token on playlist returns 403.
      final forbiddenReq = await client.getUrl(
        Uri.parse('http://127.0.0.1:$port/offline/hls-1/playlist.m3u8'),
      );
      final forbiddenRes = await forbiddenReq.close();
      expect(forbiddenRes.statusCode, HttpStatus.forbidden);
      await forbiddenRes.drain<void>();

      // Valid session token rewrites key and segment URIs to loopback.
      final okReq = await client.getUrl(Uri.parse(playbackUrl));
      final okRes = await okReq.close();
      expect(okRes.statusCode, HttpStatus.ok);
      final body = await okRes.transform(const SystemEncoding().decoder).join();
      expect(body, contains('http://127.0.0.1:$port/offline/hls-1/key?st='));
      expect(
        body,
        contains('http://127.0.0.1:$port/offline/hls-1/segments/seg0.ts'),
      );

      await server.stop();
      expect(server.isRunning, isFalse);
      expect(server.port, isNull);
    });
  });

  group('OfflineSyncService & SyncReport', () {
    test('SyncReport calculates totals and error flags', () {
      final ok = SyncReport(syncedChats: 2, syncedExams: 1, syncedRemedial: 3);
      expect(ok.totalSynced, 6);
      expect(ok.hasErrors, isFalse);
      expect(ok.isSuccess, isTrue);
      expect(ok.toMap()['totalSynced'], 6);

      final err = ok.copyWith(failedCount: 2);
      expect(err.hasErrors, isTrue);
      expect(err.isSuccess, isFalse);
    });

    test('syncPendingChatMessages and syncPendingExamSubmissions track synced vs failed items', () async {
      final dbService = DatabaseService();
      final now = DateTime.now();

      await dbService.chatDao.saveMessage(
        ChatMessage(
          id: 'msg-ok',
          roomId: 'room-ok',
          senderId: 'u-1',
          senderName: 'Ali',
          isFromMe: true,
          content: 'سلام',
          status: MessageDeliveryStatus.pending,
          createdAt: now,
        ),
      );
      await dbService.chatDao.saveMessage(
        ChatMessage(
          id: 'msg-fail',
          roomId: 'room-fail',
          senderId: 'u-1',
          senderName: 'Ali',
          isFromMe: true,
          content: 'خطا',
          status: MessageDeliveryStatus.pending,
          createdAt: now.add(const Duration(seconds: 1)),
        ),
      );

      await dbService.examDao.enqueuePendingSubmission(
        'sub-ok',
        examId: 'exam-1',
        answers: const [
          {'questionId': 'q1', 'answer': 'a'},
        ],
      );
      await dbService.examDao.enqueuePendingSubmission(
        'sub-fail',
        examId: 'exam-2',
        answers: const [
          {'questionId': 'q2', 'answer': 'b'},
        ],
      );

      final fakeComments = _FakeCommentsApi(failTargetIds: {'room-fail'});
      final fakeExams = _FakeExamsApi(failExamIds: {'exam-2'});
      final apiService = ApiService.forTesting(
        customCommentsApi: fakeComments,
        customExamsApi: fakeExams,
      );

      final syncService = OfflineSyncService(
        apiService: apiService,
        dbService: dbService,
      );

      final syncedChats = await syncService.syncPendingChatMessages();
      expect(syncedChats, 1);
      expect(fakeComments.postedContents, ['سلام']);
      expect(
        (await dbService.chatDao.getMessage('msg-ok'))?.status,
        MessageDeliveryStatus.sent,
      );
      expect(
        (await dbService.chatDao.getMessage('msg-fail'))?.status,
        MessageDeliveryStatus.pending,
      );

      final syncedExams = await syncService.syncPendingExamSubmissions();
      expect(syncedExams, 1);
      expect(fakeExams.submittedExamIds, ['exam-1']);
      final stillPending = await dbService.examDao.getPendingSubmissions();
      expect(stillPending.map((e) => e.id), ['sub-fail']);
    });
  });

  group('WakeWordMatcher', () {
    test(
      'normalizePersian normalizes Arabic letters, diacritics, and ZWNJ',
      () {
        expect(
          WakeWordMatcher.normalizePersian('جَهَتْ بيدار\u200cشو! كجا؟'),
          'جهت بیدار شو کجا',
        );
      },
    );

    test('match recognizes full Persian wake word, jahat, and rejects unrelated speech', () {
      final full = WakeWordMatcher.match('سلام جهت بیدار شو سوال ریاضی دارم');
      expect(full.isMatched, isTrue);
      expect(full.matchedPhrase, contains('جهت'));
      expect(full.remainderText, 'سوال ریاضی دارم');

      final english = WakeWordMatcher.match('hey jahat help me');
      expect(english.isMatched, isTrue);
      expect(english.matchedPhrase, 'jahat');
      expect(english.remainderText, 'help me');

      final none = WakeWordMatcher.match('امروز هوا خوب است');
      expect(none.isMatched, isFalse);
      expect(WakeWordMatcher.isWakeWord('امروز هوا خوب است'), isFalse);
    });
  });
}
