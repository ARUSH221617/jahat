import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/question.dart';
import 'package:jahat/pages/exam/exam_result_page.dart';
import 'package:jahat/provider/exam_provider.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/states/loading_state.dart';

class ExamPage extends ConsumerStatefulWidget {
  final String examId;

  const ExamPage({super.key, required this.examId});

  @override
  ConsumerState<ExamPage> createState() => _ExamPageState();
}

class _ExamPageState extends ConsumerState<ExamPage> {
  final Map<String, TextEditingController> _controllers = {};

  @override
  void initState() {
    super.initState();
    Future.microtask(() async {
      final provider = ref.read(examProviderNotifier);
      provider.reset();
      await provider.loadExamDetails(widget.examId);
      await provider.startExamSession(widget.examId);
    });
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
    if (state.error != null && state.examDetails == null) {
      return Center(
        child: Text(
          state.error!,
          style: const TextStyle(fontFamily: 'IRANSans'),
        ),
      );
    }

    final details = state.examDetails;
    if (details == null) {
      return const LoadingState.exam();
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (state.remainingTime != null)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            margin: const EdgeInsets.only(bottom: 12),
            decoration: BoxDecoration(
              color: JahatColors.primary.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(JahatColors.radiusMd),
              border: Border.all(
                color: JahatColors.primary.withValues(alpha: 0.3),
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.timer_outlined,
                  size: 20,
                  color: JahatColors.primary,
                ),
                const SizedBox(width: 8),
                Text(
                  'زمان باقی‌مانده: ${_formatDuration(state.remainingTime!)}',
                  key: const Key('remaining-time-label'),
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.bold,
                    fontSize: 14,
                    color: JahatColors.primary,
                  ),
                ),
              ],
            ),
          ),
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
        final options =
            question.options.isNotEmpty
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
              ? () async {
                  final result = await provider
                      .submitExamAnswersAndAwaitResult();
                  if (!context.mounted || result == null) {
                    return;
                  }
                  await Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => ExamResultPage(
                        submissionId: result.submissionId,
                        initialResult: result,
                      ),
                    ),
                  );
                }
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
                  'ثبت و ارسال آزمون',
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

  String _formatDuration(Duration value) {
    final hours = value.inHours;
    final minutes = value.inMinutes.remainder(60);
    final seconds = value.inSeconds.remainder(60);
    final h = hours.toString().padLeft(2, '0');
    final m = minutes.toString().padLeft(2, '0');
    final s = seconds.toString().padLeft(2, '0');
    return '$h:$m:$s'.toPersianDigits();
  }
}
