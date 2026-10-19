import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/provider/offline_media_provider.dart';
import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:jahat/services/media/offline_video_manager.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

class _MockInterceptor extends Interceptor {
  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    if (options.path.endsWith('.m3u8')) {
      handler.resolve(
        Response(
          requestOptions: options,
          statusCode: 200,
          data: '#EXTM3U\n#EXTINF:6.0,\nseg1.ts\n#EXT-X-ENDLIST',
        ),
      );
    } else if (options.path.endsWith('.ts')) {
      final bytes = Uint8List.fromList([1, 2, 3]);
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
          Response(
            requestOptions: options,
            statusCode: 200,
            data: bytes,
          ),
        );
      }
    } else {
      super.onRequest(options, handler);
    }
  }
}

void main() {
  sqfliteFfiInit();

  group('OfflineMediaProvider and OfflineMediaNotifier Tests', () {
    late Database db;
    late OfflineMediaDao dao;
    late Directory tempDir;
    late OfflineVideoManager manager;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await OfflineMediaDao.createTables(db);
      dao = OfflineMediaDao(db);

      tempDir = await Directory.systemTemp.createTemp('jahat_omp_test_');

      final dio = Dio();
      dio.interceptors.add(_MockInterceptor());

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

    test('Initializes and loads offline items from DAO', () async {
      // Seed DAO with one completed and one expired lesson
      final now = DateTime.now();
      await dao.save(
        OfflineMediaModel(
          lessonId: 'lesson_active',
          courseId: 'course_1',
          assetId: 'asset_1',
          lessonTitle: 'جلسه فعال',
          courseTitle: 'دوره اول',
          durationSec: 600,
          totalBytes: 20 * 1024 * 1024,
          downloadedBytes: 20 * 1024 * 1024,
          status: OfflineMediaStatus.completed,
          localFolderPath: '/path/active',
          localPlaylistPath: '/path/active/playlist.m3u8',
          encryptedKeyHex: 'key_active',
          keyExpiresAt: now.add(const Duration(days: 7)),
          createdAt: now,
        ),
      );

      await dao.save(
        OfflineMediaModel(
          lessonId: 'lesson_expired',
          courseId: 'course_1',
          assetId: 'asset_2',
          lessonTitle: 'جلسه منقضی',
          courseTitle: 'دوره اول',
          durationSec: 800,
          totalBytes: 30 * 1024 * 1024,
          downloadedBytes: 30 * 1024 * 1024,
          status: OfflineMediaStatus.completed,
          localFolderPath: '/path/expired',
          localPlaylistPath: '/path/expired/playlist.m3u8',
          encryptedKeyHex: 'key_expired',
          keyExpiresAt: now.subtract(const Duration(days: 1)),
          createdAt: now.subtract(const Duration(days: 8)),
        ),
      );

      final container = ProviderContainer(
        overrides: [offlineVideoManagerProvider.overrideWithValue(manager)],
      );
      addTearDown(container.dispose);

      final notifier = container.read(offlineMediaProvider.notifier);
      await notifier.refreshDownloads();

      final state = container.read(offlineMediaProvider);
      expect(state.isLoading, isFalse);
      expect(state.items.length, 2);
      expect(state.totalStorageBytes, 50 * 1024 * 1024);

      // Verify helper queries on OfflineMediaState
      expect(state.isDownloaded('lesson_active'), isTrue);
      expect(state.isExpired('lesson_active'), isFalse);
      expect(state.isExpired('lesson_expired'), isTrue);
      expect(state.getProgress('lesson_active'), 1.0);
      expect(state.getItem('lesson_active')?.lessonTitle, 'جلسه فعال');
      expect(state.getItem('non_existent'), isNull);
    });

    test('Deletes offline download and refreshes provider state', () async {
      final now = DateTime.now();
      await dao.save(
        OfflineMediaModel(
          lessonId: 'lesson_del_provider',
          courseId: 'course_2',
          assetId: 'asset_del',
          lessonTitle: 'درس تست حذف',
          courseTitle: 'دوره تست',
          durationSec: 300,
          totalBytes: 10 * 1024 * 1024,
          downloadedBytes: 10 * 1024 * 1024,
          status: OfflineMediaStatus.completed,
          localFolderPath: tempDir.path,
          localPlaylistPath: '${tempDir.path}/playlist.m3u8',
          encryptedKeyHex: 'key',
          keyExpiresAt: now.add(const Duration(days: 7)),
          createdAt: now,
        ),
      );

      final container = ProviderContainer(
        overrides: [offlineVideoManagerProvider.overrideWithValue(manager)],
      );
      addTearDown(container.dispose);

      final notifier = container.read(offlineMediaProvider.notifier);
      await notifier.refreshDownloads();

      expect(container.read(offlineMediaProvider).items.length, 1);

      await notifier.deleteDownload('lesson_del_provider');

      final updatedState = container.read(offlineMediaProvider);
      expect(updatedState.items, isEmpty);
      expect(updatedState.isDownloaded('lesson_del_provider'), isFalse);
    });

    test('Reflects active download progress updates reactively', () async {
      final container = ProviderContainer(
        overrides: [offlineVideoManagerProvider.overrideWithValue(manager)],
      );
      addTearDown(container.dispose);

      // Read notifier to subscribe to progress events
      final notifier = container.read(offlineMediaProvider.notifier);

      // Simulate download progress event via manager
      await manager.enqueueLessonDownload(
        lessonId: 'lesson_stream_test',
        courseId: 'course_prog',
        lessonTitle: 'تست پیشرفت',
        courseTitle: 'دوره پیشرفت',
        hlsMasterUrl: 'https://cdn.jahatedu.ir/prog.m3u8',
        assetId: 'asset_prog',
        preloadedKeyBytes: Uint8List.fromList(List.generate(16, (i) => i)),
      );

      await notifier.refreshDownloads();

      final state = container.read(offlineMediaProvider);
      expect(state.isDownloaded('lesson_stream_test'), isTrue);
      expect(state.getProgress('lesson_stream_test'), 1.0);
    });
  });
}
