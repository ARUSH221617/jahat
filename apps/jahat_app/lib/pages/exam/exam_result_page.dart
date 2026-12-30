import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/exam_result.dart';
import 'package:jahat/provider/exam_provider.dart';
import 'package:jahat/utils/jdf.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:material_ui/material_ui.dart';

class ExamResultPage extends ConsumerStatefulWidget {
  const ExamResultPage({
    super.key,
    required this.submissionId,
    this.initialResult,
    this.initialElapsedTime,
  });

  final String submissionId;
  final ExamResult? initialResult;
  final Duration? initialElapsedTime;

  @override
  ConsumerState<ExamResultPage> createState() => _ExamResultPageState();
}

class _ExamResultPageState extends ConsumerState<ExamResultPage> {
  void _returnToExams() {
    final router = GoRouter.of(context);
    var foundExamList = false;
    Navigator.of(context).popUntil((route) {
      foundExamList = route.settings.name == '/exams';
      return foundExamList || route.isFirst;
    });
    if (!foundExamList) router.goNamed('exams');
  }

  @override
  void initState() {
    super.initState();
    if (widget.initialResult == null) {
      Future.microtask(_fetchResult);
    }
  }

  Future<void> _fetchResult() async {
    if (!mounted) return;
    await ref.read(examProviderNotifier).fetchExamResult(widget.submissionId);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(examProviderNotifier);
    final fetchedResult = state.result;
    final result =
        widget.initialResult ??
        (fetchedResult?.submissionId == widget.submissionId
            ? fetchedResult
            : null);

    return Directionality(
      textDirection: TextDirection.rtl,
      child: PopScope<void>(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _returnToExams();
        },
        child: Scaffold(
          appBar: AppBar(
            leading: BackButton(onPressed: _returnToExams),
            title: const Text('نتیجهٔ آزمون'),
          ),
          body: result != null
              ? _ResultContent(
                  result: result,
                  elapsedTime: result.elapsedTime ?? widget.initialElapsedTime,
                )
              : state.isLoadingResult
              ? const LoadingState.remedial()
              : state.error != null
              ? ErrorState(error: state.error, onRetry: _fetchResult)
              : EmptyState(
                  title: 'نتیجهٔ آزمون در دسترس نیست',
                  ctaLabel: 'تلاش دوباره',
                  onCtaPressed: _fetchResult,
                ),
        ),
      ),
    );
  }
}

class _ResultContent extends StatefulWidget {
  const _ResultContent({required this.result, required this.elapsedTime});

  final ExamResult result;
  final Duration? elapsedTime;

  @override
  State<_ResultContent> createState() => _ResultContentState();
}

class _ResultContentState extends State<_ResultContent> {
  final _correctAnswers = ExpansibleController();
  final Map<int, GlobalKey> _reviewKeys = {};

  @override
  void dispose() {
    _correctAnswers.dispose();
    super.dispose();
  }

  Future<void> _scrollToQuestion(int index) async {
    if (widget.result.feedback[index].isCorrect &&
        !_correctAnswers.isExpanded) {
      _correctAnswers.expand();
      await WidgetsBinding.instance.endOfFrame;
    }
    final target = _reviewKeys[index]?.currentContext;
    if (target == null || !target.mounted) return;

    await Scrollable.ensureVisible(
      target,
      duration: const Duration(milliseconds: 350),
      curve: Curves.easeInOutCubic,
      alignment: 0.05,
    );
  }

  @override
  Widget build(BuildContext context) {
    final result = widget.result;
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final questions = result.feedback.indexed.toList();
    final correct = questions.where((entry) => entry.$2.isCorrect).toList();
    final missed = questions.where((entry) => !entry.$2.isCorrect).toList();
    final possibleScore = result.maxScore ?? result.totalScore;
    final grade =
        result.percentage ??
        (possibleScore > 0 ? result.score / possibleScore * 100 : null);
    final accuracy = questions.isEmpty
        ? null
        : correct.length / questions.length * 100;
    final date = result.gradedAt.toLocal();
    final gradedDate = gregorianToJalali(date.year, date.month, date.day)
        .map((part) => part.toString().padLeft(2, '0'))
        .join('/')
        .toPersianDigits();

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 640),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (result.examTitle.trim().isNotEmpty) ...[
                Text(result.examTitle, style: theme.textTheme.headlineSmall),
                const SizedBox(height: 16),
              ],
              _ResultCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Padding(
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _Metric(
                            label: 'تعداد سؤال‌ها',
                            value: questions.isEmpty
                                ? '—'
                                : _number(questions.length),
                            icon: Icons.assignment_outlined,
                            color: JahatColors.nodeCompleted,
                          ),
                          _Metric(
                            label: 'پاسخ‌های درست',
                            value: questions.isEmpty
                                ? '—'
                                : _number(correct.length),
                            icon: Icons.verified_outlined,
                            color: colors.primary,
                          ),
                          _Metric(
                            label: 'دقت پاسخ‌ها',
                            value: _percent(accuracy),
                            icon: Icons.track_changes,
                            color: colors.error,
                          ),
                        ],
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
                      child: _buildGradeBar(context, grade),
                    ),
                    ColoredBox(
                      color: colors.surfaceContainerLow,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 10,
                        ),
                        child: Wrap(
                          alignment: WrapAlignment.spaceBetween,
                          spacing: 16,
                          runSpacing: 6,
                          children: [
                            if (result.percentage == null ||
                                result.maxScore != null)
                              Text(
                                'امتیاز: ${_number(result.score)} از ${_number(possibleScore)}',
                              ),
                            Text('تاریخ تصحیح: $gradedDate'),
                            Text(
                              'زمان سپری‌شده: ${_elapsedLabel(widget.elapsedTime)}',
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              if (result.exitPenaltyApplied)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(
                    'نمره به دلیل ثبت بیش از سه خروج از برنامه، صفر شد.',
                    style: TextStyle(color: colors.error),
                  ),
                ),
              const SizedBox(height: 20),
              if (questions.isNotEmpty) ...[
                _ResultCard(
                  child: ExpansionTile(
                    title: const Text('مرور کلی سؤال‌ها'),
                    initiallyExpanded: true,
                    expandedCrossAxisAlignment: CrossAxisAlignment.stretch,
                    childrenPadding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          for (final (index, item) in questions)
                            _QuestionStatus(
                              number: index + 1,
                              feedback: item,
                              onTap: () => _scrollToQuestion(index),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],
              if (missed.isNotEmpty)
                _ResultCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      ColoredBox(
                        color: colors.surfaceContainerLow,
                        child: ListTile(
                          leading: Icon(
                            Icons.track_changes,
                            color: colors.error,
                          ),
                          title: const Text('سؤال‌های نیازمند مرور'),
                        ),
                      ),
                      for (final (index, item) in missed)
                        _QuestionReview(
                          key: _reviewKeys.putIfAbsent(index, GlobalKey.new),
                          index: index,
                          feedback: item,
                        ),
                    ],
                  ),
                ),
              if (missed.isNotEmpty && correct.isNotEmpty)
                const SizedBox(height: 12),
              if (correct.isNotEmpty)
                _ResultCard(
                  child: ExpansionTile(
                    controller: _correctAnswers,
                    expansionAnimationStyle: AnimationStyle.noAnimation,
                    leading: Icon(
                      Icons.check_circle_outline,
                      color: JahatColors.nodeCompleted,
                    ),
                    title: const Text('مرور پاسخ‌های درست'),
                    children: [
                      for (final (index, item) in correct)
                        _QuestionReview(
                          key: _reviewKeys.putIfAbsent(index, GlobalKey.new),
                          index: index,
                          feedback: item,
                        ),
                    ],
                  ),
                ),
              if (questions.isEmpty)
                const EmptyState(title: 'جزئیات پاسخ‌ها در دسترس نیست'),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildGradeBar(BuildContext context, double? grade) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final fill = JahatColors.nodeCompleted;
    final progress = grade == null || !grade.isFinite
        ? 0.0
        : (grade / 100).clamp(0.0, 1.0);

    return ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: ColoredBox(
        color: Color.alphaBlend(fill.withValues(alpha: 0.12), colors.surface),
        child: Stack(
          children: [
            Positioned.fill(
              child: FractionallySizedBox(
                alignment: AlignmentDirectional.centerStart,
                widthFactor: progress,
                child: ColoredBox(
                  color: Color.alphaBlend(
                    fill.withValues(alpha: 0.42),
                    colors.surface,
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(_percent(grade), style: theme.textTheme.headlineSmall),
                  Text('نمرهٔ شما', style: theme.textTheme.titleSmall),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _QuestionStatus extends StatelessWidget {
  const _QuestionStatus({
    required this.number,
    required this.feedback,
    required this.onTap,
  });

  final int number;
  final ExamQuestionFeedback feedback;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final (background, foreground, status) = switch ((
      feedback.isCorrect,
      feedback.userAnswer.trim().isEmpty,
    )) {
      (true, _) => (JahatColors.nodeCompleted, JahatColors.foreground, 'درست'),
      (false, true) => (
        colors.surfaceContainerHighest,
        colors.onSurfaceVariant,
        'بدون پاسخ',
      ),
      (false, false) => (colors.error, colors.onError, 'نادرست'),
    };
    final label = _number(number);
    return Semantics(
      label: 'سؤال $label، $status',
      button: true,
      onTap: onTap,
      excludeSemantics: true,
      child: Material(
        color: background,
        borderRadius: BorderRadius.circular(8),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minWidth: 40, minHeight: 40),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: TextStyle(color: foreground, fontWeight: FontWeight.bold),
            ),
          ),
        ),
      ),
    );
  }
}

class _ResultCard extends StatelessWidget {
  const _ResultCard({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Material(
      color: colors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: BorderSide(color: colors.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: child,
    );
  }
}

class _Metric extends StatelessWidget {
  const _Metric({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
  });

  final String label;
  final String value;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Expanded(
      child: Column(
        children: [
          Icon(icon, size: 20, color: color),
          const SizedBox(height: 4),
          Text(value, style: theme.textTheme.titleMedium),
          Text(
            label,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall,
          ),
        ],
      ),
    );
  }
}

class _QuestionReview extends StatelessWidget {
  const _QuestionReview({
    super.key,
    required this.index,
    required this.feedback,
  });

  final int index;
  final ExamQuestionFeedback feedback;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final explanation = feedback.explanation?.trim();
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'سؤال ${_number(index + 1)}',
            style: theme.textTheme.titleMedium,
          ),
          const SizedBox(height: 6),
          Text(feedback.questionText),
          const SizedBox(height: 12),
          Text('پاسخ شما', style: theme.textTheme.titleSmall),
          Text(
            feedback.userAnswer.trim().isEmpty
                ? 'بدون پاسخ'
                : feedback.userAnswer,
          ),
          if (feedback.correctAnswer.trim().isNotEmpty) ...[
            const SizedBox(height: 12),
            Text('پاسخ درست', style: theme.textTheme.titleSmall),
            Text(feedback.correctAnswer),
          ],
          if (explanation != null && explanation.isNotEmpty) ...[
            const SizedBox(height: 12),
            Text('بازخورد', style: theme.textTheme.titleSmall),
            Text(explanation),
          ],
        ],
      ),
    );
  }
}

String _number(num value) =>
    value.toString().replaceFirst(RegExp(r'\.0$'), '').toPersianDigits();

String _percent(double? value) =>
    value == null || !value.isFinite ? '—' : '${_number(value.round())}٪';

String _elapsedLabel(Duration? value) {
  if (value == null) return 'نامشخص';
  return [
    if (value.inHours > 0) '${_number(value.inHours)} ساعت',
    '${_number(value.inMinutes.remainder(60))} دقیقه',
    '${_number(value.inSeconds.remainder(60))} ثانیه',
  ].join(' و ');
}
