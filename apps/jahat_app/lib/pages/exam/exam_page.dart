import 'package:jahat/models/question.dart';
import 'package:jahat/pages/exam/exam_result_page.dart';
import 'package:jahat/provider/exam_provider.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

class ExamPage extends ConsumerStatefulWidget {
  final int examId;

  const ExamPage({super.key, required this.examId});

  @override
  ConsumerState<ExamPage> createState() => _ExamPageState();
}

class _ExamPageState extends ConsumerState<ExamPage> {
  final Map<int, TextEditingController> _controllers = {};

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

    return Scaffold(
      appBar: AppBar(title: Text(state.examDetails?.title ?? 'Exam')),
      body: _buildBody(context, state, provider),
      bottomNavigationBar: _buildSubmitBar(context, state, provider),
    );
  }

  Widget _buildBody(
    BuildContext context,
    ExamProvider state,
    ExamProvider provider,
  ) {
    if (state.error != null && state.examDetails == null) {
      return Center(child: Text(state.error!));
    }

    final details = state.examDetails;
    if (details == null) {
      return const LoadingState.exam();
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (state.remainingTime != null)
          Text(
            'Time remaining: ${_formatDuration(state.remainingTime!)}',
            key: const Key('remaining-time-label'),
            style: Theme.of(context).textTheme.titleMedium,
          ),
        if (details.description != null && details.description!.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(details.description!),
        ],
        if (state.error != null) ...[
          const SizedBox(height: 12),
          Text(
            state.error!,
            style: TextStyle(color: Theme.of(context).colorScheme.error),
          ),
        ],
        const SizedBox(height: 16),
        ...details.questions.map((question) {
          return Padding(
            padding: const EdgeInsets.only(bottom: 20),
            child: _buildQuestion(question, state, provider),
          );
        }),
      ],
    );
  }

  Widget _buildQuestion(
    Question question,
    ExamProvider state,
    ExamProvider provider,
  ) {
    final selected = state.selectedAnswers[question.id] ?? '';

    switch (question.type) {
      case 'multiple_choice':
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(question.text),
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
                      ...question.options.map((option) {
                        return ListTile(
                          key: Key('q-${question.id}-opt-$option'),
                          title: Text(option),
                          leading: Radio<String>(value: option),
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
      case 'short_answer':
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
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(question.text),
                const SizedBox(height: 8),
                TextField(
                  key: Key('q-${question.id}-input'),
                  controller: controller,
                  onChanged: (value) =>
                      provider.selectAnswer(question.id, value),
                  decoration: const InputDecoration(
                    border: OutlineInputBorder(),
                    hintText: 'Type your answer',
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
      child: ElevatedButton(
        key: const Key('submit-exam-button'),
        onPressed: state.canSubmit
            ? () async {
                final result = await provider.submitExamAnswersAndAwaitResult();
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
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            : const Text('Submit Exam'),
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
    return '$h:$m:$s';
  }
}
