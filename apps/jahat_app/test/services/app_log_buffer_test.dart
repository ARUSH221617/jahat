import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/services/logger/app_log_buffer.dart';

void main() {
  test(
    'retains the latest diagnostics and combines search with both filters',
    () {
      final buffer = AppLogBuffer();
      addTearDown(buffer.dispose);
      for (var index = 0; index < AppLogBuffer.capacity; index++) {
        buffer.record(AppLogSource.startup, 'Phase $index');
      }
      buffer.record(
        AppLogSource.network,
        'Core API GET HTTP 503',
        level: AppLogLevel.warning,
      );

      expect(buffer.entries, hasLength(AppLogBuffer.capacity));
      expect(buffer.entries.last.message, 'Phase 1');
      final network = buffer.entries.first;
      expect(
        network.matches('http 503', AppLogLevel.warning, AppLogSource.network),
        isTrue,
      );
      expect(network.matches('http 503', AppLogLevel.error, null), isFalse);
      expect(network.matches('http 503', null, AppLogSource.startup), isFalse);
      expect(network.matches('http 200', null, null), isFalse);
    },
  );

  test('clearing removes all entries and notifies the log viewer', () async {
    final buffer = AppLogBuffer();
    addTearDown(buffer.dispose);
    buffer.record(AppLogSource.navigation, 'Opened settings');

    var updates = 0;
    buffer.addListener(() => updates++);
    buffer.clear();
    await Future<void>.microtask(() {});

    expect(buffer.entries, isEmpty);
    expect(updates, 1);
  });
}
