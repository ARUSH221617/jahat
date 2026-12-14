import 'package:material_ui/material_ui.dart';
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

    testWidgets(
      'Roadmap layout keeps MascotDock above and in front of VoiceRecorderWidget without falling behind',
      (tester) async {
        await tester.pumpWidget(
          ProviderScope(
            child: MaterialApp(
              home: MediaQuery(
                data: const MediaQueryData(
                  size: Size(400, 800),
                  padding: EdgeInsets.only(bottom: 34),
                  viewPadding: EdgeInsets.only(bottom: 34),
                ),
                child: const Scaffold(
                  extendBody: true,
                  body: Stack(children: [RoadmapPetAgent(bottom: 84)]),
                ),
              ),
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        // Tap MascotDock to open conversation sheet first
        await tester.tap(find.byType(MascotDock));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        expect(find.byKey(const Key('pet_agent_text_input')), findsOneWidget);

        // Tap explicit mic button to trigger voice recording
        await tester.tap(find.byTooltip('گفتگوی صوتی'));
        await tester.pump();
        // Wait for the full settle duration of AnimatedPositioned (240ms)
        await tester.pump(const Duration(milliseconds: 350));

        expect(find.byType(VoiceRecorderWidget), findsOneWidget);
        expect(find.byType(MascotDock), findsOneWidget);

        final voiceRecorderRect = tester.getRect(
          find.byType(VoiceRecorderWidget),
        );
        final mascotRect = tester.getRect(find.byType(MascotDock));

        // MascotDock bottom must be cleanly above the top of VoiceRecorderWidget
        // (in Flutter Y-coordinates, smaller Y means higher on screen)
        expect(
          mascotRect.bottom,
          lessThanOrEqualTo(voiceRecorderRect.top),
          reason: 'MascotDock should sit strictly above VoiceRecorderWidget without overlapping or falling behind',
        );

        // Verify Stack paint order: MascotDock is rendered after VoiceRecorderWidget (higher z-order)
        final stackFinder = find.descendant(
          of: find.byType(RoadmapPetAgent),
          matching: find.byType(Stack),
        );
        final stackWidget = tester.widget<Stack>(stackFinder.first);
        final mascotIndex = stackWidget.children.indexWhere(
          (w) => w is MascotDock,
        );
        final voiceBarIndex = stackWidget.children.indexWhere(
          (w) => w is Positioned && w.child is SafeArea,
        );
        expect(mascotIndex, greaterThan(voiceBarIndex));
      },
    );
  });
}
