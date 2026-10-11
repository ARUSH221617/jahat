import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/services/voice/wake_word_service.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('RoadmapPetAgent Wake Word Activation Widget Tests', () {
    testWidgets(
      'Voice wake trigger automatically opens voice recorder bar on RoadmapPetAgent',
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
                      children: [RoadmapPetAgent(lessonTitle: 'هندسه تحلیلی')],
                    );
                  },
                ),
              ),
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        expect(find.byType(RoadmapPetAgent), findsOneWidget);
        expect(find.byType(MascotDock), findsOneWidget);
        // Initially voice recorder is NOT open
        expect(find.byType(VoiceRecorderWidget), findsNothing);

        // Trigger wake word hands-free
        await capturedRef
            .read(wakeWordProvider.notifier)
            .triggerManualWake('جهت بیدار');

        // Pump frames for listener reaction
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // VoiceRecorderWidget should now be mounted automatically!
        expect(find.byType(VoiceRecorderWidget), findsOneWidget);

        // Mascot bubble should show wake greeting
        final mascotState = capturedRef.read(mascotControllerProvider);
        expect(mascotState.activeBubble, isNotNull);
        expect(mascotState.activeBubble, contains('بیدارم رفیق'));
      },
    );
  });
}
