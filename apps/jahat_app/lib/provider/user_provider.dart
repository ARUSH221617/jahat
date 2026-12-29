import 'dart:async' show unawaited;

import 'package:jahat/services/avatar_service.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/services/sync/user_sync_service.dart';
import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/user.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database_service.dart';

@immutable
class UserState {
  final User? userData;
  final String? userRole;
  final bool isLoading;
  final String? error;

  const UserState({
    this.userData,
    this.userRole,
    this.isLoading = false,
    this.error,
  });

  bool get isAdmin {
    final role = (userRole ?? userData?.role ?? '').toLowerCase();
    return role == 'admin';
  }

  UserState copyWith({
    User? userData,
    String? userRole,
    bool? isLoading,
    String? error,
  }) {
    return UserState(
      userData: userData ?? this.userData,
      userRole: userRole ?? this.userRole,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
    );
  }
}

class UserProvider extends Notifier<UserState> {
  late ApiService _apiService;
  int _avatarVersion = 0;

  @override
  UserState build() {
    _apiService = ref.watch(apiServiceProvider);
    Future.microtask(_initUser);
    return const UserState();
  }

  Future<void> _initUser() async {
    state = state.copyWith(isLoading: true);

    final localUser = await _fetchUserFromDatabase();
    if (localUser != null) {
      var resolvedUser = localUser;
      if (resolvedUser.avatar != null &&
          resolvedUser.avatar!.isNotEmpty &&
          !kIsWeb) {
        final localPath = await AvatarService().getLocalAvatarPath(
          resolvedUser.id.toString(),
        );
        if (localPath != null) {
          resolvedUser = resolvedUser.copyWith(avatar: localPath);
        } else {
          resolvedUser = await _handleAvatar(resolvedUser, bustCache: false);
        }
      }
      state = state.copyWith(
        userData: resolvedUser,
        userRole: resolvedUser.role,
        isLoading: false,
      );
      AppLogger.log.i(
        '[UserProvider] User data loaded from local DB: ${resolvedUser.name}',
      );
    } else {
      AppLogger.log.i(
        '[UserProvider] No local user found. Fetching from API...',
      );
      await fetchUserData();
    }
  }

  Future<User?> _fetchUserFromDatabase() async {
    try {
      await DatabaseService().database;
      return await DatabaseService().userDao.getUser();
    } catch (e, stack) {
      state = state.copyWith(error: e.toString());
      unawaited(
        AppLogger.reportError(
          '[UserProvider] ERROR fetching from DB: $e',
          stack,
        ),
      );
      return null;
    }
  }

  Future<void> fetchUserData() async {
    state = state.copyWith(isLoading: true, error: null);

    try {
      final token = await AuthService.getToken();
      if (token == null) {
        AppLogger.log.w(
          '[UserProvider] No token found. User is not authenticated.',
        );
        state = state.copyWith(isLoading: false);
        return;
      }

      await DatabaseService().database;
      final syncResult = await UserSyncService(
        apiService: _apiService,
        userDao: DatabaseService().userDao,
      ).syncUser();

      var user = syncResult.user;
      if (user != null &&
          user.avatar != null &&
          user.avatar!.isNotEmpty &&
          !kIsWeb) {
        user = await _handleAvatar(user, bustCache: false);
      } else if (user != null &&
          user.avatar != null &&
          user.avatar!.isNotEmpty) {
        final canonical = AvatarService().resolveCanonicalAvatarUrl(
          user.avatar,
        );
        if (canonical != null) {
          user = user.copyWith(avatar: canonical);
        }
      }

      if (user != null) {
        state = state.copyWith(userData: user, userRole: user.role);
      }

      if (syncResult.userMessage != null) {
        state = state.copyWith(error: syncResult.userMessage);
      }

      if (syncResult.apiToken != null) {
        await AuthService.storeToken(syncResult.apiToken!);
      }
    } catch (e, stack) {
      final fallback = 'Unable to refresh your profile right now.';
      final errorMessage = e.toString();
      state = state.copyWith(
        error: kDebugMode && errorMessage.isNotEmpty ? errorMessage : fallback,
      );
      unawaited(
        AppLogger.reportError(
          '[UserProvider] ERROR fetching user data from API: $e',
          stack,
        ),
      );
    } finally {
      state = state.copyWith(isLoading: false);
      AppLogger.log.i(
        '[UserProvider] User data fetched: ${state.userData?.name ?? 'No user data'}',
      );
    }
  }

  Future<User> _handleAvatar(User user, {bool bustCache = true}) async {
    var fullAvatarUrl =
        AvatarService().resolveCanonicalAvatarUrl(user.avatar) ?? user.avatar!;
    if (bustCache) {
      _avatarVersion++;
      fullAvatarUrl = AvatarService().appendCacheBuster(
        fullAvatarUrl,
        _avatarVersion,
      );
    }

    final String? localAvatarPath = await AvatarService().ensureAvatarCached(
      avatarUrl: fullAvatarUrl,
      userId: user.id.toString(),
      forceRefresh: bustCache,
    );

    if (localAvatarPath != null) {
      return user.copyWith(avatar: localAvatarPath);
    }
    return user;
  }

  void updateUserData(User updatedUser) {
    state = state.copyWith(userData: updatedUser);
  }

  /// Sends an update to `/api/v1/users/me` for editable profile fields
  /// (`name`, `mobile`, optional `otpCode`) and persists the updated user locally.
  Future<User> updateProfile({
    String? name,
    String? mobile,
    String? otpCode,
  }) async {
    final response = await _apiService.users.updateMe(
      name: name,
      mobile: mobile,
      otpCode: otpCode,
    );

    final rawUser = response['user'];
    final current = state.userData;
    User updatedUser;
    if (rawUser is Map<String, dynamic>) {
      final serverName = rawUser['name']?.toString();
      final serverMobile = rawUser['mobile']?.toString();
      if (current != null) {
        updatedUser = current.copyWith(
          name: serverName ?? name ?? current.name,
          mobile: serverMobile ?? mobile ?? current.mobile,
        );
      } else {
        updatedUser = User.fromMap(rawUser);
      }
    } else if (current != null) {
      updatedUser = current.copyWith(
        name: name ?? current.name,
        mobile: mobile ?? current.mobile,
      );
    } else {
      throw StateError('No user data available after update');
    }

    await DatabaseService().database;
    await DatabaseService().userDao.upsert(updatedUser);
    state = state.copyWith(userData: updatedUser, error: null);
    return updatedUser;
  }

  Future<void> applyUploadedAvatar(String avatarUrl) async {
    final current = state.userData;
    if (current == null) {
      return;
    }

    final canonicalAvatar = AvatarService().resolveCanonicalAvatarUrl(
      avatarUrl,
    );
    if (canonicalAvatar == null) {
      return;
    }

    User updatedUser = current.copyWith(avatar: canonicalAvatar);
    if (!kIsWeb) {
      updatedUser = await _handleAvatar(updatedUser);
    } else {
      _avatarVersion++;
      updatedUser = updatedUser.copyWith(
        avatar: AvatarService().appendCacheBuster(
          canonicalAvatar,
          _avatarVersion,
        ),
      );
    }

    await DatabaseService().database;
    await DatabaseService().userDao.upsert(updatedUser);
    state = state.copyWith(userData: updatedUser, error: null);
  }

  void clearUserData() {
    state = const UserState();
  }

  Future<void> refreshUserData() async {
    if (state.userData?.avatar != null &&
        state.userData!.avatar!.isNotEmpty &&
        !kIsWeb) {
      await AvatarService().removeLocalAvatar(state.userData!.id.toString());
    }
    await fetchUserData();
  }
}

final userProviderNotifier = NotifierProvider<UserProvider, UserState>(
  UserProvider.new,
);
