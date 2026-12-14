import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/config/routes/app_routes.dart';
import 'package:jahat/pages/player/interactive_player_page.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/mascot/mascot_view.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Cat Pet & Voice Chat Tests', () {
    test('routes configuration contains /voice-chat route', () {
      final voiceRoute = routes.where((r) => r.path == '/voice-chat');
      expect(voiceRoute.isNotEmpty, isTrue);
      expect(voiceRoute.first.name, equals('voice-chat'));
    });

    testWidgets('MascotDock renders cat pet without flying or mic icon', (
      tester,
    ) async {
      bool tapped = false;

      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: Scaffold(
              body: Stack(
                children: [
                  MascotDock(
                    bottom: 84,
                    startsVoiceChat: true,
                    onTap: () {
                      tapped = true;
                    },
                  ),
                ],
              ),
            ),
          ),
        ),
      );

      await tester.pump();
      expect(find.byType(MascotDock), findsOneWidget);
      expect(find.byType(MascotView), findsOneWidget);

      // Verify mic icon is NOT present
      expect(find.byIcon(Icons.mic_rounded), findsNothing);
      expect(find.byIcon(Icons.mic), findsNothing);

      await tester.tap(find.byType(MascotDock));
      await tester.pump();
      expect(tapped, isTrue);
    });

    testWidgets(
      'MascotDock with startsVoiceChat sets voice prompt when tapped without custom onTap',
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
                      children: [MascotDock(bottom: 84, startsVoiceChat: true)],
                    );
                  },
                ),
              ),
            ),
          ),
        );

        await tester.pump();
        await tester.tap(find.byType(MascotDock));
        await tester.pump();

        final state = capturedRef.read(mascotControllerProvider);
        expect(state.activeBubble, equals('در حال شروع گفتگوی صوتی...'));
      },
    );

    testWidgets(
      'Voice recorder widget renders at the bottom of roadmap stack',
      (tester) async {
        bool cancelled = false;
        bool completed = false;

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Stack(
                children: [
                  Positioned(
                    left: 16,
                    right: 16,
                    bottom: 84,
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(24),
                      child: Container(
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.8),
                          borderRadius: BorderRadius.circular(24),
                        ),
                        child: VoiceRecorderWidget(
                          onRecordingComplete: (_) {
                            completed = true;
                          },
                          onCancel: () {
                            cancelled = true;
                          },
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );

        await tester.pump();
        expect(find.byType(VoiceRecorderWidget), findsOneWidget);
        expect(find.byIcon(Icons.stop_rounded), findsOneWidget);
        expect(find.byIcon(Icons.mic_rounded), findsOneWidget);

        await tester.tap(find.byIcon(Icons.stop_rounded));
        await tester.pump();
        expect(cancelled, isTrue);
        expect(completed, isFalse);
      },
    );

    testWidgets('VoiceRecorderWidget renders attached file chip and removal', (
      tester,
    ) async {
      bool attachmentRemoved = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: VoiceRecorderWidget(
              attachedFileName: 'notes.png',
              onRemoveAttachment: () {
                attachmentRemoved = true;
              },
              onRecordingComplete: (_) {},
              onCancel: () {},
            ),
          ),
        ),
      );

      await tester.pump();
      expect(find.text('notes.png'), findsOneWidget);
      expect(find.byIcon(Icons.attach_file_rounded), findsOneWidget);

      expect(
        find.byIcon(Icons.close_rounded),
        findsOneWidget,
      ); // remove attachment
      expect(
        find.byIcon(Icons.stop_rounded),
        findsOneWidget,
      ); // cancel recording

      await tester.tap(find.byIcon(Icons.close_rounded));
      await tester.pump();
      expect(attachmentRemoved, isTrue);
    });

    testWidgets(
      'InteractivePlayerPage renders RoadmapPetAgent and opens voice recorder',
      (tester) async {
        await tester.pumpWidget(
          const ProviderScope(
            child: MaterialApp(
              home: InteractivePlayerPage(lessonId: 'lesson_42'),
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byType(RoadmapPetAgent), findsOneWidget);
        expect(find.byType(MascotDock), findsOneWidget);
        expect(find.byType(VoiceRecorderWidget), findsNothing);

        // Tap mascot dock to open interactive conversation sheet (no immediate mic recording)
        await tester.tap(find.byType(MascotDock));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byKey(const Key('pet_agent_text_input')), findsOneWidget);
        expect(find.byTooltip('گفتگوی صوتی'), findsOneWidget);
        expect(find.byType(VoiceRecorderWidget), findsNothing);

        // Tap explicit mic button inside the sheet to start voice recording
        await tester.tap(find.byTooltip('گفتگوی صوتی'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byType(VoiceRecorderWidget), findsOneWidget);

        // Cancel voice recording via close button
        await tester.tap(find.byIcon(Icons.stop_rounded));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byType(VoiceRecorderWidget), findsNothing);

        // Tap AppBar pet action icon to open voice recorder bar
        await tester.tap(find.byTooltip('گفتگو با جهت‌یار (معلم همراه)'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byType(VoiceRecorderWidget), findsOneWidget);

        // Cancel again via close button
        await tester.tap(find.byIcon(Icons.stop_rounded));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byType(VoiceRecorderWidget), findsNothing);
      },
    );
  });
}
