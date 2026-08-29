import 'package:jahat/models/exam_result.dart';
import 'package:jahat/provider/exam_provider.dart';
import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

class ExamResultPage extends ConsumerStatefulWidget {
  final String submissionId;
  final ExamResult? initialResult;

  const ExamResultPage({
    super.key,
    required this.submissionId,
    this.initialResult,
  });

  @override
  ConsumerState<ExamResultPage> createState() => _ExamResultPageState();
}

class _ExamResultPageState extends ConsumerState<ExamResultPage> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() async {
      if (widget.initialResult != null) {
        return;
      }
      await ref.read(examProviderNotifier).fetchExamResult(widget.submissionId);
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(examProviderNotifier);
    final result = widget.initialResult ?? state.result;

    return Scaffold(
      appBar: AppBar(title: const Text('Exam Result')),
      body: state.isLoadingResult
          ? const Center(child: CircularProgressIndicator())
          : state.error != null && result == null
              ? Center(child: Text(state.error!))
              : result == null
                  ? const Center(child: Text('No result available.'))
                  : ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        Text(
                          result.examTitle,
                          style: Theme.of(context).textTheme.headlineSmall,
                        ),
                        const SizedBox(height: 8),
                        Text('Score: ${result.score}/${result.totalScore}'),
                        Text('Graded at: ${result.gradedAt.toLocal()}'),
                        const SizedBox(height: 16),
                        const Text(
                          'Per-question feedback',
                          style: TextStyle(fontWeight: FontWeight.bold),
                        ),
                        const SizedBox(height: 8),
                        ...result.feedback.map(
                          (item) => Card(
                            child: ListTile(
                              title: Text(item.questionText),
                              subtitle: Text(
                                'Your answer: ${item.userAnswer}\nCorrect answer: ${item.correctAnswer}',
                              ),
                              trailing: Icon(
                                item.isCorrect
                                    ? Icons.check_circle
                                    : Icons.cancel,
                                color:
                                    item.isCorrect ? Colors.green : Colors.red,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
    );
  }
}
