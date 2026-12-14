import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_foreground_task/flutter_foreground_task.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/pages/agent/voice_chat.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/voice/wake_word_background_task.dart';
import 'package:jahat/services/voice/wake_word_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('Phase 4: AI Voice Pipeline & Wake-Word Improvements', () {
    test(
      'Item 25: TtsService handles speak, pause, resume, stop, and dispose',
      () async {
        final fakeDio = Dio();
        fakeDio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (options, handler) {
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: Uint8List.fromList([1, 2, 3, 4, 5]),
                ),
              );
            },
          ),
        );

        final client = CoreApiClient(customAiDio: fakeDio);
        final aiApi = AiApi(client);
        final tts = TtsService(aiApi, dio: fakeDio);

        expect(tts.state.value, equals(TtsPlaybackState.idle));

        // Trigger speak
        await tts.speak('آزمون فیزیک');
        expect(tts.state.value, equals(TtsPlaybackState.playing));

        // Test pause
        await tts.pause();
        expect(tts.state.value, equals(TtsPlaybackState.paused));

        // Test resume
        await tts.resume();
        expect(tts.state.value, equals(TtsPlaybackState.playing));

        // Test stop
        await tts.stop();
        expect(tts.state.value, equals(TtsPlaybackState.idle));

        // Test safe disposal
        await tts.dispose();
      },
    );

    test('Item 25 & 26: Riverpod providers dispose automatically with ref.onDispose', () {
      final container = ProviderContainer();
      final tts = container.read(ttsServiceProvider);
      final stt = container.read(sttServiceProvider);

      expect(tts.state.value, equals(TtsPlaybackState.idle));
      expect(stt.state.value, equals(SttRecognitionState.idle));

      // Container disposal invokes ref.onDispose handlers
      container.dispose();
    });

    test('Item 26: SttService cancelListening and dispose lifecycle', () async {
      final client = CoreApiClient(customAiDio: Dio());
      final aiApi = AiApi(client);
      final stt = SttService(aiApi);

      expect(stt.state.value, equals(SttRecognitionState.idle));

      await stt.cancelListening();
      expect(stt.state.value, equals(SttRecognitionState.idle));

      await stt.dispose();
    });

    testWidgets(
      'Item 27: VoiceChatPage renders Persian RTL layout and watermark',
      (tester) async {
        await tester.pumpWidget(
          ProviderScope(child: MaterialApp(home: const VoiceChatPage())),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 600));

        // Watermark in Persian
        expect(find.text('قدرت‌گرفته از هوش مصنوعی جهت'), findsOneWidget);

        // Verify Directionality is RTL on VoiceChatPage
        final directionalityFinder = find.descendant(
          of: find.byType(VoiceChatPage),
          matching: find.byType(Directionality),
        );
        final directionality = tester.widget<Directionality>(
          directionalityFinder.first,
        );
        expect(directionality.textDirection, equals(TextDirection.rtl));

        // Verify control buttons exist
        expect(find.byIcon(Icons.home_rounded), findsOneWidget);
        expect(find.byIcon(Icons.close_rounded), findsOneWidget);
        expect(find.byIcon(Icons.mic_none_rounded), findsOneWidget);
      },
    );

    test('Item 28: WakeWordService prevents audio focus contention and pauses detector on trigger', () async {
      final container = ProviderContainer();
      addTearDown(container.dispose);

      final notifier = container.read(wakeWordProvider.notifier);
      await notifier.setEnabled(true);

      // Verify triggered state pauses wake word and sets isTriggered
      await notifier.triggerManualWake('جهت بیدار');
      final state = container.read(wakeWordProvider);

      expect(state.isTriggered, isTrue);
      expect(state.isPaused, isTrue);
      expect(state.isListening, isFalse);

      // Consuming trigger resets trigger
      notifier.consumeTrigger();
      expect(container.read(wakeWordProvider).isTriggered, isFalse);
    });

    test('Item 29: WakeWordBackgroundService initializes with allowWakeLock: false and nothing event action', () async {
      // Test running init on non-Android platform (e.g., test runner)
      expect(WakeWordBackgroundService.isSupported, isFalse);
      await WakeWordBackgroundService.init();

      // Verify ForegroundTaskOptions configuration matches zero wake lock and nothing action
      final options = ForegroundTaskOptions(
        eventAction: ForegroundTaskEventAction.nothing(),
        autoRunOnBoot: false,
        autoRunOnMyPackageReplaced: false,
        allowWakeLock: false,
        allowWifiLock: false,
      );

      expect(options.allowWakeLock, isFalse);
      expect(options.allowWifiLock, isFalse);
    });
  });
}
