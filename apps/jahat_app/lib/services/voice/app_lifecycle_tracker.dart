import 'package:flutter/widgets.dart';

/// Tracks whether the Flutter app is currently opened in foreground
/// or closed / running in background.
class AppLifecycleTracker with WidgetsBindingObserver {
  static final AppLifecycleTracker instance = AppLifecycleTracker._();
  AppLifecycleTracker._();

  bool _initialized = false;
  bool _isForeground = true;

  bool get isForeground => _isForeground;

  /// Sets foreground status manually for unit and widget tests.
  @visibleForTesting
  void setForegroundForTesting(bool value) {
    _isForeground = value;
  }

  void init() {
    if (_initialized) return;
    _initialized = true;
    WidgetsBinding.instance.addObserver(this);
    final state = WidgetsBinding.instance.lifecycleState;
    _isForeground = state == null || state == AppLifecycleState.resumed;
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _isForeground = (state == AppLifecycleState.resumed);
  }

  void dispose() {
    if (_initialized) {
      WidgetsBinding.instance.removeObserver(this);
      _initialized = false;
    }
  }
}
