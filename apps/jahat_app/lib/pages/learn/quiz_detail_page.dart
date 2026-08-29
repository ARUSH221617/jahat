import 'package:jahat/models/quiz_api_model.dart';
import 'package:jahat/models/quiz_attempt.dart';
import 'package:jahat/provider/learn_provider.dart';
import 'package:jahat/utils/toast.dart';
import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

class QuizDetailPage extends ConsumerStatefulWidget {
  final QuizApiModel quiz;

  const QuizDetailPage({super.key, required this.quiz});

  @override
  ConsumerState<QuizDetailPage> createState() => _QuizDetailPageState();
}

class _QuizDetailPageState extends ConsumerState<QuizDetailPage> {
  final TextEditingController _attemptTokenController = TextEditingController();
  final List<_AnswerRowControllers> _answers = [];
  bool _isStarting = false;
  bool _isSubmitting = false;

  @override
  void initState() {
    super.initState();
    _answers.add(_AnswerRowControllers());
    Future.microtask(() {
      ref.read(learnProviderNotifier).loadLatestQuizAttempt(widget.quiz.id);
    });
  }

  @override
  void dispose() {
    _attemptTokenController.dispose();
    for (final row in _answers) {
      row.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final learnState = ref.watch(learnProviderNotifier);
    final latestAttempt = learnState.latestQuizAttempt(widget.quiz.id);
    final activeToken = learnState.activeQuizAttemptToken(widget.quiz.id);

    final fallbackToken = activeToken ?? latestAttempt?.attemptToken;
    if (_attemptTokenController.text.isEmpty && fallbackToken != null) {
      _attemptTokenController.text = fallbackToken;
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.quiz.title),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildQuizInfo(context),
          const SizedBox(height: 16),
          _buildAttemptActions(context),
          const SizedBox(height: 16),
          _buildAttemptTokenField(context),
          const SizedBox(height: 16),
          _buildAnswersSection(context),
          const SizedBox(height: 16),
          _buildSubmitButton(context),
          if (latestAttempt != null) ...[
            const SizedBox(height: 24),
            _buildAttemptSummary(context, latestAttempt),
          ],
        ],
      ),
    );
  }

  Widget _buildQuizInfo(BuildContext context) {
    return Card(
      elevation: 0,
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              widget.quiz.title,
              style: Theme.of(context).textTheme.titleLarge,
            ),
            if (widget.quiz.description != null &&
                widget.quiz.description!.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                widget.quiz.description!,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildAttemptActions(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: FilledButton.icon(
            onPressed: _isStarting ? null : _handleStartAttempt,
            icon: _isStarting
                ? const SizedBox(
                    height: 16,
                    width: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.play_arrow_rounded),
            label: const Text('شروع تلاش'),
          ),
        ),
      ],
    );
  }

  Widget _buildAttemptTokenField(BuildContext context) {
    return TextField(
      controller: _attemptTokenController,
      decoration: const InputDecoration(
        labelText: 'توکن تلاش',
        border: OutlineInputBorder(),
      ),
    );
  }

  Widget _buildAnswersSection(BuildContext context) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'پاسخ‌ها',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            ..._answers.asMap().entries.map((entry) {
              final index = entry.key;
              final row = entry.value;
              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Row(
                  children: [
                    Expanded(
                      flex: 2,
                      child: TextField(
                        controller: row.questionIdController,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'شناسه سؤال',
                          border: OutlineInputBorder(),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      flex: 4,
                      child: TextField(
                        controller: row.answerController,
                        decoration: const InputDecoration(
                          labelText: 'پاسخ',
                          border: OutlineInputBorder(),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton(
                      onPressed: _answers.length > 1
                          ? () => _removeAnswerRow(index)
                          : null,
                      icon: const Icon(Icons.delete_outline),
                    ),
                  ],
                ),
              );
            }),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton.icon(
                onPressed: _addAnswerRow,
                icon: const Icon(Icons.add),
                label: const Text('اضافه کردن'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSubmitButton(BuildContext context) {
    return FilledButton(
      onPressed: _isSubmitting ? null : _handleSubmitAttempt,
      child: _isSubmitting
          ? const SizedBox(
              height: 18,
              width: 18,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : const Text('ارسال پاسخ‌ها'),
    );
  }

  Widget _buildAttemptSummary(BuildContext context, QuizAttempt attempt) {
    return Card(
      elevation: 0,
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'آخرین تلاش',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 8),
            Text('وضعیت: ${attempt.status}'),
            if (attempt.percentScore != null)
              Text('درصد امتیاز: ${attempt.percentScore!.toStringAsFixed(0)}%'),
            if (attempt.score != null && attempt.totalScore != null)
              Text('امتیاز: ${attempt.score}/${attempt.totalScore}'),
            if (attempt.submittedAt != null)
              Text('زمان ارسال: ${attempt.submittedAt}'),
          ],
        ),
      ),
    );
  }

  void _addAnswerRow() {
    setState(() {
      _answers.add(_AnswerRowControllers());
    });
  }

  void _removeAnswerRow(int index) {
    setState(() {
      final row = _answers.removeAt(index);
      row.dispose();
    });
  }

  Future<void> _handleStartAttempt() async {
    setState(() {
      _isStarting = true;
    });
    final token =
        await ref.read(learnProviderNotifier).startQuizAttempt(widget.quiz.id);
    if (!mounted) {
      return;
    }
    setState(() {
      _isStarting = false;
    });
    if (token == null) {
      AppNotifier.showToastFancy(
        context,
        message: 'خطا در شروع تلاش',
        type: NoticeType.error,
      );
      return;
    }
    _attemptTokenController.text = token;
    AppNotifier.showToastFancy(
      context,
      message: 'تلاش با موفقیت شروع شد',
      type: NoticeType.success,
    );
  }

  Future<void> _handleSubmitAttempt() async {
    final attemptToken = _attemptTokenController.text.trim();
    if (attemptToken.isEmpty) {
      AppNotifier.showToastFancy(
        context,
        message: 'لطفا توکن تلاش را وارد کنید',
        type: NoticeType.error,
      );
      return;
    }

    final answers = _buildAnswers();
    if (answers == null) {
      return;
    }

    setState(() {
      _isSubmitting = true;
    });
    final result = await ref.read(learnProviderNotifier).submitQuizAttempt(
          widget.quiz.id,
          attemptToken,
          answers,
        );
    if (!mounted) {
      return;
    }
    setState(() {
      _isSubmitting = false;
    });
    if (result == null) {
      AppNotifier.showToastFancy(
        context,
        message: 'خطا در ارسال پاسخ‌ها',
        type: NoticeType.error,
      );
      return;
    }
    AppNotifier.showToastFancy(
      context,
      message: 'پاسخ‌ها با موفقیت ارسال شد',
      type: NoticeType.success,
    );
  }

  List<QuizAnswerInput>? _buildAnswers() {
    final result = <QuizAnswerInput>[];
    for (final row in _answers) {
      final questionRaw = row.questionIdController.text.trim();
      final answerRaw = row.answerController.text.trim();
      if (questionRaw.isEmpty && answerRaw.isEmpty) {
        continue;
      }
      final questionId = int.tryParse(questionRaw);
      if (questionId == null || answerRaw.isEmpty) {
        AppNotifier.showToastFancy(
          context,
          message: 'لطفا مقادیر پاسخ را به‌درستی تکمیل کنید',
          type: NoticeType.error,
        );
        return null;
      }
      result.add(QuizAnswerInput(questionId: questionId, answer: answerRaw));
    }
    if (result.isEmpty) {
      AppNotifier.showToastFancy(
        context,
        message: 'لطفا حداقل یک پاسخ درج کنید',
        type: NoticeType.error,
      );
      return null;
    }
    return result;
  }
}

class _AnswerRowControllers {
  final TextEditingController questionIdController = TextEditingController();
  final TextEditingController answerController = TextEditingController();

  void dispose() {
    questionIdController.dispose();
    answerController.dispose();
  }
}
