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

  group('flutter_wake_word Package Integration Tests', () {
    test(
      'KeyWordFlutterPC and FlutterWakeWord instances initialize properly',
      () {
        final detector = createKeyWordFlutterPCInstance(
          'rami_bidar',
          isSticky: true,
        );
        expect(detector.instanceId, equals('rami_bidar'));
        expect(detector.isSticky, isTrue);

        final wakeWord = FlutterWakeWord();
        expect(wakeWord.useModel, isNotNull);
      },
    );

    test(
      'WakeWordNotifier exposes and integrates flutter_wake_word detector',
      () async {
        final customDetector = createKeyWordFlutterPCInstance(
          'rami_custom',
          isSticky: true,
        );
        final container = ProviderContainer(
          overrides: [
            wakeWordProvider.overrideWith(
              () => WakeWordNotifier(flutterWakeWordDetector: customDetector),
            ),
          ],
        );
        addTearDown(container.dispose);

        final notifier = container.read(wakeWordProvider.notifier);
        expect(notifier.flutterWakeWordDetector, equals(customDetector));
        expect(
          notifier.flutterWakeWordDetector?.instanceId,
          equals('rami_custom'),
        );

        // Test pause and resume methods
        await notifier.pauseListening();
        expect(container.read(wakeWordProvider).isPaused, isTrue);

        notifier.resumeListening();
        expect(container.read(wakeWordProvider).isPaused, isFalse);

        // Test TTS active coordination
        notifier.setTtsActive(true);
        notifier.setTtsActive(false);

        // Trigger wake word
        await notifier.triggerManualWake('جهت بیدار');
        expect(container.read(wakeWordProvider).isTriggered, isTrue);
        expect(
          container.read(mascotControllerProvider).currentState,
          equals(MascotState.greeting),
        );
      },
    );
  });
}
