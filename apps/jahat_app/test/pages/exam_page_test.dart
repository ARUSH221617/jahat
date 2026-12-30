import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/exam_details.dart';
import 'package:jahat/models/exam_result.dart';
import 'package:jahat/models/exam_submission.dart';
import 'package:jahat/models/question.dart';
import 'package:jahat/pages/exam/exam_page.dart';
import 'package:jahat/pages/exam/exam_preview_page.dart';
import 'package:jahat/pages/exam/exam_result_page.dart';
import 'package:jahat/provider/exam_provider.dart';
import 'package:jahat/services/exam_service.dart';
import 'package:jahat/services/notification_service.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets(
    'exam hides its back button and result goes back to the exam list',
    (tester) async {
      final notifications = _TestNotifications();
      final provider = _TestExamProvider()
        ..submissionResult = ExamResult(
          submissionId: 'result',
          examTitle: 'آزمون',
          score: 5,
          totalScore: 5,
          gradedAt: DateTime(2026),
          feedback: const [],
        );
      final router = GoRouter(
        initialLocation: '/exams',
        routes: [
          GoRoute(
            path: '/exams',
            name: 'exams',
            pageBuilder: (context, state) => MaterialPage(
              name: state.matchedLocation,
              child: Scaffold(
                body: Builder(
                  builder: (context) => TextButton(
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => const ExamPage(examId: 'exam'),
                      ),
                    ),
                    child: const Text('فهرست آزمون‌ها'),
                  ),
                ),
              ),
            ),
          ),
          GoRoute(
            path: '/exam/exam',
            builder: (_, _) => const ExamPage(examId: 'exam'),
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            examProviderNotifier.overrideWith((ref) => provider),
            notificationServiceProvider.overrideWithValue(notifications),
          ],
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await tester.pumpAndSettle();

      Future<void> submitExam() async {
        expect(find.byType(BackButton), findsNothing);
        final header = find.byType(AppBar);
        final title = find.descendant(of: header, matching: find.text('آزمون'));
        expect(
          tester.getTopRight(title).dx,
          closeTo(tester.getTopRight(header).dx - 16, 1),
        );
        await tester.tap(find.byKey(const Key('submit-exam-button')));
        await tester.pumpAndSettle();
        await tester.tap(find.text('ارسال نهایی'));
        await tester.pumpAndSettle();
        expect(find.byType(ExamResultPage), findsOneWidget);
      }

      await tester.tap(find.text('فهرست آزمون‌ها'));
      await tester.pumpAndSettle();
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.byType(ExamPage), findsOneWidget);
      expect(find.text('فهرست آزمون‌ها'), findsNothing);

      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      expect(provider.exitReports, 1);
      expect(notifications.messages, hasLength(1));
      expect(notifications.messages.single.$1, 'هشدار خروج از آزمون');
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
      expect(find.text(notifications.messages.single.$2), findsOneWidget);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      expect(provider.exitReports, 2);
      expect(notifications.messages, hasLength(2));
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);

      await submitExam();
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      expect(find.text('فهرست آزمون‌ها'), findsOneWidget);
      expect(find.byType(ExamPage, skipOffstage: false), findsNothing);

      router.go('/exam/exam');
      await tester.pumpAndSettle();
      await submitExam();
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('فهرست آزمون‌ها'), findsOneWidget);
    },
  );

  testWidgets(
    'result distinguishes weighted grade from accuracy and shows feedback',
    (tester) async {
      final result = ExamResult(
        submissionId: 'result',
        examTitle: 'آزمون نمونه',
        score: 4,
        totalScore: 80,
        maxScore: 5,
        gradedAt: DateTime(2026, 12, 30),
        elapsedTime: const Duration(minutes: 7, seconds: 23),
        feedback: const [
          ExamQuestionFeedback(
            questionId: '1',
            questionText: 'سؤال درست',
            userAnswer: 'الف',
            correctAnswer: 'الف',
            isCorrect: true,
          ),
          ExamQuestionFeedback(
            questionId: '2',
            questionText: 'سؤال نیازمند مرور',
            userAnswer: 'ب',
            correctAnswer: 'ج',
            isCorrect: false,
            explanation: 'توضیح پاسخ',
          ),
        ],
      );
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            examProviderNotifier.overrideWith((ref) => _TestExamProvider()),
          ],
          child: MaterialApp(
            home: ExamResultPage(submissionId: 'result', initialResult: result),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('۸۰٪'), findsOneWidget);
      expect(find.text('۵۰٪'), findsOneWidget);
      expect(find.text('امتیاز: ۴ از ۵'), findsOneWidget);
      expect(find.text('زمان سپری‌شده: ۷ دقیقه و ۲۳ ثانیه'), findsOneWidget);
      expect(find.text('مرور کلی سؤال‌ها'), findsOneWidget);
      Finder marker(String label) => find.byWidgetPredicate(
        (widget) => widget is Semantics && widget.properties.label == label,
      );
      expect(marker('سؤال ۱، درست'), findsOneWidget);
      expect(marker('سؤال ۲، نادرست'), findsOneWidget);
      final scrollable = tester.state<ScrollableState>(find.byType(Scrollable));
      expect(scrollable.position.pixels, 0);
      await tester.tap(marker('سؤال ۲، نادرست'));
      await tester.pumpAndSettle();
      expect(scrollable.position.pixels, greaterThan(0));
      expect(find.text('سؤال نیازمند مرور').hitTestable(), findsOneWidget);

      scrollable.position.jumpTo(0);
      await tester.pumpAndSettle();
      expect(find.text('سؤال درست'), findsNothing);
      await tester.tap(marker('سؤال ۱، درست'));
      await tester.pumpAndSettle();
      expect(find.text('سؤال درست').hitTestable(), findsOneWidget);

      scrollable.position.jumpTo(0);
      await tester.pumpAndSettle();
      await tester.tap(find.text('مرور کلی سؤال‌ها'));
      await tester.pumpAndSettle();
      expect(marker('سؤال ۱، درست'), findsNothing);
      await tester.scrollUntilVisible(find.text('توضیح پاسخ'), 150);
      expect(find.text('سؤال نیازمند مرور'), findsOneWidget);
      expect(find.text('توضیح پاسخ'), findsOneWidget);
    },
  );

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
      expect(find.text('سؤال ۱ از ۱۲'), findsOneWidget);
      final counter = find.text('سؤال ۱ از ۱۲');
      final questionPosition = tester.getCenter(counter);
      final nextButton = tester.getCenter(find.text('بعدی'));
      final previousButton = tester.getCenter(find.text('قبلی'));
      final firstMarker = find.byKey(const ValueKey('question-marker-0'));
      final secondMarker = find.byKey(const ValueKey('question-marker-1'));
      expect(
        tester.getTopLeft(firstMarker).dy,
        greaterThan(tester.getBottomLeft(counter).dy),
      );
      expect(tester.getSize(firstMarker), const Size(16, 5));
      expect(tester.getSize(secondMarker), const Size(5, 5));
      expect(
        questionPosition.dx,
        inExclusiveRange(nextButton.dx, previousButton.dx),
      );
      expect(find.text('سؤال 1'), findsNothing);
      final firstAnswer = find.byKey(const Key('q-0-input'));
      await tester.enterText(firstAnswer, 'پاسخ ویرایش شده');

      await tester.tap(find.text('بعدی'));
      await tester.pumpAndSettle();
      expect(find.text('سؤال ۲ از ۱۲'), findsOneWidget);
      expect(firstAnswer, findsNothing);
      expect(find.byType(LinearProgressIndicator), findsNothing);
      expect(tester.getSize(firstMarker), const Size(5, 5));
      expect(tester.getSize(secondMarker), const Size(16, 5));

      await tester.tap(find.text('قبلی'));
      await tester.pumpAndSettle();
      expect(
        tester.widget<TextField>(firstAnswer).controller?.text,
        'پاسخ ویرایش شده',
      );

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
  ExamResult? submissionResult;
  int sessionStarts = 0;
  int exitReports = 0;
  ExamSession? _session;
  Duration _remaining = const Duration(minutes: 5);

  @override
  Duration get remainingTime => _remaining;

  @override
  ExamSession? get activeSession => _session;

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
  late final Map<String, String> selectedAnswers = {
    for (final question in examDetails.questions) question.id: 'پاسخ',
  };

  @override
  void selectAnswer(String questionId, String answer) {
    selectedAnswers[questionId] = answer;
    notifyListeners();
  }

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
    final now = DateTime.now();
    _session = ExamSession(
      examSessionId: 'session',
      startTime: now,
      endTime: now.add(const Duration(minutes: 5)),
    );
  }

  @override
  Future<void> recordExamExit() async {
    exitReports++;
  }

  @override
  Future<ExamResult?> submitExamAnswersAndAwaitResult() async {
    submissions++;
    return submissionResult;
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

class _TestNotifications implements NotificationService {
  final messages = <(String, String)>[];

  @override
  Future<void> showNotification({
    required String title,
    required String body,
    String? payload,
  }) async {
    messages.add((title, body));
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
