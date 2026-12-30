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

import 'support/fake_live_stt.dart';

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

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('RoadmapPetAgent Long Conversation Widget Tests', () {
    testWidgets(
      'Pet Agent supports long multi-turn conversation in popup voice area',
      (tester) async {
        late MockApiService capturedMockApi;

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              sttServiceProvider.overrideWithValue(FakeLiveStt()),
              apiServiceProvider.overrideWith((ref) {
                capturedMockApi = MockApiService(ref);
                return capturedMockApi;
              }),
            ],
            child: const MaterialApp(
              home: Scaffold(
                body: Stack(
                  children: [RoadmapPetAgent(lessonTitle: 'هندسه تحلیلی')],
                ),
              ),
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        // 1. Initial idle state: MascotDock visible, VoiceRecorderWidget hidden
        expect(find.byType(RoadmapPetAgent), findsOneWidget);
        expect(find.byType(MascotDock), findsOneWidget);
        expect(find.byType(VoiceRecorderWidget), findsNothing);

        // 2. Tap MascotDock to open interactive conversation sheet, then tap mic button for voice recording
        await tester.tap(find.byType(MascotDock));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byKey(const Key('pet_agent_text_input')), findsOneWidget);
        expect(find.byTooltip('گفتگوی صوتی'), findsOneWidget);
        expect(find.byType(VoiceRecorderWidget), findsNothing);

        await tester.tap(find.byTooltip('گفتگوی صوتی'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Initial voice recording bar is active
        expect(find.byType(VoiceRecorderWidget), findsOneWidget);

        expect(find.text(FakeLiveStt.partial), findsOneWidget);

        // 3. Complete recording turn 1
        await tester.tap(find.byTooltip('تکمیل ضبط'));

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        expect(capturedMockApi.lastSentMessages!.last['content'], [
          {'type': 'text', 'text': FakeLiveStt.polished},
        ]);

        // By default, the compact Mini Light Pill is shown with snippet and expand button
        expect(find.text('جهت‌یار'), findsOneWidget);
        expect(find.textContaining('من جهت‌یار هستم'), findsWidgets);
        expect(find.byTooltip('مشاهده تاریخچه گفتگو'), findsOneWidget);
        // In collapsed voice area, close button functions as new-chat
        expect(find.byTooltip('بستن'), findsOneWidget);

        // 4. Test Expand: Tap the expand button to open the full conversation history
        await tester.tap(find.byTooltip('مشاهده تاریخچه گفتگو'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        // Full expanded conversation history is now visible (badge & subtitle removed)
        expect(find.text('معلم همراه'), findsNothing);
        // In expanded box, only the close button is shown, functioning as collapse button
        expect(find.byTooltip('حالت کپسولی'), findsNothing);
        expect(find.byTooltip('بستن'), findsOneWidget);
        expect(find.byKey(const Key('pet_agent_text_input')), findsOneWidget);
        expect(find.byTooltip('ارسال پیام'), findsOneWidget);
        expect(find.byTooltip('گفتگوی صوتی'), findsOneWidget);
        expect(find.text('بیشتر توضیح بده'), findsOneWidget);
        expect(find.text('یک مثال بزن'), findsOneWidget);
        expect(find.text('گام بعدی چیه؟'), findsOneWidget);

        // 5. Test Collapse: Tap close button in expanded box to collapse back to mini light pill
        await tester.tap(find.byTooltip('بستن'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        // Returns to mini light pill
        expect(find.byTooltip('مشاهده تاریخچه گفتگو'), findsOneWidget);
        expect(find.byTooltip('بستن'), findsOneWidget);

        // 6. Test Turn 2 via Mini Light Pill mic button (or expand)
        // Expand again to test full conversation controls
        await tester.tap(find.byTooltip('مشاهده تاریخچه گفتگو'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        // Tap explicit mic button to start recording next turn
        await tester.tap(find.byTooltip('گفتگوی صوتی'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Inline VoiceRecorderWidget should now be active inside the popup with single mic button!
        expect(find.byType(VoiceRecorderWidget), findsOneWidget);
        expect(find.byTooltip('تکمیل ضبط'), findsOneWidget);

        // Complete recording turn 2
        await tester.tap(find.byTooltip('تکمیل ضبط'));

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        // Verify API was called twice with conversation history passed in
        expect(capturedMockApi.sendStreamCallCount, equals(2));
        expect(capturedMockApi.lastSentMessages, isNotNull);
        // The last payload should contain historical messages + system prompt
        expect(
          capturedMockApi.lastSentMessages!.any(
            (m) => m['role'] == 'assistant',
          ),
          isTrue,
          reason: 'Prior assistant responses must be preserved in messages history for long conversation',
        );

        // 7. Test quick prompts (expand if collapsed)
        if (find.byTooltip('مشاهده تاریخچه گفتگو').evaluate().isNotEmpty) {
          await tester.tap(find.byTooltip('مشاهده تاریخچه گفتگو'));
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 300));
        }

        // Test Quick Action Prompt Turn: Tap "یک مثال بزن"
        await tester.tap(find.text('یک مثال بزن'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        expect(capturedMockApi.sendStreamCallCount, equals(3));

        // Verify "یک مثال بزن" is in message history (expand if collapsed)
        if (find.byTooltip('مشاهده تاریخچه گفتگو').evaluate().isNotEmpty) {
          await tester.tap(find.byTooltip('مشاهده تاریخچه گفتگو'));
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 300));
        }
        expect(find.text('یک مثال بزن'), findsWidgets);

        // Collapse to mini light pill
        await tester.tap(find.byTooltip('بستن'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));

        // 8. Test Close / Reset in collapsed voice area: Close button resets and hides the voice area
        await tester.tap(find.byTooltip('بستن'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        // Conversation history is cleared and voice area is hidden, leaving only idle MascotDock
        expect(find.byType(VoiceRecorderWidget), findsNothing);
        expect(find.byType(MascotDock), findsOneWidget);
      },
    );
  });
}
