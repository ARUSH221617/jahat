import 'package:jahat/models/user.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database/user_dao.dart';
import 'package:jahat/services/logger/logger.dart';

/// Timestamp-based sync policy for user profile data.
///
/// Policy summary:
/// - Compare `updated_at` from remote payload against local row.
/// - The newest timestamp wins.
/// - This policy mirrors learning progress cache merge rules in `CacheDao` so
///   profile and lesson progress conflict decisions stay consistent.
/// - If the server reports 404, remote deletion wins and local data is removed.
/// - On transport failures, keep local data and ask user to retry after reconnect.
class UserSyncService {
  final ApiService? apiService;
  final UserDao userDao;
  final Future<Map<String, dynamic>> Function()? remoteUserFetcher;

  const UserSyncService({
    this.apiService,
    required this.userDao,
    this.remoteUserFetcher,
  });

  Future<UserSyncResult> syncUser() async {
    final localUser = await userDao.getUser();

    try {
      final response =
          await (remoteUserFetcher?.call() ?? apiService!.getUserMe());
      final remoteUser = User.fromMap(response);

      final writeResult = await userDao.upsertWithTimestampPolicy(remoteUser);
      final resolvedUser = writeResult.user;

      _logStructured(
        level: _LogLevel.info,
        event: 'user_sync_completed',
        context: {
          'policy': 'timestamp_newest_wins',
          'conflict': writeResult.resolution.name,
          'local_exists': localUser != null,
          'remote_updated_at': remoteUser.updatedAt.toIso8601String(),
          'local_updated_at': localUser?.updatedAt.toIso8601String(),
        },
      );

      return UserSyncResult(
        user: resolvedUser,
        apiToken: response['token'] as String?,
        conflict: writeResult.resolution.toStatus(),
        userMessage: _messageFor(writeResult.resolution),
      );
    } on ApiException catch (e, stack) {
      if (e.statusCode == 404) {
        if (localUser?.id != null) {
          await userDao.deleteUser(localUser!.id!);
        }

        _logStructured(
          level: _LogLevel.warning,
          event: 'user_sync_remote_deleted',
          context: {
            'status': e.statusCode,
            'local_had_user': localUser != null,
          },
        );

        return const UserSyncResult(
          user: null,
          conflict: UserSyncStatus.deletedRemoteRecord,
          userMessage: 'Your account data is no longer available on the server. Please sign in again.',
        );
      }

      final shouldRetry = e.statusCode == null;
      _logStructured(
        level: _LogLevel.warning,
        event: 'user_sync_network_failed',
        context: {
          'status': e.statusCode,
          'should_retry': shouldRetry,
          'error': e.message,
        },
      );
      await AppLogger.reportError(
        e,
        stack,
        '[UserSyncService] syncUser failed',
      );

      return UserSyncResult(
        user: localUser,
        conflict: UserSyncStatus.retryAfterReconnect,
        userMessage: shouldRetry
            ? 'Could not refresh your profile right now. Showing cached data; please retry when you are back online.'
            : 'Could not refresh your profile right now. Please try again shortly.',
        shouldRetry: shouldRetry,
      );
    }
  }

  String? _messageFor(UserSyncConflict conflict) {
    switch (conflict) {
      case UserSyncConflict.staleLocalRecord:
        return null;
      case UserSyncConflict.localNewerKept:
        return 'Your local changes are newer and were kept for now.';
      case UserSyncConflict.noConflict:
        return null;
    }
  }

  void _logStructured({
    required _LogLevel level,
    required String event,
    required Map<String, Object?> context,
  }) {
    final payload = {'event': event, ...context};
    switch (level) {
      case _LogLevel.info:
        AppLogger.log.i(payload);
        break;
      case _LogLevel.warning:
        AppLogger.log.w(payload);
        break;
    }
  }
}

enum UserSyncStatus {
  noConflict,
  staleLocalRecord,
  localNewerKept,
  deletedRemoteRecord,
  retryAfterReconnect,
}

class UserSyncResult {
  final User? user;
  final UserSyncStatus conflict;
  final String? userMessage;
  final bool shouldRetry;
  final String? apiToken;

  const UserSyncResult({
    required this.user,
    required this.conflict,
    this.userMessage,
    this.shouldRetry = false,
    this.apiToken,
  });
}

extension on UserSyncConflict {
  UserSyncStatus toStatus() {
    switch (this) {
      case UserSyncConflict.noConflict:
        return UserSyncStatus.noConflict;
      case UserSyncConflict.staleLocalRecord:
        return UserSyncStatus.staleLocalRecord;
      case UserSyncConflict.localNewerKept:
        return UserSyncStatus.localNewerKept;
    }
  }
}

enum _LogLevel { info, warning }
