import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/models/agent_event.dart';
import 'package:jahat/provider/pet_agent_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/roadmap/global_pet_agent_overlay.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';

class MockApiService extends ApiService {
  int sendStreamCallCount = 0;
  List<dynamic>? lastSentMessages;

  MockApiService(Ref ref) : super(ref: ref);

  @override
  Stream<AgentEvent> sendAiTextStream(
    List<dynamic> messages, {
    String? presetId,
    String? provider,
    String? model,
    String? sessionId,
    int? historyPage,
    int? historyLimit,
    String? systemPrompt,
    List<Map<String, dynamic>>? tools,
    CancelToken? cancelToken,
  }) async* {
    sendStreamCallCount++;
    lastSentMessages = messages;
    yield AgentEvent(
      type: AgentEventType.chunk,
      data: {'delta': 'سلام رفیق! من جهت‌یارم و کنارت هستم.'},
    );
    yield AgentEvent(
      type: AgentEventType.done,
      data: {'text': 'سلام رفیق! من جهت‌یار هستم و کنارت هستم.'},
    );
  }

  @override
  Future<Map<String, dynamic>> createAiChat({
    String? title,
    Map<String, dynamic>? metadata,
  }) async {
    return {
      'chat': {'id': 'chat_test_123', 'title': title ?? ''},
    };
  }

  @override
  Future<Map<String, dynamic>> saveAiChatTurn({
    required String sessionId,
    required String userMessage,
    required String assistantMessage,
    String? mode,
    String? mediaUrl,
    int? audioDurationSec,
    List<double>? waveformSamples,
    int? fileSizeBytes,
  }) async {
    return {'success': true};
  }
}

class FakeAuthNotifier extends ChangeNotifier implements AuthStateNotifier {
  @override
  bool get isLoggedIn => true;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _RevealedPetNotifier extends PetAgentRevealedNotifier {
  @override
  bool build() => true;
}

class _TestRouteNotifier extends CurrentRoutePathNotifier {
  final String _initial;
  _TestRouteNotifier(this._initial);
  @override
  String build() => _initial;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('Global Pet Agent Continuity & Background Recording Tests', () {
    testWidgets(
      'Pet Agent conversation and background recording persist across page navigation',
      (tester) async {
        late MockApiService capturedMockApi;
        late WidgetRef capturedRef;

        final authNotifier = FakeAuthNotifier();

        // Host app structure mimicking MaterialApp.router builder in main.dart
        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              apiServiceProvider.overrideWith((ref) {
                capturedMockApi = MockApiService(ref);
                return capturedMockApi;
              }),
              authStateProvider.overrideWith((ref) => authNotifier),
              hasGlobalPetAgentProvider.overrideWithValue(true),
              petAgentRevealedProvider.overrideWith(_RevealedPetNotifier.new),
            ],
            child: Consumer(
              builder: (context, ref, _) {
                capturedRef = ref;
                final currentRoute = ref.watch(currentRoutePathProvider);

                return MaterialApp(
                  home: Scaffold(
                    body: Stack(
                      children: [
                        // Dynamic page content based on currentRoute
                        Positioned.fill(
                          child: currentRoute == '/roadmap'
                              ? Center(
                                  key: const ValueKey('roadmap_page'),
                                  child: ElevatedButton(
                                    onPressed: () {
                                      ref
                                              .read(
                                                currentRoutePathProvider
                                                    .notifier,
                                              )
                                              .state =
                                          '/player/lesson_42';
                                    },
                                    child: const Text('برو به درس'),
                                  ),
                                )
                              : Center(
                                  key: const ValueKey('player_page'),
                                  child: Text('صفحه پلیر درس: $currentRoute'),
                                ),
                        ),

                        // Global Pet Agent Overlay sitting on top of navigator
                        const Positioned.fill(child: GlobalPetAgentOverlay()),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        );

        // Set initial route to /roadmap
        capturedRef.read(currentRoutePathProvider.notifier).state = '/roadmap';
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        // 1. Initial State on Roadmap Page (page has bottom nav bar, bottomOffset is 96.0)
        expect(find.byKey(const ValueKey('roadmap_page')), findsOneWidget);
        expect(find.byType(GlobalPetAgentOverlay), findsOneWidget);
        expect(find.byType(RoadmapPetAgent), findsOneWidget);
        expect(
          tester.widget<RoadmapPetAgent>(find.byType(RoadmapPetAgent)).bottom,
          equals(96.0),
        );
        expect(find.byType(MascotDock), findsOneWidget);
        expect(find.byType(VoiceRecorderWidget), findsNothing);

        // 2. Tapping MascotDock opens the interactive conversation sheet (not immediate mic recording)
        await tester.tap(find.byType(MascotDock));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byKey(const Key('pet_agent_text_input')), findsOneWidget);
        expect(find.byTooltip('گفتگوی صوتی'), findsOneWidget);
        expect(find.byType(VoiceRecorderWidget), findsNothing);

        // Start voice recording explicitly via the sheet's mic button
        await tester.tap(find.byTooltip('گفتگوی صوتی'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Voice recorder is active
        expect(find.byType(VoiceRecorderWidget), findsOneWidget);

        // 3. User navigates to Lesson Player while voice conversation/recording is starting!
        await tester.tap(find.text('برو به درس'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        // Verify page changed to player_page
        expect(find.byKey(const ValueKey('player_page')), findsOneWidget);
        expect(find.byKey(const ValueKey('roadmap_page')), findsNothing);

        // 4. CRITICAL VERIFICATION: Pet Agent and VoiceRecorderWidget are STILL MOUNTED!
        // The background recording and agent did NOT cancel or reset when page changed!
        // In player page (no bottom bar), bottom offset smoothly animates to 24.0!
        expect(find.byType(GlobalPetAgentOverlay), findsOneWidget);
        expect(find.byType(RoadmapPetAgent), findsOneWidget);
        expect(
          tester.widget<RoadmapPetAgent>(find.byType(RoadmapPetAgent)).bottom,
          equals(24.0),
        );
        expect(find.byType(VoiceRecorderWidget), findsOneWidget);

        // 5. Complete recording on the newly opened page
        final recorderProp = tester.widget<VoiceRecorderWidget>(
          find.byType(VoiceRecorderWidget),
        );
        recorderProp.onRecordingComplete('dummy_audio_page1.m4a');

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        // The Mini Light Pill with the AI response is displayed on player_page
        expect(find.text('جهت‌یار'), findsOneWidget);
        expect(find.textContaining('من جهت‌یار هستم'), findsWidgets);
        expect(find.byTooltip('مشاهده تاریخچه گفتگو'), findsOneWidget);

        // 6. Expand history on player_page
        await tester.tap(find.byTooltip('مشاهده تاریخچه گفتگو'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        // Turn 1 is visible in full history with text input & mic button
        expect(find.byKey(const Key('pet_agent_text_input')), findsOneWidget);
        expect(find.byTooltip('گفتگوی صوتی'), findsOneWidget);
        expect(find.text('یک مثال بزن'), findsOneWidget);

        // 7. Send follow-up prompt on player_page
        await tester.tap(find.text('یک مثال بزن'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        // Verify API was called with continuous multi-turn history preserved
        expect(capturedMockApi.sendStreamCallCount, equals(2));
        expect(
          capturedMockApi.lastSentMessages!.any(
            (m) => m['role'] == 'assistant',
          ),
          isTrue,
        );

        // 8. Navigate to a Chat Room (/chat/room_test_101)
        // Verify Hodhod moves smoothly up to 132.0, completely above input bar & attachment menu!
        capturedRef.read(currentRoutePathProvider.notifier).state =
            '/chat/room_test_101';
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        expect(
          tester.widget<RoadmapPetAgent>(find.byType(RoadmapPetAgent)).bottom,
          equals(132.0),
        );

        // 9. Navigate back to roadmap and verify conversation is STILL preserved!
        capturedRef.read(currentRoutePathProvider.notifier).state = '/roadmap';
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        expect(find.byKey(const ValueKey('roadmap_page')), findsOneWidget);
        expect(
          tester.widget<RoadmapPetAgent>(find.byType(RoadmapPetAgent)).bottom,
          equals(96.0),
        );
        // The exact same conversation popup stays open with the history
        expect(find.text('یک مثال بزن'), findsWidgets);
        expect(find.byTooltip('بستن'), findsOneWidget);
      },
    );

    testWidgets(
      'GlobalPetAgentOverlay builds without Material widget ancestor above it (MaterialApp.builder pattern)',
      (tester) async {
        late MockApiService capturedMockApi;
        final authNotifier = FakeAuthNotifier();

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              apiServiceProvider.overrideWith((ref) {
                capturedMockApi = MockApiService(ref);
                return capturedMockApi;
              }),
              authStateProvider.overrideWith((ref) => authNotifier),
              hasGlobalPetAgentProvider.overrideWithValue(true),
              petAgentRevealedProvider.overrideWith(_RevealedPetNotifier.new),
              currentRoutePathProvider.overrideWith(
                () => _TestRouteNotifier('/dashboard'),
              ),
            ],
            child: MaterialApp(
              builder: (context, child) {
                return Stack(
                  children: [
                    child ?? const SizedBox.shrink(),
                    const Positioned.fill(child: GlobalPetAgentOverlay()),
                  ],
                );
              },
              home: const SizedBox(),
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        // MascotDock renders without any No Material widget found error
        expect(find.byType(GlobalPetAgentOverlay), findsOneWidget);
        expect(find.byType(RoadmapPetAgent), findsOneWidget);
        expect(find.byType(MascotDock), findsOneWidget);

        // Tap MascotDock to open conversation sheet cleanly, then tap mic to start voice recording
        await tester.tap(find.byType(MascotDock));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byKey(const Key('pet_agent_text_input')), findsOneWidget);
        await tester.tap(find.byTooltip('گفتگوی صوتی'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byType(VoiceRecorderWidget), findsOneWidget);

        // Complete recording turn to show collapsed pill with mic InkWell and IconButtons
        final widgetProp = tester.widget<VoiceRecorderWidget>(
          find.byType(VoiceRecorderWidget),
        );
        widgetProp.onRecordingComplete('dummy_audio.m4a');

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Collapsed pill is visible with mic InkWell and history expand IconButton
        expect(find.byIcon(Icons.mic_rounded), findsOneWidget);
        expect(find.byTooltip('مشاهده تاریخچه گفتگو'), findsOneWidget);

        // Tap mic InkWell to test that InkWell works without No Material widget found error
        await tester.tap(find.byIcon(Icons.mic_rounded));
        await tester.pump();
      },
    );
  });
}
