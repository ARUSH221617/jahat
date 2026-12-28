import 'package:jahat/widgets/chat/chat_composer.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/pages/chat/chat_room_page.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _ChatFixture extends ChatNotifier {
  @override
  ChatState build() => ChatState(
    activeRoomId: 'test',
    activeRoomMessages: [
      for (final mine in [true, false])
        ChatMessage(
          id: mine ? '1' : '2',
          roomId: 'test',
          senderId: mine ? 'me' : 'peer',
          senderName: mine ? 'من' : 'دوست',
          content: mine ? 'سلام' : 'Hi',
          isFromMe: mine,
          createdAt: DateTime(2026),
        ),
    ],
  );

  @override
  Future<void> selectRoom(String roomId) async {}

  @override
  Future<void> loadRooms() async {}
}

void main() {
  testWidgets('Mic supports tap, hold to send, and slide left to cancel', (
    tester,
  ) async {
    final events = <String>[];
    final controller = TextEditingController();
    final focus = FocusNode();
    addTearDown(controller.dispose);
    addTearDown(focus.dispose);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ChatComposer(
            controller: controller,
            focusNode: focus,
            hasAttachment: false,
            fontSize: 14,
            onAttach: () {},
            onGif: () {},
            onSend: () {},
            onRecord: () => events.add('tap'),
            onHold: () => events.add('hold'),
            onRelease: (cancel) => events.add(cancel ? 'cancel' : 'send'),
          ),
        ),
      ),
    );
    final mic = find.byTooltip('ضبط صدا');
    await tester.tap(mic);
    await tester.longPress(mic);
    final gesture = await tester.startGesture(tester.getCenter(mic));
    await tester.pump(const Duration(milliseconds: 600));
    await gesture.moveBy(const Offset(-100, 0));
    await gesture.up();
    expect(events, ['tap', 'hold', 'send', 'hold', 'cancel']);
  });
  for (final width in [320.0, 1100.0]) {
    testWidgets(
      'RTL chat keeps own messages right and replies left at $width',
      (tester) async {
        SharedPreferences.setMockInitialValues({});
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = Size(width, 640);
        addTearDown(tester.view.resetDevicePixelRatio);
        addTearDown(tester.view.resetPhysicalSize);
        final chat = _ChatFixture();
        await tester.pumpWidget(
          ProviderScope(
            overrides: [chatProvider.overrideWith(() => chat)],
            child: const MaterialApp(home: ChatRoomPage(roomId: 'test')),
          ),
        );
        await tester.pump();
        expect(tester.getCenter(find.text('سلام')).dx, greaterThan(width / 2));
        expect(tester.getCenter(find.text('Hi')).dx, lessThan(width / 2));
        expect(find.byTooltip('ضبط صدا'), findsOneWidget);
        await tester.enterText(find.byType(TextField), '🙂');
        await tester.pump();
        expect(find.byTooltip('ارسال پیام'), findsOneWidget);
        await tester.enterText(find.byType(TextField), '');
        chat.setAttachment(
          const ChatAttachment(
            path: 'a.pdf',
            name: 'a.pdf',
            type: MessageType.document,
            sizeBytes: 2048,
          ),
        );
        await tester.pump();
        expect(find.text('a.pdf'), findsOneWidget);
        expect(find.byTooltip('ارسال پیام'), findsOneWidget);
        await tester.tap(find.byTooltip('پیوست'));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 400));
        for (final label in ['GIF', 'ویدیو', 'تصویر', 'فایل', 'صدا']) {
          expect(find.text(label), findsOneWidget);
        }
        expect(tester.takeException(), isNull);
      },
    );
  }
}
