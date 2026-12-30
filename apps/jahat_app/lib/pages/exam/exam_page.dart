import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/exam_details.dart';
import 'package:jahat/models/question.dart';
import 'package:jahat/pages/exam/exam_result_page.dart';
import 'package:jahat/provider/exam_provider.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/services/notification_service.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/states/empty_state.dart';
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
  static const _exitWarning =
      'از محیط آزمون خارج شدید. با ثبت چهار خروج، نمرهٔ آزمون صفر می‌شود.';

  final Map<String, TextEditingController> _controllers = {};
  bool _isTimerExpanded = false;
  int _questionIndex = 0;
  late final AppLifecycleListener _lifecycleListener;
  bool _isBackgrounded = false;
  bool _warnOnResume = false;

  @override
  void initState() {
    super.initState();
    _lifecycleListener = AppLifecycleListener(
      onStateChange: _onLifecycleChange,
    );
    Future.microtask(_startExam);
  }

  void _onLifecycleChange(AppLifecycleState state) {
    final provider = ref.read(examProviderNotifier);
    if (state == AppLifecycleState.resumed) {
      _isBackgrounded = false;
      unawaited(provider.syncExamExits());
      if (_warnOnResume) {
        _warnOnResume = false;
        if (provider.canRecordExamExit) {
          ScaffoldMessenger.maybeOf(context)
              ?.showSnackBar(const SnackBar(content: Text(_exitWarning)));
        }
      }
    } else if (!_isBackgrounded &&
        (state == AppLifecycleState.hidden ||
            state == AppLifecycleState.paused)) {
      _isBackgrounded = true;
      if (provider.canRecordExamExit) {
        _warnOnResume = true;
        unawaited(provider.recordExamExit());
        unawaited(_notifyExamExit());
      }
    }
  }

  Future<void> _notifyExamExit() async {
    try {
      await ref
          .read(notificationServiceProvider)
          .showNotification(title: 'هشدار خروج از آزمون', body: _exitWarning);
    } catch (error) {
      AppLogger.log.w('Could not show the exam exit notification: $error');
    }
  }

  Future<void> _startExam() async {
    if (!mounted) return;
    _questionIndex = 0;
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
    _lifecycleListener.dispose();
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
    final questionCount = state.examDetails?.questions.length ?? 0;
    final session = state.activeSession;
    final totalTime = session == null
        ? Duration(minutes: state.examDetails?.durationMinutes ?? 0)
        : session.endTime.difference(session.startTime);

    return PopScope<void>(
      canPop: session == null || state.result != null,
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: Scaffold(
          backgroundColor: isDark
              ? JahatColors.backgroundDark
              : JahatColors.background,
          appBar: AppBar(
            automaticallyImplyLeading: false,
            centerTitle: false,
            backgroundColor: isDark
                ? JahatColors.surfaceDark
                : JahatColors.surface,
            foregroundColor: isDark
                ? JahatColors.foregroundDark
                : JahatColors.foreground,
            elevation: 0,
            title: const Text('آزمون'),
            actions: [
              if (questionCount > 0)
                Padding(
                  padding: const EdgeInsetsDirectional.only(end: 16),
                  child: _buildSubmitButton(context, state, provider),
                ),
            ],
          ),
          body: _buildBody(context, state, provider, isDark),
          floatingActionButtonLocation: FloatingActionButtonLocation.endFloat,
          floatingActionButton: remainingTime != null
              ? _buildFloatingTimer(context, remainingTime, totalTime)
              : null,
          bottomNavigationBar: questionCount > 0 && !state.isLoading
              ? _buildQuestionNavigation(questionCount)
              : null,
        ),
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

    final questions = details.questions;
    if (questions.isEmpty) {
      return const EmptyState(title: 'سؤالی برای این آزمون در دسترس نیست');
    }

    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final question = questions[_questionIndex];

    return ListView(
      key: ValueKey(question.id),
      padding: EdgeInsets.fromLTRB(
        16,
        12,
        16,
        state.remainingTime != null ? 96 : 16,
      ),
      children: [
        Text(
          details.title,
          style: theme.textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        if (details.description case final description?
            when description.trim().isNotEmpty) ...[
          const SizedBox(height: 6),
          Text(
            description,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: colors.onSurfaceVariant,
            ),
          ),
        ],
        if (state.error != null) ErrorState(error: state.error, isInline: true),
        const SizedBox(height: 16),
        DecoratedBox(
          decoration: BoxDecoration(
            color: colors.surfaceContainerLow,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: _buildQuestion(question, state, provider, isDark),
          ),
        ),
      ],
    );
  }

  Widget _buildQuestionNavigation(int questionCount) {
    final colors = Theme.of(context).colorScheme;
    return SafeArea(
      minimum: const EdgeInsets.fromLTRB(16, 8, 16, 12),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          OutlinedButton(
            onPressed: _questionIndex > 0
                ? () => _moveToQuestion(_questionIndex - 1)
                : null,
            child: const Text('قبلی'),
          ),
          Flexible(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    _questionPosition(questionCount),
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.titleSmall,
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    alignment: WrapAlignment.center,
                    spacing: 4,
                    runSpacing: 4,
                    children: List.generate(questionCount, (index) {
                      final isCurrent = index == _questionIndex;
                      return Container(
                        key: ValueKey('question-marker-$index'),
                        width: isCurrent ? 16 : 5,
                        height: 5,
                        decoration: BoxDecoration(
                          color: isCurrent
                              ? colors.primary
                              : colors.outlineVariant,
                          borderRadius: BorderRadius.circular(3),
                        ),
                      );
                    }),
                  ),
                ],
              ),
            ),
          ),
          FilledButton(
            onPressed: _questionIndex < questionCount - 1
                ? () => _moveToQuestion(_questionIndex + 1)
                : null,
            child: const Text('بعدی'),
          ),
        ],
      ),
    );
  }

  String _questionPosition(int questionCount) {
    final position = (_questionIndex + 1).toString().toPersianDigits();
    final count = questionCount.toString().toPersianDigits();
    return 'سؤال $position از $count';
  }

  void _moveToQuestion(int index) {
    FocusScope.of(context).unfocus();
    setState(() => _questionIndex = index);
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
                        final colors = Theme.of(context).colorScheme;
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: ListTile(
                            key: Key('q-${question.id}-opt-$option'),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            selected: option == selected,
                            selectedTileColor: colors.primaryContainer,
                            selectedColor: colors.onPrimaryContainer,
                            tileColor: colors.surfaceContainerHighest,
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
                          ),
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

  Widget _buildSubmitButton(
    BuildContext context,
    ExamProvider state,
    ExamProvider provider,
  ) {
    return OutlinedButton(
      key: const Key('submit-exam-button'),
      onPressed: state.canSubmit
          ? () => _confirmAndSubmit(context, provider)
          : null,
      child: state.isSubmitting
          ? const SizedBox.square(
              dimension: 18,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : const Text('ارسال آزمون'),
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

    final startedAt = provider.activeSession?.startTime;
    final elapsedTime = startedAt == null
        ? null
        : DateTime.now().difference(startedAt);
    final result = await provider.submitExamAnswersAndAwaitResult();
    if (!context.mounted || result == null) return;

    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ExamResultPage(
          submissionId: result.submissionId,
          initialResult: result,
          initialElapsedTime: elapsedTime != null && !elapsedTime.isNegative
              ? elapsedTime
              : null,
        ),
      ),
    );
  }
}
