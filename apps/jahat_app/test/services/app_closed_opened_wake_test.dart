import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/services/voice/app_lifecycle_tracker.dart';
import 'package:jahat/services/voice/wake_word_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('Opened vs Closed Wake Routing Tests', () {
    test('When app is OPENED (foreground), wake word targets /roadmap to focus on pet agent', () async {
      AppLifecycleTracker.instance.setForegroundForTesting(true);

      final container = ProviderContainer();
      addTearDown(container.dispose);

      final notifier = container.read(wakeWordProvider.notifier);

      await notifier.triggerManualWake('جهت بیدار');

      final state = container.read(wakeWordProvider);
      expect(state.isTriggered, isTrue);
      expect(state.lastNavigationTarget, equals('/roadmap'));
      expect(
        container.read(mascotControllerProvider).currentState,
        equals(MascotState.greeting),
      );
    });

    test('When app is CLOSED / in background, wake word targets /voice-overlay and does NOT open main app', () async {
      AppLifecycleTracker.instance.setForegroundForTesting(false);

      final container = ProviderContainer();
      addTearDown(container.dispose);

      final notifier = container.read(wakeWordProvider.notifier);

      await notifier.triggerManualWake('جهت بیدار');

      final state = container.read(wakeWordProvider);
      expect(state.isTriggered, isTrue);
      expect(state.lastNavigationTarget, equals('/voice-overlay'));
      expect(
        container.read(mascotControllerProvider).currentState,
        equals(MascotState.greeting),
      );
    });
  });
}
