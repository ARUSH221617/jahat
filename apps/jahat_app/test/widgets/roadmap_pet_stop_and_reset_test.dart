import 'dart:async';

import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/models/agent_event.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';

class StreamingMockApiService extends ApiService {
  final StreamController<AgentEvent> _streamController =
      StreamController<AgentEvent>.broadcast();
  bool cancelTokenWasTriggered = false;

  StreamingMockApiService(Ref ref) : super(ref: ref);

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
  }) {
    cancelToken?.whenCancel.then((_) {
      cancelTokenWasTriggered = true;
      if (!_streamController.isClosed) {
        _streamController.close();
      }
    });

    // Emit initial chunk to verify streaming state
    Future.microtask(() {
      if (!_streamController.isClosed) {
        _streamController.add(
          AgentEvent(
            type: AgentEventType.chunk,
            data: {'delta': 'در حال نوشتن...'},
          ),
        );
      }
    });

    return _streamController.stream;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('RoadmapPetAgent Stop Button & Voice Area Reset Tests', () {
    testWidgets(
      '1. Cancel record button in VoiceRecorderWidget uses stop button (square)',
      (tester) async {
        bool onCancelCalled = false;

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: VoiceRecorderWidget(
                onRecordingComplete: (_) {},
                onCancel: () {
                  onCancelCalled = true;
                },
              ),
            ),
          ),
        );

        await tester.pump();

        // Must NOT use X (close_rounded), must use square stop button (stop_rounded)
        expect(find.byIcon(Icons.close_rounded), findsNothing);
        expect(find.byIcon(Icons.stop_rounded), findsOneWidget);

        await tester.tap(find.byIcon(Icons.stop_rounded));
        await tester.pump();

        expect(onCancelCalled, isTrue);
      },
    );

    testWidgets(
      '2. During AI streaming: stop button is shown and stops AI request; 3. When idle: close button resets and hides voice area',
      (tester) async {
        late StreamingMockApiService mockApi;

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              apiServiceProvider.overrideWith((ref) {
                mockApi = StreamingMockApiService(ref);
                return mockApi;
              }),
            ],
            child: const MaterialApp(
              home: Scaffold(
                body: Stack(children: [RoadmapPetAgent(lessonTitle: 'ریاضی')]),
              ),
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        // Open conversation sheet by tapping Mascot, then start voice recording via mic button
        await tester.tap(find.byType(MascotDock));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byKey(const Key('pet_agent_text_input')), findsOneWidget);
        expect(find.byTooltip('گفتگوی صوتی'), findsOneWidget);

        await tester.tap(find.byTooltip('گفتگوی صوتی'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Complete recording to trigger AI request
        final recorder = tester.widget<VoiceRecorderWidget>(
          find.byType(VoiceRecorderWidget),
        );
        recorder.onRecordingComplete('test_audio.m4a');

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        // AI is now streaming response:
        // Compact voice bar must display the stop button (square) instead of disabled close button
        expect(find.byIcon(Icons.stop_rounded), findsOneWidget);
        expect(find.byTooltip('توقف پاسخ'), findsOneWidget);

        // Tap the stop button to stop the AI request
        await tester.tap(find.byTooltip('توقف پاسخ'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Verify CancelToken was triggered
        expect(mockApi.cancelTokenWasTriggered, isTrue);

        // Streaming is now stopped, so the stop button switches back to close button
        expect(find.byTooltip('توقف پاسخ'), findsNothing);
        expect(find.byTooltip('بستن'), findsOneWidget);
        expect(find.byIcon(Icons.close_rounded), findsOneWidget);

        // Now test resetting: tapping close button must reset conversation and hide voice area like Hodhod
        await tester.tap(find.byTooltip('بستن'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Voice area is completely hidden, only idle MascotDock remains visible
        expect(find.byType(VoiceRecorderWidget), findsNothing);
        expect(find.byTooltip('بستن'), findsNothing);
        expect(find.byType(MascotDock), findsOneWidget);
      },
    );
  });
}
