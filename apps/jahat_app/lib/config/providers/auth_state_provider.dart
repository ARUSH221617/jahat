import 'package:jahat/services/dio/network_monitor.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/cache_service.dart';

/// Manages the authentication state of the application.
///
/// This notifier handles the user's login status, token validation, and
/// notifies listeners when the authentication state changes.
class AuthStateNotifier extends ChangeNotifier {
  bool _isLoggedIn = false;
  bool _isInitialized = false;
  bool _hasLocalDeveloperBadge = false;

  /// Creates an [AuthStateNotifier].
  ///
  /// The [initialAuthStatus] can be provided to set the initial login state.
  /// If not provided, it will be determined asynchronously.
  AuthStateNotifier({bool initialAuthStatus = false, Ref? ref}) {
    // Set initial auth status if provided (from main.dart)
    _isLoggedIn = initialAuthStatus;
    _isInitialized =
        initialAuthStatus; // If we have initial status, we're initialized

    // Only run async initialization if not already initialized
    if (!_isInitialized && ref != null) {
      _initializeAuth(ref);
    }
  }

  /// Whether the user is currently logged in.
  bool get isLoggedIn => _isLoggedIn;

  /// Access to this app session's local diagnostics.
  bool get hasLocalDeveloperBadge => _isLoggedIn && _hasLocalDeveloperBadge;

  void setLocalDeveloperBadge(bool enabled) {
    if (!_isLoggedIn || enabled == _hasLocalDeveloperBadge) return;
    _hasLocalDeveloperBadge = enabled;
    NetworkMonitor.instance.setEnabled(enabled);
    notifyListeners();
  }

  @override
  void dispose() {
    if (_hasLocalDeveloperBadge) NetworkMonitor.instance.setEnabled(false);
    super.dispose();
  }

  /// Whether the authentication state has been initialized.
  bool get isInitialized => _isInitialized;

  /// Initializes the authentication state by checking the token validity.
  Future<void> _initializeAuth(Ref ref) async {
    try {
      await _checkTokenValidity(ref);
      _isInitialized = true;
      notifyListeners();
    } catch (e) {
      AppLogger.log.e('Error during auth initialization: $e');
      _isInitialized = true;
      _updateLoginStatus(false);
    }
  }

  /// Checks the user's login status by verifying their authentication.
  Future<void> checkLoginStatus() async {
    try {
      final status = await AuthService.isAuthenticated();
      _updateLoginStatus(status);
    } catch (e) {
      AppLogger.log.e('Error checking login status: $e');
      _updateLoginStatus(false);
    }
  }

  /// Checks the validity of the authentication token.
  Future<void> _checkTokenValidity(Ref ref) async {
    try {
      final token = await AuthService.getToken();
      if (token == null) {
        _updateLoginStatus(false);
        return;
      }

      final isValid = await AuthService.verifyToken(ref: ref);
      _updateLoginStatus(isValid);

      if (!isValid) {
        await AuthService.deleteToken();
      }
    } on ApiException catch (e) {
      AppLogger.log.e('API error during token verification: $e');
      await AuthService.deleteToken();
      _updateLoginStatus(false);
    } catch (e) {
      AppLogger.log.e('Error verifying token: $e');
      _updateLoginStatus(false);
    }
  }

  /// Sets the user's status to logged in.
  void login() {
    _updateLoginStatus(true);
  }

  /// Logs the user out by deleting their token and updating the login status.
  Future<void> logout() async {
    try {
      final userId = await AuthService.getCurrentUserId();
      await AuthService.deleteToken();
      await CacheService().clearForUser(userId);
      _updateLoginStatus(false);
    } catch (e) {
      AppLogger.log.e('Error during logout: $e');
      _updateLoginStatus(false); // Ensure logged out even if error occurs
    }
  }

  /// Refreshes the authentication status by re-checking the token validity.
  Future<void> refreshAuthStatus(Ref ref) async {
    await _checkTokenValidity(ref);
  }

  /// Updates the login status and notifies listeners if the status has changed.
  ///
  /// - [status]: The new login status.
  void _updateLoginStatus(bool status) {
    if (_isLoggedIn != status) {
      _isLoggedIn = status;
      if (!status) {
        _hasLocalDeveloperBadge = false;
        NetworkMonitor.instance.setEnabled(false);
        AppLogger.diagnostics.clear();
      }
      notifyListeners();
    }
  }
}

/// A factory function to create an [AuthStateNotifier] with an initial auth status.
///
/// - [initialAuthStatus]: The initial authentication status to be set.
///
/// Returns an instance of [AuthStateNotifier].
AuthStateNotifier createAuthStateNotifier({
  bool initialAuthStatus = false,
  Ref? ref,
}) {
  return AuthStateNotifier(initialAuthStatus: initialAuthStatus, ref: ref);
}

/// A Riverpod provider for the [AuthStateNotifier].
///
/// This provider can be overridden to provide an initial authentication status.
final authStateProvider = ChangeNotifierProvider<AuthStateNotifier>((ref) {
  // Default creation without initial status
  // This will be overridden in main.dart if auth is already verified
  return AuthStateNotifier(ref: ref);
});
