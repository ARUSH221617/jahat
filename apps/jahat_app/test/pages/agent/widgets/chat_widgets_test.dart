import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/pages/agent/chat.dart';
import 'package:jahat/pages/agent/widgets/chat_message_item.dart';
import 'package:jahat/pages/agent/widgets/chat_suggestions_box.dart';

void main() {
  group('Agent Chat Modular Widgets Tests', () {
    testWidgets('ChatSuggestionsBox renders chips and emits selected prompt', (
      tester,
    ) async {
      String? selectedPrompt;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ChatSuggestionsBox(
              onSuggestionSelected: (p) => selectedPrompt = p,
            ),
          ),
        ),
      );

      expect(find.text('فلش کارت'), findsOneWidget);
      expect(find.text('ترجمه متن'), findsOneWidget);

      await tester.tap(find.text('فلش کارت'));
      await tester.pump();

      expect(selectedPrompt, contains('to be'));
    });

    testWidgets('ChatMessageBubble renders user message content properly', (
      tester,
    ) async {
      final msg = ChatMessage(
        id: 'msg_1',
        content: 'سلام! چطور می‌تونم ریاضی رو بهتر یاد بگیرم؟',
        isUser: true,
        timestamp: DateTime(2026, 10, 21, 10, 30),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ChatMessageBubble(message: msg, isDesktop: false),
          ),
        ),
      );

      expect(
        find.text('سلام! چطور می‌تونم ریاضی رو بهتر یاد بگیرم؟'),
        findsOneWidget,
      );
      expect(find.text('10:30'), findsOneWidget);
    });

    testWidgets(
      'ChatMessageBubble renders AI assistant message with suggestions',
      (tester) async {
        String? tappedSuggestion;

        final msg = ChatMessage(
          id: 'msg_2',
          content:
              'می‌توانید با حل تمرین‌های روزانه و مرور فلش‌کارت‌ها شروع کنید.',
          isUser: false,
          timestamp: DateTime(2026, 10, 21, 10, 31),
          suggestions: ['مشاهده تمرین‌ها', 'ایجاد فلش‌کارت'],
        );

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: ChatMessageBubble(
                message: msg,
                isDesktop: false,
                onSuggestionTap: (s) => tappedSuggestion = s,
              ),
            ),
          ),
        );

        expect(find.text('مشاهده تمرین‌ها'), findsOneWidget);
        expect(find.text('ایجاد فلش‌کارت'), findsOneWidget);

        await tester.tap(find.text('مشاهده تمرین‌ها'));
        await tester.pump();

        expect(tappedSuggestion, equals('مشاهده تمرین‌ها'));
      },
    );
  });
}
