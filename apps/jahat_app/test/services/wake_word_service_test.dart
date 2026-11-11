import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/services/voice/wake_word_matcher.dart';
import 'package:jahat/services/voice/wake_word_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('WakeWordService & Notifier Tests', () {
    test('Initial state is disabled and not listening', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);

      final state = container.read(wakeWordProvider);
      expect(state.isEnabled, isFalse);
      expect(state.isListening, isFalse);
      expect(state.isTriggered, isFalse);
    });

    test('setEnabled updates isEnabled state', () async {
      final container = ProviderContainer();
      addTearDown(container.dispose);

      final notifier = container.read(wakeWordProvider.notifier);
      await notifier.setEnabled(true);

      expect(container.read(wakeWordProvider).isEnabled, isTrue);

      await notifier.setEnabled(false);
      expect(container.read(wakeWordProvider).isEnabled, isFalse);
    });

    test(
      'triggerManualWake sets isTriggered and triggers mascot greeting',
      () async {
        final container = ProviderContainer();
        addTearDown(container.dispose);

        final notifier = container.read(wakeWordProvider.notifier);
        container.read(mascotControllerProvider.notifier);

        expect(
          container.read(mascotControllerProvider).currentState,
          equals(MascotState.idle),
        );

        WakeWordMatchResult? capturedEvent;
        final sub = notifier.wakeEvents.listen((event) {
          capturedEvent = event;
        });
        addTearDown(sub.cancel);

        await notifier.triggerManualWake('سوالم در مورد هندسه است');

        final state = container.read(wakeWordProvider);
        expect(state.isTriggered, isTrue);
        expect(state.lastDetectedPhrase, equals('جهت بیدار'));
        expect(state.lastPrompt, equals('سوالم در مورد هندسه است'));

        expect(
          container.read(mascotControllerProvider).currentState,
          equals(MascotState.greeting),
        );
        expect(
          container.read(mascotControllerProvider).activeBubble,
          contains('بیدارم رفیق'),
        );

        // Verify broadcast stream event
        expect(capturedEvent, isNotNull);
        expect(capturedEvent?.isMatched, isTrue);
      },
    );
  });
}
