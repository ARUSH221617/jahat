import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/services/voice/wake_word_service.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('RoadmapPetAgent Mutual Exclusion & Mic Loop Prevention', () {
    testWidgets(
      'Opening pet voice bar pauses WakeWordService to avoid mic clash loop',
      (tester) async {
        late WidgetRef capturedRef;

        await tester.pumpWidget(
          ProviderScope(
            child: MaterialApp(
              home: Scaffold(
                body: Consumer(
                  builder: (context, ref, _) {
                    capturedRef = ref;
                    return const Stack(
                      children: [RoadmapPetAgent(lessonTitle: 'هندسه')],
                    );
                  },
                ),
              ),
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        final notifier = capturedRef.read(wakeWordProvider.notifier);
        await notifier.setEnabled(true);
        expect(capturedRef.read(wakeWordProvider).isPaused, isFalse);

        // Trigger wake word hands-free
        await notifier.triggerManualWake('جهت بیدار');

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Voice recorder is active
        expect(find.byType(VoiceRecorderWidget), findsOneWidget);

        // WakeWordService MUST be paused to prevent opening & closing mic loop
        expect(capturedRef.read(wakeWordProvider).isPaused, isTrue);

        // Cancel voice recording via pet mascot tap
        await tester.tap(find.byType(MascotDock));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Voice recorder closed
        expect(find.byType(VoiceRecorderWidget), findsNothing);

        // WakeWordService MUST be resumed
        expect(capturedRef.read(wakeWordProvider).isPaused, isFalse);
      },
    );
  });
}
