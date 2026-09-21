import 'dart:convert';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/models/setting.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A service that provides authentication-related functionality.
class AuthService {
  static const _authTokenKey = 'authToken';

  /// Stores the authentication token.
  static Future<void> storeToken(String token) async {
    await DatabaseService().database;
    await DatabaseService().settingDao.insertSetting(
          Setting(
            key: _authTokenKey,
            value: token,
            createdAt: DateTime.now(),
            updatedAt: DateTime.now(),
          ),
        );
  }

  /// Retrieves the authentication token.
  static Future<String?> getToken() async {
    try {
      await DatabaseService().database;
      return await DatabaseService()
          .settingDao
          .getSetting(_authTokenKey)
          .then((val) => val?.value);
    } catch (_) {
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
    await DatabaseService().database;
    final tokenRow = await DatabaseService().settingDao.getSetting(
          _authTokenKey,
        );
    if (tokenRow == null) {
      return true; // Token does not exist, consider it timed out
    }

    try {
      final payload = _parseJwtPayLoad(tokenRow.value);
      if (payload['exp'] != null) {
        final exp = DateTime.fromMillisecondsSinceEpoch(payload['exp'] * 1000);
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
    final Map<String, dynamic> payloadMap = json.decode(decoded);
    return payloadMap;
  }

  /// Deletes the authentication token.
  static Future<void> deleteToken() async {
    await DatabaseService().database;
    await DatabaseService().settingDao.deleteSetting(_authTokenKey);
  }

  /// Checks if the user is authenticated.
  static Future<bool> isAuthenticated() async {
    final token = await getToken();
    return token != null && token.isNotEmpty;
  }

  /// Verifies the authentication token.
  static Future<bool> verifyToken({
    required Ref ref,
  }) async {
    try {
      final token = await getToken();
      if (token == null) {
        AppLogger.reportError("Token is null, user is not authenticated");
        return false;
      }
      final isTokenTimedOut = await checkTokenTimeOut();
      if (isTokenTimedOut) {
        AppLogger.reportError("Token is timed out, user is not authenticated");
        final api = ref.read(apiServiceProvider);
        await api.verifyToken();
        await ref.read(userProviderNotifier.notifier).fetchUserData();
      }
      AppLogger.log.i("Token is valid, user is authenticated");
      return true;
    } catch (e) {
      deleteToken();
      AppLogger.log.e("Error verifying token: $e");
      AppLogger.log.e(e.toString());
      return false;
    }
  }
}
