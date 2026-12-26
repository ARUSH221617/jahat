import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/services/logger/crash_reporter.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _Preferences implements SharedPreferencesAsync {
  final _values = <String, String>{};

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);

  @override
  Future<String?> getString(String key) async => _values[key];

  @override
  Future<void> setString(String key, String value) async =>
      _values[key] = value;

  @override
  Future<void> remove(String key) async => _values.remove(key);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'crash capture is opt-in, private, and persisted until opt-out',
    () async {
      PackageInfo.setMockInitialValues(
        appName: 'Jahat',
        packageName: 'ir.jahat',
        version: '1.2.3',
        buildNumber: '45',
        buildSignature: '',
      );
      final prefs = _Preferences();
      final reporter = CrashReporter(preferences: prefs);
      final error = StateError('private chat contents');
      final stack = StackTrace.fromString(
        '#0 action (package:jahat/pages/example.dart:42:8)\n'
        '#1 load (file:///home/private/session.dart:1:1)',
      );

      await reporter.capture('flutter', error, stack);
      expect((await reporter.read()).enabled, isFalse);
      expect((await reporter.read()).entries, isEmpty);

      await reporter.setEnabled(true);
      await reporter.capture('flutter', error, stack);
      final reloaded = await CrashReporter(preferences: prefs).read();
      final report = reloaded.entries.single;
      expect(report['version'], '1.2.3');
      expect(report['build'], '45');
      expect(report['source'], 'flutter');
      expect(report['errorType'], 'StateError');
      expect(report['appFrames'], ['package:jahat/pages/example.dart:42:8']);
      expect(jsonEncode(report), isNot(contains('private')));

      await reporter.setEnabled(false);
      await reporter.capture('zone', error, stack);
      final disabled = await CrashReporter(preferences: prefs).read();
      expect(disabled.enabled, isFalse);
      expect(disabled.entries, isEmpty);
    },
  );
}
