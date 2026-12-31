import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database/exam_dao.dart';
import 'package:jahat/services/database/migrations.dart';
import 'package:jahat/services/database/offline_media_dao.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/utils/xor_cipher.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

class _FakeSecureStorage extends Fake implements FlutterSecureStorage {
  final Map<String, String> store = {};

  @override
  Future<void> write({
    required String key,
    required String? value,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    if (value == null) {
      store.remove(key);
    } else {
      store[key] = value;
    }
  }

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async => store[key];

  @override
  Future<void> delete({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    store.remove(key);
  }
}

String _makeJwt(Map<String, dynamic> payload) {
  final header = base64Url.encode(utf8.encode('{"alg":"HS256","typ":"JWT"}'));
  final body = base64Url.encode(utf8.encode(jsonEncode(payload)));
  return '$header.$body.sig';
}

void main() {
  late Database db;
  late _FakeSecureStorage fakeStorage;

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
        },
      ),
    );
    DatabaseService.setMockInstance(DatabaseService.forTesting(db));
    fakeStorage = _FakeSecureStorage();
    AuthService.setSecureStorageForTesting(fakeStorage);
  });

  tearDown(() async {
    await db.close();
  });

  group('AuthService', () {
    test('stores, reads, checks authentication, and deletes token', () async {
      expect(await AuthService.isAuthenticated(), isFalse);
      expect(await AuthService.getToken(), isNull);

      const token = 'header.payload.sig';
      await AuthService.storeToken(token);

      expect(await AuthService.isAuthenticated(), isTrue);
      expect(await AuthService.getToken(), token);
      expect(fakeStorage.store['auth_token'], token);

      await AuthService.deleteToken();
      expect(await AuthService.isAuthenticated(), isFalse);
      expect(await AuthService.getToken(), isNull);
    });

    test('checkTokenTimeOut validates future, expired, missing exp, and malformed JWT', () async {
      expect(await AuthService.checkTokenTimeOut(), isTrue);

      final futureExp =
          DateTime.now().add(const Duration(hours: 2)).millisecondsSinceEpoch ~/
          1000;
      await AuthService.storeToken(
        _makeJwt({'sub': 'user-42', 'exp': futureExp}),
      );
      expect(await AuthService.checkTokenTimeOut(), isFalse);
      expect(await AuthService.getCurrentUserId(), 'user-42');

      final pastExp =
          DateTime.now()
              .subtract(const Duration(minutes: 10))
              .millisecondsSinceEpoch ~/
          1000;
      await AuthService.storeToken(
        _makeJwt({'sub': 'user-42', 'exp': pastExp}),
      );
      expect(await AuthService.checkTokenTimeOut(), isTrue);
      expect(await AuthService.getToken(), isNull);

      await AuthService.storeToken(_makeJwt({'sub': 'user-42'}));
      expect(await AuthService.checkTokenTimeOut(), isTrue);
      expect(await AuthService.getToken(), isNull);

      await AuthService.storeToken('not-a-jwt');
      expect(await AuthService.checkTokenTimeOut(), isTrue);
      expect(await AuthService.getToken(), isNull);
    });
  });

  group('XorCipher', () {
    test(
      'legacy XOR encrypt/decrypt roundtrips and detects length tampering',
      () {
        final cipher = XorCipher('test_secret_key_at_least_16_chars');
        final plain = Uint8List.fromList(
          utf8.encode('Jahat educational payload'),
        );

        final encrypted = cipher.encrypt(plain);
        expect(encrypted[0], 88); // 'X'
        expect(encrypted[1], 67); // 'C'
        expect(cipher.decrypt(encrypted), equals(plain));

        // Tamper with expected length byte in header.
        final tampered = Uint8List.fromList(encrypted);
        tampered[7] = (tampered[7] + 1) & 0xFF;
        expect(() => cipher.decrypt(tampered), throwsFormatException);
        expect(() => cipher.encrypt(Uint8List(0)), throwsArgumentError);
      },
    );

    test('AES-256-GCM encrypts with AG header, authenticates, and supports XC fallback', () async {
      final cipher = XorCipher('aes_gcm_key_material_32_bytes_ok');
      final plain = Uint8List.fromList(utf8.encode('رمزنگاری امن درس جهت'));

      final enc1 = await cipher.encryptAesGcm(plain);
      final enc2 = await cipher.encryptAesGcm(plain);

      expect(enc1[0], 65); // 'A'
      expect(enc1[1], 71); // 'G'
      expect(enc1, isNot(equals(enc2))); // Random nonces differ

      expect(await cipher.decryptAesGcm(enc1), equals(plain));
      expect(await cipher.decryptAesGcm(enc2), equals(plain));

      // Legacy 'XC' ciphertext transparently decrypted via fallback.
      final legacy = cipher.encrypt(plain);
      expect(await cipher.decryptAesGcm(legacy), equals(plain));

      // Tampered payload fails authentication.
      final tampered = Uint8List.fromList(enc1);
      tampered[tampered.length - 1] ^= 0xFF;
      await expectLater(
        () => cipher.decryptAesGcm(tampered),
        throwsA(anything),
      );
    });

    test('encodeFileName and decodeFileName safely handle reserved and special names', () {
      final cipher = XorCipher('filename_cipher_key_16_chars');

      for (final unsafe in [
        'CON',
        'NUL.txt',
        '../etc/passwd',
        'folder/sub:file*name?.png',
        'فایل_فارسی.jpg',
      ]) {
        final encoded = cipher.encodeFileName(unsafe);
        expect(encoded.startsWith('b64_'), isTrue);
        expect(cipher.decodeFileName(encoded), unsafe);
      }

      final safe = cipher.encodeFileName('lesson_cover_101');
      expect(safe, 'lesson_cover_101');
      expect(cipher.decodeFileName(safe), 'lesson_cover_101');
    });

    test(
      'saves, verifies, loads, and deletes encrypted files in custom directory',
      () async {
        final tempDir = Directory.systemTemp.createTempSync(
          'jahat_cipher_test_',
        );
        addTearDown(() => tempDir.deleteSync(recursive: true));

        final cipher = XorCipher('disk_storage_key_16_chars_min');
        final bytes = Uint8List.fromList([1, 2, 3, 4, 5, 42, 99]);

        final saved = await cipher.saveEncryptedImage(
          bytes,
          'courses/math:01.png',
          customPath: tempDir.path,
        );
        expect(await saved.exists(), isTrue);
        expect(
          await cipher.verifyEncryptedFile(
            'courses/math:01.png',
            customPath: tempDir.path,
          ),
          isTrue,
        );

        final loaded = await cipher.loadDecryptedImage(
          'courses/math:01.png',
          customPath: tempDir.path,
        );
        expect(loaded, equals(bytes));

        final deleted = await cipher.deleteEncryptedImage(
          'courses/math:01.png',
          customPath: tempDir.path,
        );
        expect(deleted, isTrue);
        expect(
          await cipher.encryptedImageExists(
            'courses/math:01.png',
            customPath: tempDir.path,
          ),
          isFalse,
        );
      },
    );
  });
}
