import 'dart:async' show unawaited;
import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A service that provides authentication-related functionality with secure storage.
class AuthService {
  static const _authTokenKey = 'authToken';
  static const _secureTokenKey = 'auth_token';

  static FlutterSecureStorage _secureStorage = const FlutterSecureStorage();

  /// Allows replacing the secure storage instance in tests.
  static void setSecureStorageForTesting(FlutterSecureStorage storage) {
    _secureStorage = storage;
  }

  /// Stores the authentication token in platform secure storage.
  static Future<void> storeToken(String token) async {
    try {
      await _secureStorage.write(key: _secureTokenKey, value: token);
    } catch (e) {
      AppLogger.log.w(
        '[AuthService] Error writing token to secure storage: $e',
      );
    }

    // Clean up any legacy plaintext token from SQLite
    try {
      await DatabaseService().database;
      await DatabaseService().settingDao.deleteSetting(_authTokenKey);
    } catch (_) {
      // Ignore SQLite deletion errors
    }
  }

  /// Retrieves the authentication token from secure storage, with a one-time migration from SQLite.
  static Future<String?> getToken() async {
    try {
      try {
        final secureToken = await _secureStorage.read(key: _secureTokenKey);
        if (secureToken != null && secureToken.isNotEmpty) {
          return secureToken;
        }
      } catch (e) {
        AppLogger.log.d('[AuthService] Secure storage read fallback: $e');
      }

      // Check legacy SQLite settings table and migrate if found
      await DatabaseService().database;
      final legacy = await DatabaseService().settingDao
          .getSetting(_authTokenKey)
          .then((val) => val?.value);

      if (legacy != null && legacy.isNotEmpty) {
        try {
          await _secureStorage.write(key: _secureTokenKey, value: legacy);
          await DatabaseService().settingDao.deleteSetting(_authTokenKey);
        } catch (_) {}
        return legacy;
      }
      return null;
    } catch (e) {
      AppLogger.log.w('[AuthService] Error retrieving token: $e');
      return null;
    }
  }

  /// Attempts to resolve the current user's ID for cache scoping.
  static Future<dynamic> getCurrentUserId() async {
    try {
      await DatabaseService().database;
      final user = await DatabaseService().userDao.getUser();
      if (user?.id != null) {
        return user!.id;
      }
    } catch (_) {
      // Ignore lookup errors and fall back to token parsing.
    }

    try {
      final token = await getToken();
      if (token == null || token.isEmpty) {
        return null;
      }

      final payload = _parseJwtPayLoad(token);
      final dynamic rawId =
          payload['id'] ?? payload['user_id'] ?? payload['sub'];
      if (rawId != null) {
        return rawId;
      }
    } catch (_) {
      // Ignore parsing errors and fall back to anonymous cache scope.
    }

    return null;
  }

  /// Checks if the authentication token has timed out.
  static Future<bool> checkTokenTimeOut() async {
    final token = await getToken();
    if (token == null || token.isEmpty) {
      return true; // Token does not exist, consider it timed out
    }

    try {
      final payload = _parseJwtPayLoad(token);
      if (payload['exp'] != null) {
        final exp = DateTime.fromMillisecondsSinceEpoch(
          ((payload['exp'] as num) * 1000).toInt(),
        );
        final isTimedOut = DateTime.now().isAfter(exp);
        if (isTimedOut) {
          await deleteToken();
        }
        return isTimedOut;
      } else {
        // If no exp claim, assume timed out for safety
        await deleteToken();
        return true;
      }
    } catch (e) {
      AppLogger.log.e('Error parsing JWT token: $e');
      // If parsing fails, assume timed out
      await deleteToken();
      return true;
    }
  }

  static Map<String, dynamic> _parseJwtPayLoad(String token) {
    final parts = token.split('.');
    if (parts.length != 3) {
      throw Exception('Invalid token');
    }

    final payload = parts[1];
    String normalized = base64Url.normalize(payload);
    final String decoded = utf8.decode(base64Url.decode(normalized));
    final dynamic rawDecoded = json.decode(decoded);
    final Map<String, dynamic> payloadMap = rawDecoded is Map<String, dynamic>
        ? rawDecoded
        : (rawDecoded is Map
              ? Map<String, dynamic>.from(rawDecoded)
              : <String, dynamic>{});
    return payloadMap;
  }

  /// Deletes the authentication token from both secure storage and SQLite.
  static Future<void> deleteToken() async {
    try {
      await _secureStorage.delete(key: _secureTokenKey);
    } catch (e) {
      AppLogger.log.w(
        '[AuthService] Error deleting token from secure storage: $e',
      );
    }
    try {
      await DatabaseService().database;
      await DatabaseService().settingDao.deleteSetting(_authTokenKey);
    } catch (_) {}
  }

  /// Checks if the user is authenticated.
  static Future<bool> isAuthenticated() async {
    final token = await getToken();
    return token != null && token.isNotEmpty;
  }

  /// Verifies the authentication token.
  static Future<bool> verifyToken({required Ref ref}) async {
    try {
      final token = await getToken();
      if (token == null || token.isEmpty) {
        unawaited(
          AppLogger.reportError('Token is null, user is not authenticated'),
        );
        return false;
      }
      final isTokenTimedOut = await checkTokenTimeOut();
      if (isTokenTimedOut) {
        unawaited(
          AppLogger.reportError(
            'Token is timed out, user is not authenticated',
          ),
        );
        await deleteToken();
        return false;
      }

      final api = ref.read(apiServiceProvider);
      await api.verifyToken();
      await ref.read(userProviderNotifier.notifier).fetchUserData();
      AppLogger.log.i('Token is valid, user is authenticated');
      return true;
    } catch (e) {
      await deleteToken();
      AppLogger.log.e('Error verifying token: $e');
      return false;
    }
  }
}
