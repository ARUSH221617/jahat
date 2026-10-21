import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:jahat/services/media/offline_video_manager.dart';
import 'package:path/path.dart' as p;
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

class MockHlsInterceptor extends Interceptor {
  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    if (options.path.endsWith('.m3u8')) {
      handler.resolve(
        Response(
          requestOptions: options,
          statusCode: 200,
          data: '''#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXT-X-KEY:METHOD=AES-128,URI="https://api.jahat.ir/key"
#EXTINF:6.0,
chunk-0.ts
#EXTINF:6.0,
chunk-1.ts
#EXT-X-ENDLIST''',
        ),
      );
    } else if (options.path.contains('/media/key')) {
      handler.resolve(
        Response(
          requestOptions: options,
          statusCode: 200,
          data: Uint8List.fromList(List.generate(16, (i) => i + 1)),
        ),
      );
    } else if (options.path.endsWith('.ts')) {
      final bytes = Uint8List.fromList([1, 2, 3, 4, 5, 6, 7, 8]);
      if (options.responseType == ResponseType.stream) {
        handler.resolve(
          Response(
            requestOptions: options,
            statusCode: 200,
            data: ResponseBody.fromBytes(bytes, 200),
          ),
        );
      } else {
        handler.resolve(
          Response(requestOptions: options, statusCode: 200, data: bytes),
        );
      }
    } else {
      super.onRequest(options, handler);
    }
  }
}

void main() {
  sqfliteFfiInit();

  group('OfflineVideoManager Orchestration Tests', () {
    late Database db;
    late OfflineMediaDao dao;
    late Directory tempDir;
    late Dio dio;
    late OfflineVideoManager manager;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await OfflineMediaDao.createTables(db);
      dao = OfflineMediaDao(db);

      tempDir = await Directory.systemTemp.createTemp('jahat_ovm_test_');

      dio = Dio();
      dio.interceptors.add(MockHlsInterceptor());

      manager = OfflineVideoManager(
        offlineMediaDao: dao,
        dio: dio,
        customBaseDir: tempDir,
      );
    });

    tearDown(() async {
      await db.close();
      if (await tempDir.exists()) {
        await tempDir.delete(recursive: true);
      }
    });

    test('Downloads and persists an encrypted HLS lesson with segments and playlist', () async {
      final events = <OfflineDownloadProgressEvent>[];
      final sub = manager.watchLesson('lesson_401').listen(events.add);

      await manager.enqueueLessonDownload(
        lessonId: 'lesson_401',
        courseId: 'course_test',
        lessonTitle: 'مفهوم مشتق',
        courseTitle: 'حسابان',
        hlsMasterUrl: 'https://cdn.jahatedu.ir/videos/401/index.m3u8',
        assetId: 'asset_401',
        durationSec: 360,
        preloadedKeyBytes: Uint8List.fromList(List.generate(16, (i) => i + 5)),
      );

      // Allow microtask queue to deliver final stream events
      await Future.delayed(const Duration(milliseconds: 20));
      await sub.cancel();

      // Check DAO record
      final record = await dao.getByLessonId('lesson_401');
      expect(record, isNotNull);
      expect(record!.status, OfflineMediaStatus.completed);
      expect(record.totalBytes, 16); // 2 chunks * 8 bytes each = 16 bytes
      expect(record.downloadedBytes, 16);
      expect(record.isExpired, isFalse);

      // Check files on disk
      final playlistFile = File(record.localPlaylistPath);
      expect(await playlistFile.exists(), isTrue);

      final chunk0 = File(p.join(record.localFolderPath, 'chunk-0.ts'));
      final chunk1 = File(p.join(record.localFolderPath, 'chunk-1.ts'));
      expect(await chunk0.exists(), isTrue);
      expect(await chunk1.exists(), isTrue);
      expect(await chunk0.length(), 8);

      // Check emitted progress events
      expect(events, isNotEmpty);
      expect(events.last.status, OfflineMediaStatus.completed);
      expect(events.last.progress, 1.0);
    });

    test('Renews license key and updates expiration in database', () async {
      // Create initial completed record with old expiration
      final past = DateTime.now().subtract(const Duration(days: 1));
      final initial = OfflineMediaModel(
        lessonId: 'lesson_renew',
        courseId: 'course_test',
        assetId: 'asset_renew',
        lessonTitle: 'درس تمدیدی',
        courseTitle: 'دوره تمدیدی',
        durationSec: 100,
        totalBytes: 100,
        downloadedBytes: 100,
        status: OfflineMediaStatus.completed,
        localFolderPath: tempDir.path,
        localPlaylistPath: p.join(tempDir.path, 'playlist.m3u8'),
        encryptedKeyHex: 'abc',
        keyExpiresAt: past,
        createdAt: past,
      );
      await dao.save(initial);
      expect((await dao.getByLessonId('lesson_renew'))!.isExpired, isTrue);

      final success = await manager.renewLicense('lesson_renew');
      expect(success, isTrue);

      final renewed = await dao.getByLessonId('lesson_renew');
      expect(renewed!.isExpired, isFalse);
      expect(renewed.remainingLicenseDays, greaterThanOrEqualTo(6));
    });

    test('Resume download recovers missing segments, estimates dynamic totalBytes and marks completed', () async {
      final lessonDir = Directory(
        p.join(tempDir.path, 'offline_media', 'lesson_resume'),
      );
      await lessonDir.create(recursive: true);

      final playlistFile = File(p.join(lessonDir.path, 'playlist.m3u8'));
      await playlistFile.writeAsString('''#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXTINF:6.0,
chunk-0.ts
#EXTINF:6.0,
chunk-1.ts
#EXT-X-ENDLIST''');

      // Pre-create chunk-0.ts (already downloaded 8 bytes), chunk-1.ts is missing
      final chunk0 = File(p.join(lessonDir.path, 'chunk-0.ts'));
      await chunk0.writeAsBytes([1, 2, 3, 4, 5, 6, 7, 8]);

      final metadataFile = File(p.join(lessonDir.path, 'metadata.json'));
      await metadataFile.writeAsString('''{
        "hlsMasterUrl": "https://cdn.jahatedu.ir/videos/401/index.m3u8",
        "segmentUrls": [
          "https://cdn.jahatedu.ir/videos/401/chunk-0.ts",
          "https://cdn.jahatedu.ir/videos/401/chunk-1.ts"
        ],
        "segmentFilenames": [
          "chunk-0.ts",
          "chunk-1.ts"
        ]
      }''');

      final pausedModel = OfflineMediaModel(
        lessonId: 'lesson_resume',
        courseId: 'course_test',
        assetId: 'asset_401',
        lessonTitle: 'درس تست ادامه دانلود',
        courseTitle: 'دوره تست',
        durationSec: 120,
        totalBytes: 16,
        downloadedBytes: 8,
        status: OfflineMediaStatus.paused,
        localFolderPath: lessonDir.path,
        localPlaylistPath: playlistFile.path,
        encryptedKeyHex: 'abc123',
        keyExpiresAt: DateTime.now().add(const Duration(days: 7)),
        createdAt: DateTime.now(),
      );
      await dao.save(pausedModel);

      final events = <OfflineDownloadProgressEvent>[];
      final sub = manager.watchLesson('lesson_resume').listen(events.add);

      await manager.resumeDownload('lesson_resume');
      await Future.delayed(const Duration(milliseconds: 20));
      await sub.cancel();

      // Check missing chunk-1.ts was downloaded via .part and atomically renamed
      final chunk1 = File(p.join(lessonDir.path, 'chunk-1.ts'));
      expect(await chunk1.exists(), isTrue);
      expect(await chunk1.length(), 8);

      // Check part file cleaned up
      final partFile = File(p.join(lessonDir.path, 'chunk-1.ts.part'));
      expect(await partFile.exists(), isFalse);

      // Check DB completed
      final record = await dao.getByLessonId('lesson_resume');
      expect(record, isNotNull);
      expect(record!.status, OfflineMediaStatus.completed);
      expect(record.totalBytes, 16);
      expect(record.downloadedBytes, 16);

      // Check progress events
      expect(events, isNotEmpty);
      expect(events.last.status, OfflineMediaStatus.completed);
      expect(events.last.progress, 1.0);
    });

    test('Deletes offline media folder and removes database entry', () async {
      final lessonDir = Directory(
        p.join(tempDir.path, 'offline_media', 'lesson_del'),
      );
      await lessonDir.create(recursive: true);
      final dummyFile = File(p.join(lessonDir.path, 'dummy.ts'));
      await dummyFile.writeAsString('test');

      final item = OfflineMediaModel(
        lessonId: 'lesson_del',
        courseId: 'course_del',
        assetId: 'asset_del',
        lessonTitle: 'درس حذفی',
        courseTitle: 'دوره حذف',
        durationSec: 200,
        totalBytes: 4,
        downloadedBytes: 4,
        status: OfflineMediaStatus.completed,
        localFolderPath: lessonDir.path,
        localPlaylistPath: p.join(lessonDir.path, 'playlist.m3u8'),
        encryptedKeyHex: 'def',
        keyExpiresAt: DateTime.now().add(const Duration(days: 7)),
        createdAt: DateTime.now(),
      );
      await dao.save(item);

      await manager.deleteOfflineMedia('lesson_del');

      expect(await lessonDir.exists(), isFalse);
      expect(await dao.getByLessonId('lesson_del'), isNull);
    });
  });
}
