import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

/// Keeps unacknowledged exit events on the device for the same attempt.
class ExamExitLog {
  ExamExitLog(this._send, {SharedPreferencesAsync? preferences})
    : _preferences = preferences ?? SharedPreferencesAsync();

  final Future<void> Function(
    String submissionId,
    String eventId,
    String occurredAt,
  )
  _send;
  final SharedPreferencesAsync _preferences;
  final _unsent = <String, String>{};
  Future<void> _writes = Future.value();

  String _prefix(String submissionId) => 'exam_exit:$submissionId:';

  Future<void> record(String submissionId) {
    final key = '${_prefix(submissionId)}${const Uuid().v4()}';
    final occurredAt = DateTime.now().toUtc().toIso8601String();
    _unsent[key] = occurredAt;
    _writes = _writes.then((_) async {
      try {
        await _preferences.setString(key, occurredAt);
      } catch (_) {
        // Keep the event in memory so it can still be sent in this session.
      }
    });
    return flush(submissionId);
  }

  Future<void> flush(String submissionId) async {
    await _writes;
    final prefix = _prefix(submissionId);
    final pending = Map.of(_unsent)
      ..removeWhere((key, _) => !key.startsWith(prefix));
    for (final key in await _preferences.getKeys()) {
      if (key.startsWith(prefix) && !pending.containsKey(key)) {
        final occurredAt = await _preferences.getString(key);
        if (occurredAt != null) pending[key] = occurredAt;
      }
    }
    for (final event in pending.entries) {
      await _send(
        submissionId,
        event.key.substring(prefix.length),
        event.value,
      );
      await _preferences.remove(event.key);
      _unsent.remove(event.key);
    }
  }
}
