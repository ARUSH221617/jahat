import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

void main() {
  sqfliteFfiInit();

  group('OfflineMediaDao and OfflineMediaModel Tests', () {
    late Database db;
    late OfflineMediaDao dao;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await OfflineMediaDao.createTables(db);
      dao = OfflineMediaDao(db);
    });

    tearDown(() async {
      await db.close();
    });

    test('Saves and retrieves an offline media model by lessonId', () async {
      final now = DateTime.now();
      final expiry = now.add(const Duration(days: 7));

      final model = OfflineMediaModel(
        lessonId: 'lesson_101',
        courseId: 'course_01',
        assetId: 'asset_99',
        lessonTitle: 'هندسه تحلیلی و مقاطع مخروطی',
        courseTitle: 'ریاضیات جامع کنکور',
        durationSec: 1800,
        totalBytes: 50 * 1024 * 1024,
        downloadedBytes: 10 * 1024 * 1024,
        status: OfflineMediaStatus.downloading,
        localFolderPath: '/storage/offline_media/lesson_101',
        localPlaylistPath: '/storage/offline_media/lesson_101/playlist.m3u8',
        encryptedKeyHex: 'abcdef1234567890abcdef1234567890',
        keyExpiresAt: expiry,
        createdAt: now,
      );

      await dao.save(model);

      final retrieved = await dao.getByLessonId('lesson_101');
      expect(retrieved, isNotNull);
      expect(retrieved!.lessonId, 'lesson_101');
      expect(retrieved.courseId, 'course_01');
      expect(retrieved.assetId, 'asset_99');
      expect(retrieved.lessonTitle, 'هندسه تحلیلی و مقاطع مخروطی');
      expect(retrieved.durationSec, 1800);
      expect(retrieved.status, OfflineMediaStatus.downloading);
      expect(retrieved.isExpired, isFalse);
      expect(retrieved.remainingLicenseDays, greaterThanOrEqualTo(6));
      expect(retrieved.progress, closeTo(0.2, 0.01));
    });

    test('Updates download progress and marks completed', () async {
      final now = DateTime.now();
      final model = OfflineMediaModel(
        lessonId: 'lesson_102',
        courseId: 'course_01',
        assetId: 'asset_100',
        lessonTitle: 'مشتق و کاربرد آن',
        courseTitle: 'حسابان ۲',
        durationSec: 2400,
        totalBytes: 100 * 1024 * 1024,
        downloadedBytes: 0,
        status: OfflineMediaStatus.queued,
        localFolderPath: '/storage/offline_media/lesson_102',
        localPlaylistPath: '/storage/offline_media/lesson_102/playlist.m3u8',
        encryptedKeyHex: '11223344556677889900aabbccddeeff',
        keyExpiresAt: now.add(const Duration(days: 7)),
        createdAt: now,
      );

      await dao.save(model);

      // Update progress
      await dao.updateProgress('lesson_102', 45 * 1024 * 1024);
      var updated = await dao.getByLessonId('lesson_102');
      expect(updated!.downloadedBytes, 45 * 1024 * 1024);
      expect(updated.status, OfflineMediaStatus.downloading);

      // Mark completed
      await dao.markCompleted('lesson_102', totalBytes: 100 * 1024 * 1024);
      updated = await dao.getByLessonId('lesson_102');
      expect(updated!.status, OfflineMediaStatus.completed);
      expect(updated.completedAt, isNotNull);
      expect(updated.downloadedBytes, 100 * 1024 * 1024);
    });

    test(
      'Calculates total storage usage correctly across multiple lessons',
      () async {
        final now = DateTime.now();

        final lessonA = OfflineMediaModel(
          lessonId: 'lesson_a',
          courseId: 'course_x',
          assetId: 'asset_a',
          lessonTitle: 'درس اول',
          courseTitle: 'دوره الف',
          durationSec: 600,
          totalBytes: 40 * 1024 * 1024,
          downloadedBytes: 40 * 1024 * 1024,
          status: OfflineMediaStatus.completed,
          localFolderPath: '/path/a',
          localPlaylistPath: '/path/a/playlist.m3u8',
          encryptedKeyHex: 'key_a',
          keyExpiresAt: now.add(const Duration(days: 7)),
          createdAt: now,
        );

        final lessonB = OfflineMediaModel(
          lessonId: 'lesson_b',
          courseId: 'course_x',
          assetId: 'asset_b',
          lessonTitle: 'درس دوم',
          courseTitle: 'دوره الف',
          durationSec: 900,
          totalBytes: 60 * 1024 * 1024,
          downloadedBytes: 30 * 1024 * 1024,
          status: OfflineMediaStatus.downloading,
          localFolderPath: '/path/b',
          localPlaylistPath: '/path/b/playlist.m3u8',
          encryptedKeyHex: 'key_b',
          keyExpiresAt: now.add(const Duration(days: 7)),
          createdAt: now,
        );

        await dao.save(lessonA);
        await dao.save(lessonB);

        final totalUsage = await dao.getTotalStorageUsage();
        expect(totalUsage, 70 * 1024 * 1024); // 40MB + 30MB
      },
    );

    test('Updates key and expiration on license renewal', () async {
      final pastDate = DateTime.now().subtract(const Duration(days: 2));
      final model = OfflineMediaModel(
        lessonId: 'lesson_expired',
        courseId: 'course_y',
        assetId: 'asset_y',
        lessonTitle: 'درس منقضی',
        courseTitle: 'دوره ب',
        durationSec: 1200,
        totalBytes: 20 * 1024 * 1024,
        downloadedBytes: 20 * 1024 * 1024,
        status: OfflineMediaStatus.completed,
        localFolderPath: '/path/y',
        localPlaylistPath: '/path/y/playlist.m3u8',
        encryptedKeyHex: 'old_expired_key',
        keyExpiresAt: pastDate,
        createdAt: pastDate.subtract(const Duration(days: 7)),
      );

      await dao.save(model);
      expect((await dao.getByLessonId('lesson_expired'))!.isExpired, isTrue);

      final newExpiry = DateTime.now().add(const Duration(days: 7));
      await dao.updateKey(
        'lesson_expired',
        encryptedKeyHex: 'new_refreshed_key',
        keyExpiresAt: newExpiry,
      );

      final renewed = await dao.getByLessonId('lesson_expired');
      expect(renewed!.isExpired, isFalse);
      expect(renewed.encryptedKeyHex, 'new_refreshed_key');
      expect(renewed.keyExpiresAt.day, newExpiry.day);
    });

    test('Deletes offline media record from database', () async {
      final model = OfflineMediaModel(
        lessonId: 'lesson_to_delete',
        courseId: 'course_z',
        assetId: 'asset_z',
        lessonTitle: 'درس حذفی',
        courseTitle: 'دوره ج',
        durationSec: 500,
        totalBytes: 15 * 1024 * 1024,
        downloadedBytes: 15 * 1024 * 1024,
        status: OfflineMediaStatus.completed,
        localFolderPath: '/path/z',
        localPlaylistPath: '/path/z/playlist.m3u8',
        encryptedKeyHex: 'key_z',
        keyExpiresAt: DateTime.now().add(const Duration(days: 5)),
        createdAt: DateTime.now(),
      );

      await dao.save(model);
      expect(await dao.getByLessonId('lesson_to_delete'), isNotNull);

      final deletedCount = await dao.delete('lesson_to_delete');
      expect(deletedCount, 1);
      expect(await dao.getByLessonId('lesson_to_delete'), isNull);
    });
  });
}
