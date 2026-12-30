import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/services/exam_exit_log.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test(
    'reopening an attempt sends the same saved exit after a network failure',
    () async {
      final preferences = _MemoryPreferences();
      final firstLog = ExamExitLog((_, _, _) async {
        throw StateError('Offline');
      }, preferences: preferences);
      await expectLater(firstLog.record('attempt'), throwsStateError);
      final saved = preferences.values.entries.single;
      final sent = <(String, String, String)>[];
      final reopenedLog = ExamExitLog((attempt, eventId, occurredAt) async {
        sent.add((attempt, eventId, occurredAt));
      }, preferences: preferences);

      await reopenedLog.flush('other-attempt');
      expect(sent, isEmpty);
      await reopenedLog.flush('attempt');
      expect(sent.single, ('attempt', saved.key.split(':').last, saved.value));
      expect(DateTime.parse(sent.single.$3).isUtc, isTrue);
      expect(preferences.values, isEmpty);
    },
  );
}

class _MemoryPreferences implements SharedPreferencesAsync {
  final values = <String, String>{};

  @override
  Future<Set<String>> getKeys({Set<String>? allowList}) async =>
      values.keys.where((key) => allowList?.contains(key) ?? true).toSet();

  @override
  Future<String?> getString(String key) async => values[key];

  @override
  Future<void> setString(String key, String value) async {
    values[key] = value;
  }

  @override
  Future<void> remove(String key) async {
    values.remove(key);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
