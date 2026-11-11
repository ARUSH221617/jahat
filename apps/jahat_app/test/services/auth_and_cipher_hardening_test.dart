import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/setting.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database/migrations.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/utils/xor_cipher.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

class FakeFlutterSecureStorage extends FlutterSecureStorage {
  final Map<String, String> data = {};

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
      data.remove(key);
    } else {
      data[key] = value;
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
  }) async {
    return data[key];
  }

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
    data.remove(key);
  }
}

void main() {
  sqfliteFfiInit();

  group('AuthService Secure Storage & Hardening Tests', () {
    late Database db;
    late FakeFlutterSecureStorage fakeSecureStorage;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await Migrations.createTables(db);
      final dbService = DatabaseService.forTesting(db);
      DatabaseService.setMockInstance(dbService);

      fakeSecureStorage = FakeFlutterSecureStorage();
      AuthService.setSecureStorageForTesting(fakeSecureStorage);
    });

    tearDown(() async {
      await db.close();
    });

    test(
      'storeToken writes to secure storage and deletes from legacy SQLite',
      () async {
        // Put a legacy token in SQLite
        await DatabaseService().settingDao.insertSetting(
          Setting(
            key: 'authToken',
            value: 'legacy_plain_token',
            createdAt: DateTime.now(),
            updatedAt: DateTime.now(),
          ),
        );

        // Verify it was in SQLite
        final legacy = await DatabaseService().settingDao.getSetting(
          'authToken',
        );
        expect(legacy?.value, 'legacy_plain_token');

        // Store new token securely
        await AuthService.storeToken('secure_token_123');

        // Must be written to secure storage
        expect(fakeSecureStorage.data['auth_token'], 'secure_token_123');

        // Legacy token must be cleaned up from SQLite
        final cleanedLegacy = await DatabaseService().settingDao.getSetting(
          'authToken',
        );
        expect(cleanedLegacy, isNull);
      },
    );

    test(
      'getToken migrates from legacy SQLite if secure storage is empty',
      () async {
        // Legacy token in SQLite
        await DatabaseService().settingDao.insertSetting(
          Setting(
            key: 'authToken',
            value: 'migrated_jwt_token',
            createdAt: DateTime.now(),
            updatedAt: DateTime.now(),
          ),
        );

        // Secure storage is initially empty
        expect(fakeSecureStorage.data['auth_token'], isNull);

        final token = await AuthService.getToken();
        expect(token, 'migrated_jwt_token');

        // After migration, secure storage has the token
        expect(fakeSecureStorage.data['auth_token'], 'migrated_jwt_token');

        // SQLite setting is deleted
        final legacy = await DatabaseService().settingDao.getSetting(
          'authToken',
        );
        expect(legacy, isNull);
      },
    );

    test('deleteToken deletes from both secure storage and SQLite', () async {
      await AuthService.storeToken('token_to_delete');
      expect(fakeSecureStorage.data['auth_token'], 'token_to_delete');

      await AuthService.deleteToken();
      expect(fakeSecureStorage.data['auth_token'], isNull);
      expect(await AuthService.getToken(), isNull);
    });

    test(
      'checkTokenTimeOut correctly detects expired and non-expired JWTs',
      () async {
        // 1. Unexpired token
        final futureExp =
            (DateTime.now()
                .add(const Duration(hours: 2))
                .millisecondsSinceEpoch ~/
            1000);
        final payload = base64Url.encode(
          utf8.encode(jsonEncode({'exp': futureExp, 'sub': 'user_1'})),
        );
        final unexpiredJwt = 'header.$payload.signature';

        await AuthService.storeToken(unexpiredJwt);
        final isTimedOut = await AuthService.checkTokenTimeOut();
        expect(isTimedOut, isFalse);
        expect(await AuthService.getToken(), equals(unexpiredJwt));

        // 2. Expired token
        final pastExp =
            (DateTime.now()
                .subtract(const Duration(hours: 1))
                .millisecondsSinceEpoch ~/
            1000);
        final expiredPayload = base64Url.encode(
          utf8.encode(jsonEncode({'exp': pastExp, 'sub': 'user_1'})),
        );
        final expiredJwt = 'header.$expiredPayload.signature';

        await AuthService.storeToken(expiredJwt);
        final isExpired = await AuthService.checkTokenTimeOut();
        expect(isExpired, isTrue);
        // Expired token must be deleted automatically
        expect(await AuthService.getToken(), isNull);
      },
    );
  });

  group('XorCipher AES-256-GCM and Fallback Tests', () {
    test('Encrypts and decrypts with AES-256-GCM successfully', () async {
      final cipher = XorCipher('test_encryption_key_32chars_long!');
      final plainData = Uint8List.fromList(
        utf8.encode('TopSecretPayload_12345'),
      );

      final encrypted = await cipher.encryptAesGcm(plainData);
      expect(encrypted.length, greaterThan(36));
      expect(encrypted[0], 65); // 'A'
      expect(encrypted[1], 71); // 'G'
      expect(encrypted[2], 2); // Version 2

      final decrypted = await cipher.decryptAesGcm(encrypted);
      expect(utf8.decode(decrypted), equals('TopSecretPayload_12345'));
    });

    test(
      'Safely decrypts legacy XOR-encrypted files via decryptAesGcm fallback',
      () async {
        final cipher = XorCipher('jahat_secure_storage_xor_key_32c');
        final plainData = Uint8List.fromList(
          utf8.encode('LegacyCachedAssetData'),
        );

        // Encrypt with legacy sync XOR format ('XC')
        final legacyEncrypted = cipher.encrypt(plainData);
        expect(legacyEncrypted[0], 88); // 'X'
        expect(legacyEncrypted[1], 67); // 'C'
        expect(legacyEncrypted[2], 1); // Version 1

        // Decrypt using decryptAesGcm - must detect legacy format and fall back to XOR
        final decrypted = await cipher.decryptAesGcm(legacyEncrypted);
        expect(utf8.decode(decrypted), equals('LegacyCachedAssetData'));
      },
    );

    test('XorCipher singleton and initialization', () async {
      final cipher = await XorCipher.initialize(
        'test_custom_singleton_key_32c',
      );
      expect(XorCipher.instance, isNotNull);
      expect(identical(XorCipher.instance, cipher), isTrue);
    });
  });
}
