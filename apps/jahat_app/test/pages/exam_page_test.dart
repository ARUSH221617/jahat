import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/exam_details.dart';
import 'package:jahat/models/exam_result.dart';
import 'package:jahat/models/question.dart';
import 'package:jahat/pages/exam/exam_page.dart';
import 'package:jahat/pages/exam/exam_preview_page.dart';
import 'package:jahat/provider/exam_provider.dart';
import 'package:jahat/services/exam_service.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('exam preview starts a session only after confirmation', (
    tester,
  ) async {
    final provider = _TestExamProvider();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [examProviderNotifier.overrideWith((ref) => provider)],
        child: const MaterialApp(home: ExamPreviewPage(examId: 'exam')),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('تعداد سؤال‌ها'), findsOneWidget);
    expect(find.text('۱۲'), findsOneWidget);
    expect(provider.sessionStarts, 0);

    await tester.tap(find.text('شروع آزمون'));
    await tester.pumpAndSettle();
    expect(provider.sessionStarts, 0);
    await tester.tap(find.text('بازگشت'));
    await tester.pumpAndSettle();
    expect(provider.sessionStarts, 0);

    await tester.tap(find.text('شروع آزمون'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('تأیید و شروع'));
    await tester.pumpAndSettle();
    expect(provider.sessionStarts, 1);
    expect(find.byType(ExamPage), findsOneWidget);
    expect(find.byType(ExamPreviewPage), findsNothing);
  });

  testWidgets(
    'floating countdown stays visible and final confirmation gates submission',
    (tester) async {
      final provider = _TestExamProvider();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [examProviderNotifier.overrideWith((ref) => provider)],
          child: const MaterialApp(home: ExamPage(examId: 'exam')),
        ),
      );
      await tester.pumpAndSettle();

      final header = find.byKey(const Key('remaining-time-label'));
      final floatingTimer = find.byKey(const Key('floating-exam-timer'));
      expect(header, findsNothing);
      expect(floatingTimer, findsOneWidget);

      final list = find.byType(ListView);
      await tester.drag(list, const Offset(0, -350));
      await tester.pumpAndSettle();
      expect(floatingTimer, findsOneWidget);
      expect(tester.getTopLeft(floatingTimer).dx, lessThan(24));

      final ring = find.descendant(
        of: floatingTimer,
        matching: find.byType(CircularProgressIndicator),
      );
      final warning = find.byIcon(Icons.warning_amber_rounded);
      expect(tester.widget<CircularProgressIndicator>(ring).value, 1);
      final compactSize = tester.getSize(floatingTimer);
      final left = tester.getTopLeft(floatingTimer).dx;
      await tester.tap(floatingTimer);
      await tester.pumpAndSettle();
      expect(
        tester.getSize(floatingTimer).width,
        greaterThan(compactSize.width),
      );
      expect(tester.getTopLeft(floatingTimer).dx, closeTo(left, 0.01));
      expect(find.text('۰۰:۰۵:۰۰'), findsOneWidget);

      provider.setRemaining(const Duration(minutes: 3));
      await tester.pump();
      expect(find.text('۳'), findsOneWidget);
      expect(find.text('دقیقه'), findsOneWidget);
      expect(warning, findsNothing);
      expect(find.text('۰۰:۰۳:۰۰'), findsOneWidget);
      expect(tester.widget<CircularProgressIndicator>(ring).value, 0.6);

      provider.setRemaining(const Duration(minutes: 2, seconds: 59));
      await tester.pump();
      expect(find.text('۱۷۹'), findsOneWidget);
      expect(find.text('ثانیه'), findsOneWidget);
      expect(warning, findsOneWidget);
      expect(find.text('۰۰:۰۲:۵۹'), findsOneWidget);
      expect(tester.widget<CircularProgressIndicator>(ring).value, 179 / 300);
      await tester.tap(floatingTimer);
      await tester.pumpAndSettle();
      expect(tester.getSize(floatingTimer), compactSize);
      expect(find.text('۰۰:۰۲:۵۹'), findsNothing);

      await tester.drag(list, const Offset(0, 1000));
      await tester.pumpAndSettle();
      expect(floatingTimer, findsOneWidget);

      final review = find.byKey(const Key('submit-exam-button'));
      await tester.tap(review);
      await tester.pumpAndSettle();
      expect(provider.submissions, 0);

      await tester.tap(find.text('بازگشت به آزمون'));
      await tester.pumpAndSettle();
      expect(provider.submissions, 0);

      await tester.tap(review);
      await tester.pumpAndSettle();
      await tester.tap(find.text('ارسال نهایی'));
      await tester.pumpAndSettle();
      expect(provider.submissions, 1);
    },
  );
}

class _TestExamProvider extends ExamProvider {
  _TestExamProvider() : super(_UnusedExamService());

  int submissions = 0;
  int sessionStarts = 0;
  Duration _remaining = const Duration(minutes: 5);

  @override
  Duration get remainingTime => _remaining;

  @override
  ExamDetails get examDetails => ExamDetails(
    id: 'exam',
    title: 'آزمون',
    description: null,
    durationMinutes: 5,
    questions: List.generate(
      12,
      (index) =>
          Question(id: '$index', text: 'سؤال $index', type: 'SHORT_ANSWER'),
    ),
  );

  @override
  Map<String, String> get selectedAnswers => {
    for (final question in examDetails.questions) question.id: 'پاسخ',
  };

  @override
  bool get canSubmit => true;

  @override
  Future<void> loadExamDetails(String examId) async {}

  @override
  Future<({ExamDetails details, bool isCached})> fetchExamDetails(
    String examId,
  ) async => (details: examDetails, isCached: false);

  @override
  Future<void> startExamSession(String examId) async {
    sessionStarts++;
  }

  @override
  Future<ExamResult?> submitExamAnswersAndAwaitResult() async {
    submissions++;
    return null;
  }

  void setRemaining(Duration remaining) {
    _remaining = remaining;
    notifyListeners();
  }
}

class _UnusedExamService implements ExamService {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
