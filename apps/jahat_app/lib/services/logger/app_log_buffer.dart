import 'dart:async';
import 'dart:collection';

import 'package:flutter/foundation.dart';

enum AppLogLevel { info, warning, error }

enum AppLogSource { startup, navigation, network, sync, runtime }

class AppLogEntry {
  const AppLogEntry(this.time, this.level, this.source, this.message);

  final DateTime time;
  final AppLogLevel level;
  final AppLogSource source;
  final String message;

  Map<String, String> toJson() => {
    'time': time.toUtc().toIso8601String(),
    'level': level.name,
    'source': source.name,
    'message': message,
  };

  bool matches(String query, AppLogLevel? level, AppLogSource? source) {
    return (level == null || this.level == level) &&
        (source == null || this.source == source) &&
        '${time.toIso8601String()} ${this.level.name} '
                '${this.source.name} $message'
            .toLowerCase()
            .contains(query);
  }
}

/// Recent, device-local diagnostics. Callers supply only safe metadata.
class AppLogBuffer extends ChangeNotifier {
  static const capacity = 500;

  final _entries = Queue<AppLogEntry>();
  bool _notificationPending = false;

  List<AppLogEntry> get entries => _entries.toList(growable: false);

  void record(
    AppLogSource source,
    String message, {
    AppLogLevel level = AppLogLevel.info,
  }) {
    _entries.addFirst(AppLogEntry(DateTime.now(), level, source, message));
    if (_entries.length > capacity) _entries.removeLast();
    _notifyAfterCurrentWork();
  }

  void clear() {
    _entries.clear();
    _notifyAfterCurrentWork();
  }

  void _notifyAfterCurrentWork() {
    if (_notificationPending || !hasListeners) return;
    _notificationPending = true;
    // Errors can be reported during a widget build.
    scheduleMicrotask(() {
      _notificationPending = false;
      if (hasListeners) notifyListeners();
    });
  }
}
