import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/services/voice/wake_word_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('Windows Wake Word Disabled Check', () {
    test('Verifies Windows platform disables background listening', () async {
      expect(Platform.isWindows, isTrue);

      final container = ProviderContainer();
      addTearDown(container.dispose);

      final notifier = container.read(wakeWordProvider.notifier);
      container.read(mascotControllerProvider.notifier);

      expect(
        container.read(mascotControllerProvider).currentState,
        equals(MascotState.idle),
      );

      // Manual triggers still work safely without crashing or running SAPI
      await notifier.triggerManualWake('جهت بیدار شو');

      final state = container.read(wakeWordProvider);
      expect(state.isTriggered, isTrue);
      expect(
        container.read(mascotControllerProvider).currentState,
        equals(MascotState.greeting),
      );
    }, skip: !Platform.isWindows ? 'Only runs on Windows host' : false);

    test('wakeWordWindowsOverrideProvider explicitly disables background listening when simulated', () async {
      final container = ProviderContainer(
        overrides: [wakeWordWindowsOverrideProvider.overrideWithValue(true)],
      );
      addTearDown(container.dispose);

      final notifier = container.read(wakeWordProvider.notifier);
      expect(notifier.isWindows, isTrue);

      await notifier.setEnabled(true);
      final state = container.read(wakeWordProvider);
      expect(state.isEnabled, isTrue);
      expect(state.isListening, isFalse);
    });

    test('wakeWordTestModeProvider simulates listening mode without hardware access', () async {
      final container = ProviderContainer(
        overrides: [
          wakeWordWindowsOverrideProvider.overrideWithValue(false),
          wakeWordTestModeProvider.overrideWithValue(true),
        ],
      );
      addTearDown(container.dispose);

      final notifier = container.read(wakeWordProvider.notifier);
      expect(notifier.isWindows, isFalse);
      expect(notifier.isTestMode, isTrue);

      await notifier.setEnabled(true);
      final state = container.read(wakeWordProvider);
      expect(state.isEnabled, isTrue);
      expect(state.isListening, isTrue);
    });
  });
}
