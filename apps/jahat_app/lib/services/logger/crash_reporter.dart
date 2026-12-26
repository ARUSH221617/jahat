import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

class CrashReports {
  const CrashReports({required this.enabled, this.entries = const []});

  final bool enabled;
  final List<Map<String, Object?>> entries;
}

/// Stores only opted-in reports. A missing key means capture is disabled.
class CrashReporter {
  CrashReporter({SharedPreferencesAsync? preferences})
    : _providedPreferences = preferences;

  static const _key = 'developer.crash_reports.v1';
  static const _capacity = 20;
  static final _appFrame = RegExp(
    r'package:jahat/[a-zA-Z0-9_./]+\.dart:\d+(?::\d+)?',
  );

  final SharedPreferencesAsync? _providedPreferences;
  late final _preferences = _providedPreferences ?? SharedPreferencesAsync();
  Future<void> _pending = Future.value();

  Future<T> _run<T>(Future<T> Function() operation) {
    final result = _pending.then((_) => operation());
    _pending = result.then<void>((_) {}, onError: (Object _, StackTrace _) {});
    return result;
  }

  Future<CrashReports> _read() async {
    final json = await _preferences.getString(_key);
    if (json == null) return const CrashReports(enabled: false);
    final entries = (jsonDecode(json) as List).cast<Map<String, Object?>>();
    return CrashReports(enabled: true, entries: entries);
  }

  Future<CrashReports> read() => _run(_read);

  Future<void> setEnabled(bool enabled) => _run(() async {
    if (!enabled) {
      await _preferences.remove(_key);
    } else if (await _preferences.getString(_key) == null) {
      await _preferences.setString(_key, '[]');
    }
  });

  Future<void> capture(String source, Object error, StackTrace? stack) {
    final timestamp = DateTime.now().toUtc().toIso8601String();
    return _run(() async {
      final reports = await _read();
      if (!reports.enabled) return;

      PackageInfo? info;
      try {
        info = await PackageInfo.fromPlatform().timeout(
          const Duration(seconds: 2),
        );
      } catch (_) {
        // A metadata failure should not prevent recording the original error.
      }
      final entry = <String, Object?>{
        'time': timestamp,
        'source': source,
        'errorType': error.runtimeType.toString(),
        'version': info?.version,
        'build': info?.buildNumber,
        'platform': kIsWeb ? 'web' : defaultTargetPlatform.name,
        'appFrames': _appFrame
            .allMatches(stack?.toString() ?? '')
            .take(10)
            .map((frame) => frame[0])
            .toList(),
      };
      await _preferences.setString(
        _key,
        jsonEncode([entry, ...reports.entries.take(_capacity - 1)]),
      );
    });
  }
}
