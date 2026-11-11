import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:jahat/services/media/local_media_server.dart';
import 'package:jahat/utils/env.dart';
import 'package:jahat/utils/xor_cipher.dart';
import 'package:path/path.dart' as p;
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

void main() {
  sqfliteFfiInit();

  group('LocalMediaServer Tests', () {
    late Database db;
    late OfflineMediaDao dao;
    late LocalMediaServer server;
    late Directory tempDir;
    late Dio client;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await OfflineMediaDao.createTables(db);
      dao = OfflineMediaDao(db);

      server = LocalMediaServer(offlineMediaDao: dao);
      tempDir = await Directory.systemTemp.createTemp('jahat_media_test_');
      client = Dio();
    });

    tearDown(() async {
      await server.stop();
      await db.close();
      if (await tempDir.exists()) {
        await tempDir.delete(recursive: true);
      }
    });

    test('Starts ephemeral loopback server on dynamic port and stops cleanly', () async {
      expect(server.isRunning, isFalse);
      expect(server.port, isNull);

      final port = await server.start();
      expect(port, greaterThan(0));
      expect(server.isRunning, isTrue);
      expect(server.port, port);

      final url = server.getPlaybackUrl('lesson_abc');
      expect(
        url,
        'http://127.0.0.1:$port/offline/lesson_abc/playlist.m3u8?st=${server.sessionToken}',
      );

      await server.stop();
      expect(server.isRunning, isFalse);
      expect(server.port, isNull);
    });

    test('Rewrites HLS playlist tags, key URI, and segment URLs dynamically', () async {
      final port = await server.start();

      // Create dummy playlist file
      final playlistFile = File(p.join(tempDir.path, 'playlist.m3u8'));
      const originalPlaylist = '''
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:0
#EXT-X-KEY:METHOD=AES-128,URI="https://api.jahatedu.ir/api/v1/media/key?assetId=asset_123",IV=0x00000000000000000000000000000001
#EXTINF:6.0,
chunk-000.ts
#EXTINF:6.0,
chunk-001.ts
#EXT-X-ENDLIST
''';
      await playlistFile.writeAsString(originalPlaylist);

      final model = OfflineMediaModel(
        lessonId: 'lesson_test',
        courseId: 'course_1',
        assetId: 'asset_123',
        lessonTitle: 'جلسه اول',
        courseTitle: 'فیزیک جامع',
        durationSec: 120,
        totalBytes: 1024,
        downloadedBytes: 1024,
        status: OfflineMediaStatus.completed,
        localFolderPath: tempDir.path,
        localPlaylistPath: playlistFile.path,
        encryptedKeyHex: 'abcdef',
        keyExpiresAt: DateTime.now().add(const Duration(days: 7)),
        createdAt: DateTime.now(),
      );
      await dao.save(model);

      final res = await client.get<String>(
        'http://127.0.0.1:$port/offline/lesson_test/playlist.m3u8?st=${server.sessionToken}',
      );

      expect(res.statusCode, 200);
      final body = res.data!;

      // Verify key URI rewrite
      expect(
        body,
        contains(
          'URI="http://127.0.0.1:$port/offline/lesson_test/key?st=${server.sessionToken}"',
        ),
      );
      // Verify segment URL rewrite
      expect(
        body,
        contains(
          'http://127.0.0.1:$port/offline/lesson_test/segments/chunk-000.ts',
        ),
      );
      expect(
        body,
        contains(
          'http://127.0.0.1:$port/offline/lesson_test/segments/chunk-001.ts',
        ),
      );
      // Verify standard tags intact
      expect(body, contains('#EXT-X-TARGETDURATION:6'));
      expect(body, contains('#EXT-X-ENDLIST'));
    });

    test('Delivers raw 16-byte AES-128 key in transient memory when license is active', () async {
      final port = await server.start();

      // Original 16-byte raw AES key
      final raw16Bytes = Uint8List.fromList([
        10,
        20,
        30,
        40,
        50,
        60,
        70,
        80,
        90,
        100,
        110,
        120,
        130,
        140,
        150,
        160,
      ]);

      final cipherKey = Env.get('XOR_CIPHER_KEY');
      final cipher = XorCipher(
        cipherKey.isNotEmpty ? cipherKey : 'jahat_secure_storage_xor_key_32c',
      );
      final encryptedBytes = cipher.encrypt(raw16Bytes);
      final encryptedHex = encryptedBytes
          .map((b) => b.toRadixString(16).padLeft(2, '0'))
          .join();

      final model = OfflineMediaModel(
        lessonId: 'lesson_key_test',
        courseId: 'course_1',
        assetId: 'asset_key_1',
        lessonTitle: 'درس کلید',
        courseTitle: 'شیمی',
        durationSec: 100,
        totalBytes: 500,
        downloadedBytes: 500,
        status: OfflineMediaStatus.completed,
        localFolderPath: tempDir.path,
        localPlaylistPath: p.join(tempDir.path, 'playlist.m3u8'),
        encryptedKeyHex: encryptedHex,
        keyExpiresAt: DateTime.now().add(const Duration(days: 7)),
        createdAt: DateTime.now(),
      );
      await dao.save(model);

      final res = await client.get<List<int>>(
        'http://127.0.0.1:$port/offline/lesson_key_test/key?st=${server.sessionToken}',
        options: Options(responseType: ResponseType.bytes),
      );

      expect(res.statusCode, 200);
      expect(
        res.headers.value('content-type'),
        contains('application/octet-stream'),
      );
      expect(res.data, isNotNull);
      expect(res.data!.length, 16);
      expect(res.data, raw16Bytes);

      // Verify that requesting without or with invalid session token returns 403
      try {
        await client.get<List<int>>(
          'http://127.0.0.1:$port/offline/lesson_key_test/key',
          options: Options(responseType: ResponseType.bytes),
        );
        fail('Expected 403 Forbidden when missing session token');
      } on DioException catch (e) {
        expect(e.response?.statusCode, 403);
      }
    });

    test('Returns 403 Forbidden when offline license is expired', () async {
      final port = await server.start();
      final pastDate = DateTime.now().subtract(const Duration(hours: 1));

      final model = OfflineMediaModel(
        lessonId: 'lesson_expired',
        courseId: 'course_1',
        assetId: 'asset_expired',
        lessonTitle: 'درس منقضی',
        courseTitle: 'هندسه',
        durationSec: 100,
        totalBytes: 500,
        downloadedBytes: 500,
        status: OfflineMediaStatus.completed,
        localFolderPath: tempDir.path,
        localPlaylistPath: p.join(tempDir.path, 'playlist.m3u8'),
        encryptedKeyHex: 'deadbeef',
        keyExpiresAt: pastDate,
        createdAt: pastDate.subtract(const Duration(days: 8)),
      );
      await dao.save(model);

      try {
        await client.get(
          'http://127.0.0.1:$port/offline/lesson_expired/key?st=${server.sessionToken}',
        );
        fail('Expected 403 Forbidden exception');
      } on DioException catch (e) {
        expect(e.response?.statusCode, 403);
        final body = e.response?.data;
        expect(body.toString(), contains('license_expired'));
      }
    });

    test('Streams media segments with full and partial content HTTP Range requests', () async {
      final port = await server.start();

      // Create a 1000-byte segment file
      final segmentData = Uint8List.fromList(
        List.generate(1000, (i) => i % 256),
      );
      final segmentFile = File(p.join(tempDir.path, 'chunk-000.ts'));
      await segmentFile.writeAsBytes(segmentData);

      final model = OfflineMediaModel(
        lessonId: 'lesson_stream_test',
        courseId: 'course_1',
        assetId: 'asset_stream',
        lessonTitle: 'درس استریم',
        courseTitle: 'ریاضی',
        durationSec: 100,
        totalBytes: 1000,
        downloadedBytes: 1000,
        status: OfflineMediaStatus.completed,
        localFolderPath: tempDir.path,
        localPlaylistPath: p.join(tempDir.path, 'playlist.m3u8'),
        encryptedKeyHex: 'abc',
        keyExpiresAt: DateTime.now().add(const Duration(days: 5)),
        createdAt: DateTime.now(),
      );
      await dao.save(model);

      // 1. Full content request
      final fullRes = await client.get<List<int>>(
        'http://127.0.0.1:$port/offline/lesson_stream_test/segments/chunk-000.ts',
        options: Options(responseType: ResponseType.bytes),
      );
      expect(fullRes.statusCode, 200);
      expect(fullRes.headers.value('content-type'), contains('video/mp2t'));
      expect(fullRes.data?.length, 1000);
      expect(fullRes.data, segmentData);

      // 2. HTTP Range Partial content request: bytes=100-299 (200 bytes)
      final rangeRes = await client.get<List<int>>(
        'http://127.0.0.1:$port/offline/lesson_stream_test/segments/chunk-000.ts',
        options: Options(
          responseType: ResponseType.bytes,
          headers: {'Range': 'bytes=100-299'},
        ),
      );
      expect(rangeRes.statusCode, 206);
      expect(rangeRes.headers.value('content-range'), 'bytes 100-299/1000');
      expect(rangeRes.data?.length, 200);
      expect(rangeRes.data, segmentData.sublist(100, 300));
    });

    test('Prevents path traversal attacks on segment endpoints', () async {
      final port = await server.start();

      final model = OfflineMediaModel(
        lessonId: 'lesson_secure',
        courseId: 'course_1',
        assetId: 'asset_sec',
        lessonTitle: 'درس امنیت',
        courseTitle: 'امنیت',
        durationSec: 100,
        totalBytes: 100,
        downloadedBytes: 100,
        status: OfflineMediaStatus.completed,
        localFolderPath: tempDir.path,
        localPlaylistPath: p.join(tempDir.path, 'playlist.m3u8'),
        encryptedKeyHex: 'abc',
        keyExpiresAt: DateTime.now().add(const Duration(days: 5)),
        createdAt: DateTime.now(),
      );
      await dao.save(model);

      try {
        await client.get(
          'http://127.0.0.1:$port/offline/lesson_secure/segments/../../secret.txt',
        );
        fail('Expected 403 or 404');
      } on DioException catch (e) {
        expect([403, 404], contains(e.response?.statusCode));
      }
    });

    test('Requires valid session token for playlist and validates CORS strictly', () async {
      final port = await server.start();

      final playlistFile = File(p.join(tempDir.path, 'playlist.m3u8'));
      await playlistFile.writeAsString(
        '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-ENDLIST',
      );

      final model = OfflineMediaModel(
        lessonId: 'lesson_cors_test',
        courseId: 'course_1',
        assetId: 'asset_sec',
        lessonTitle: 'درس امنیت',
        courseTitle: 'امنیت',
        durationSec: 100,
        totalBytes: 100,
        downloadedBytes: 100,
        status: OfflineMediaStatus.completed,
        localFolderPath: tempDir.path,
        localPlaylistPath: playlistFile.path,
        encryptedKeyHex: 'abc',
        keyExpiresAt: DateTime.now().add(const Duration(days: 5)),
        createdAt: DateTime.now(),
      );
      await dao.save(model);

      // 1. Unauthenticated playlist request returns 403
      try {
        await client.get(
          'http://127.0.0.1:$port/offline/lesson_cors_test/playlist.m3u8',
        );
        fail('Expected 403 Forbidden without session token');
      } on DioException catch (e) {
        expect(e.response?.statusCode, 403);
      }

      // 2. Untrusted origin does not get reflected in Access-Control-Allow-Origin
      final res = await client.get(
        'http://127.0.0.1:$port/offline/lesson_cors_test/playlist.m3u8?st=${server.sessionToken}',
        options: Options(headers: {'origin': 'http://localhost.attacker.com'}),
      );
      expect(
        res.headers.value('access-control-allow-origin'),
        'http://127.0.0.1',
      );

      // 3. Genuine loopback origin is accepted
      final loopbackRes = await client.get(
        'http://127.0.0.1:$port/offline/lesson_cors_test/playlist.m3u8?st=${server.sessionToken}',
        options: Options(headers: {'origin': 'http://localhost:3000'}),
      );
      expect(
        loopbackRes.headers.value('access-control-allow-origin'),
        'http://localhost:3000',
      );
    });
  });
}
