import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/config/routes/app_routes.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/mascot/mascot_view.dart';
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
        expect(find.byIcon(Icons.close_rounded), findsOneWidget);
        expect(find.byIcon(Icons.check_rounded), findsOneWidget);

        await tester.tap(find.byIcon(Icons.close_rounded));
        await tester.pump();
        expect(cancelled, isTrue);
        expect(completed, isFalse);
      },
    );
  });
}
