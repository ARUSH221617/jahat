import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/exam_details.dart';
import 'package:jahat/models/question.dart';
import 'package:jahat/pages/exam/exam_result_page.dart';
import 'package:jahat/provider/exam_provider.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/loading_state.dart';

class ExamPage extends ConsumerStatefulWidget {
  final String examId;
  final ExamDetails? initialDetails;

  const ExamPage({super.key, required this.examId, this.initialDetails});

  @override
  ConsumerState<ExamPage> createState() => _ExamPageState();
}

class _ExamPageState extends ConsumerState<ExamPage> {
  final Map<String, TextEditingController> _controllers = {};
  bool _isTimerExpanded = false;

  @override
  void initState() {
    super.initState();
    Future.microtask(_startExam);
  }

  Future<void> _startExam() async {
    if (!mounted) return;
    final provider = ref.read(examProviderNotifier);
    provider.reset(details: widget.initialDetails);
    if (widget.initialDetails == null) {
      await provider.loadExamDetails(widget.examId);
    }
    if (mounted && provider.examDetails != null) {
      await provider.startExamSession(widget.examId);
    }
  }

  @override
  void dispose() {
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(examProviderNotifier);
    final provider = ref.read(examProviderNotifier);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final remainingTime = state.remainingTime;
    final session = state.activeSession;
    final totalTime = session == null
        ? Duration(minutes: state.examDetails?.durationMinutes ?? 0)
        : session.endTime.difference(session.startTime);

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark
            ? JahatColors.backgroundDark
            : JahatColors.background,
        appBar: AppBar(
          backgroundColor: isDark
              ? JahatColors.surfaceDark
              : JahatColors.surface,
          foregroundColor: isDark
              ? JahatColors.foregroundDark
              : JahatColors.foreground,
          elevation: 0,
          title: Text(
            state.examDetails?.title ?? 'آزمون',
            style: const TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.bold,
              fontSize: 18,
            ),
          ),
        ),
        body: _buildBody(context, state, provider, isDark),
        floatingActionButtonLocation: FloatingActionButtonLocation.endFloat,
        floatingActionButton: remainingTime != null
            ? _buildFloatingTimer(context, remainingTime, totalTime)
            : null,
        bottomNavigationBar: _buildSubmitBar(context, state, provider),
      ),
    );
  }

  Widget _buildBody(
    BuildContext context,
    ExamProvider state,
    ExamProvider provider,
    bool isDark,
  ) {
    if (state.error != null && state.activeSession == null) {
      return ErrorState(error: state.error, onRetry: _startExam);
    }

    final details = state.examDetails;
    if (details == null || (state.isLoading && state.activeSession == null)) {
      return const LoadingState.exam();
    }

    return ListView(
      padding: EdgeInsets.fromLTRB(
        16,
        16,
        16,
        state.remainingTime != null ? 96 : 16,
      ),
      children: [
        if (details.description != null && details.description!.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(
            details.description!,
            style: TextStyle(
              fontFamily: 'IRANSans',
              color: isDark
                  ? JahatColors.mutedForegroundDark
                  : JahatColors.mutedForeground,
              fontSize: 13,
            ),
          ),
        ],
        if (state.error != null) ...[
          const SizedBox(height: 12),
          Text(
            state.error!,
            style: TextStyle(
              fontFamily: 'IRANSans',
              color: Theme.of(context).colorScheme.error,
            ),
          ),
        ],
        const SizedBox(height: 16),
        ...details.questions.map((question) {
          return Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: _buildQuestion(question, state, provider, isDark),
          );
        }),
      ],
    );
  }

  Widget _buildFloatingTimer(
    BuildContext context,
    Duration remainingTime,
    Duration totalTime,
  ) {
    final colors = Theme.of(context).colorScheme;
    final isUrgent = remainingTime < const Duration(minutes: 3);
    final unit = isUrgent
        ? const Duration(seconds: 1)
        : const Duration(minutes: 1);
    final number = (remainingTime.inMicroseconds / unit.inMicroseconds)
        .ceil()
        .toString()
        .toPersianDigits();
    final unitLabel = isUrgent ? 'ثانیه' : 'دقیقه';
    final progress = totalTime > Duration.zero
        ? (remainingTime.inMicroseconds / totalTime.inMicroseconds).clamp(
            0.0,
            1.0,
          )
        : 0.0;
    final foreground = isUrgent
        ? JahatColors.destructiveDark
        : colors.onPrimaryContainer;
    final ringColor = isUrgent ? JahatColors.destructive : colors.primary;
    final secondsLeft =
        (remainingTime.inMicroseconds / Duration.microsecondsPerSecond).ceil();
    final fullTime =
        [secondsLeft ~/ 3600, (secondsLeft ~/ 60) % 60, secondsLeft % 60]
            .map((part) => part.toString().padLeft(2, '0'))
            .join(':')
            .toPersianDigits();
    void toggleTimer() {
      setState(() => _isTimerExpanded = !_isTimerExpanded);
    }

    return Semantics(
      button: true,
      expanded: _isTimerExpanded,
      onTap: toggleTimer,
      label:
          '${isUrgent ? 'هشدار، ' : ''}زمان باقی‌مانده: ${_isTimerExpanded ? fullTime : '$number $unitLabel'}',
      excludeSemantics: true,
      child: Material(
        key: const Key('floating-exam-timer'),
        shape: const StadiumBorder(),
        clipBehavior: Clip.antiAlias,
        elevation: 4,
        color: isUrgent ? Colors.amber.shade100 : colors.primaryContainer,
        child: InkWell(
          onTap: toggleTimer,
          child: AnimatedSize(
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeInOut,
            alignment: Alignment.centerLeft,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              textDirection: TextDirection.ltr,
              children: [
                SizedBox.square(
                  dimension: 72,
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      Positioned.fill(
                        child: Padding(
                          padding: const EdgeInsets.all(3),
                          child: CircularProgressIndicator(
                            value: progress,
                            strokeWidth: 4,
                            color: ringColor,
                            backgroundColor: isUrgent
                                ? Colors.amber.shade300
                                : ringColor.withValues(alpha: 0.2),
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.all(12),
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              if (isUrgent)
                                Icon(
                                  Icons.warning_amber_rounded,
                                  size: 16,
                                  color: foreground,
                                ),
                              Text(
                                number,
                                style: TextStyle(
                                  color: foreground,
                                  fontFamily: 'IRANSans',
                                  fontWeight: FontWeight.bold,
                                  fontSize: 17,
                                ),
                              ),
                              Text(
                                unitLabel,
                                style: TextStyle(
                                  color: foreground,
                                  fontFamily: 'IRANSans',
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                if (_isTimerExpanded)
                  Padding(
                    padding: const EdgeInsets.only(right: 20, left: 4),
                    child: Text(
                      fullTime,
                      textDirection: TextDirection.ltr,
                      style: TextStyle(
                        color: foreground,
                        fontFamily: 'IRANSans',
                        fontWeight: FontWeight.bold,
                        fontSize: 18,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildQuestion(
    Question question,
    ExamProvider state,
    ExamProvider provider,
    bool isDark,
  ) {
    final selected = state.selectedAnswers[question.id] ?? '';
    final normalizedType = question.type.trim().toUpperCase();

    switch (normalizedType) {
      case 'MULTIPLE_CHOICE':
      case 'TRUE_FALSE':
        final options = question.options.isNotEmpty
            ? question.options
            : (normalizedType == 'TRUE_FALSE'
                  ? const ['صحیح', 'غلط']
                  : const <String>[]);
        return Card(
          elevation: 0,
          color: isDark ? JahatColors.cardDark : JahatColors.card,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(JahatColors.radiusMd),
            side: BorderSide(
              color: isDark ? JahatColors.borderDark : JahatColors.border,
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  question.text,
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 8),
                RadioGroup<String>(
                  groupValue: selected,
                  onChanged: (value) {
                    if (value != null) {
                      provider.selectAnswer(question.id, value);
                    }
                  },
                  child: Column(
                    children: [
                      ...options.map((option) {
                        return ListTile(
                          key: Key('q-${question.id}-opt-$option'),
                          title: Text(
                            option,
                            style: const TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 13,
                            ),
                          ),
                          leading: Radio<String>(
                            value: option,
                            activeColor: JahatColors.primary,
                          ),
                          onTap: () =>
                              provider.selectAnswer(question.id, option),
                        );
                      }),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      case 'SHORT_ANSWER':
      case 'DESCRIPTIVE':
      default:
        final controller = _controllers.putIfAbsent(
          question.id,
          () => TextEditingController(text: selected),
        );
        if (controller.text != selected) {
          controller.text = selected;
          controller.selection = TextSelection.fromPosition(
            TextPosition(offset: controller.text.length),
          );
        }
        return Card(
          elevation: 0,
          color: isDark ? JahatColors.cardDark : JahatColors.card,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(JahatColors.radiusMd),
            side: BorderSide(
              color: isDark ? JahatColors.borderDark : JahatColors.border,
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  question.text,
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  key: Key('q-${question.id}-input'),
                  controller: controller,
                  onChanged: (value) =>
                      provider.selectAnswer(question.id, value),
                  style: const TextStyle(fontFamily: 'IRANSans', fontSize: 13),
                  decoration: InputDecoration(
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(JahatColors.radiusSm),
                    ),
                    hintText: 'پاسخ خود را بنویسید...',
                    hintStyle: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13,
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
    }
  }

  Widget _buildSubmitBar(
    BuildContext context,
    ExamProvider state,
    ExamProvider provider,
  ) {
    return SafeArea(
      minimum: const EdgeInsets.all(16),
      child: SizedBox(
        height: 48,
        child: ElevatedButton(
          key: const Key('submit-exam-button'),
          style: ElevatedButton.styleFrom(
            backgroundColor: JahatColors.primary,
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(JahatColors.radiusMd),
            ),
          ),
          onPressed: state.canSubmit
              ? () => _confirmAndSubmit(context, provider)
              : null,
          child: state.isSubmitting
              ? const SizedBox(
                  height: 18,
                  width: 18,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                  ),
                )
              : const Text(
                  'بررسی و ارسال آزمون',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.bold,
                    fontSize: 15,
                  ),
                ),
        ),
      ),
    );
  }

  Future<void> _confirmAndSubmit(
    BuildContext context,
    ExamProvider provider,
  ) async {
    FocusScope.of(context).unfocus();
    final answerCount = provider.selectedAnswers.length
        .toString()
        .toPersianDigits();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: const Text('تأیید نهایی آزمون'),
          content: Text(
            'به $answerCount سؤال پاسخ داده‌اید. پس از ارسال نهایی، امکان تغییر پاسخ‌ها وجود ندارد.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: const Text('بازگشت به آزمون'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: const Text('ارسال نهایی'),
            ),
          ],
        ),
      ),
    );
    if (!context.mounted || confirmed != true || !provider.canSubmit) return;

    final result = await provider.submitExamAnswersAndAwaitResult();
    if (!context.mounted || result == null) return;

    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ExamResultPage(
          submissionId: result.submissionId,
          initialResult: result,
        ),
      ),
    );
  }
}
