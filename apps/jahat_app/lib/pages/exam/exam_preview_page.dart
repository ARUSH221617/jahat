import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/exam_details.dart';
import 'package:jahat/pages/exam/exam_page.dart';
import 'package:jahat/provider/exam_provider.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/states/offline_banner.dart';
import 'package:material_ui/material_ui.dart';

class ExamPreviewPage extends ConsumerWidget {
  const ExamPreviewPage({super.key, required this.examId});

  final String examId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = examPreviewProvider(examId);
    final preview = ref.watch(provider);
    final exam = preview.asData?.value.details;
    final hasQuestions = exam != null && exam.questions.isNotEmpty;
    final duration = exam == null ? '' : _durationLabel(exam);

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        appBar: AppBar(title: const Text('جزئیات آزمون')),
        body: preview.when(
          loading: () => const LoadingState.exam(),
          error: (error, _) =>
              ErrorState(error: error, onRetry: () => ref.invalidate(provider)),
          data: (data) => ListView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
            children: [
              if (data.isCached)
                OfflineBanner(onRetry: () => ref.invalidate(provider)),
              _buildTitleCard(context, data.details.title),
              const SizedBox(height: 20),
              _ExamFact(
                icon: Icons.format_list_numbered,
                label: 'تعداد سؤال‌ها',
                value: data.details.questions.length
                    .toString()
                    .toPersianDigits(),
              ),
              const SizedBox(height: 10),
              _ExamFact(
                icon: Icons.timer_outlined,
                label: 'مدت آزمون',
                value: _durationLabel(data.details),
              ),
              const SizedBox(height: 20),
              if (data.details.description case final description?
                  when description.trim().isNotEmpty) ...[
                Text(description, style: Theme.of(context).textTheme.bodyLarge),
                const SizedBox(height: 20),
              ],
              if (data.details.questions.isEmpty)
                const EmptyState(
                  title: 'سؤالی برای این آزمون در دسترس نیست',
                  icon: Icons.quiz_outlined,
                )
              else ...[
                Text(
                  'راهنمای آزمون',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 8),
                const Text(
                  'زمان‌سنج پس از تأیید شروع فعال می‌شود. برای ارسال آزمون، به همهٔ سؤال‌ها پاسخ دهید و سپس ارسال نهایی را تأیید کنید.',
                ),
                const SizedBox(height: 8),
                const Text(
                  'خروج از برنامه در طول آزمون ثبت می‌شود. با چهار بار خروج، نمرهٔ آزمون صفر خواهد شد.',
                ),
              ],
            ],
          ),
        ),
        bottomNavigationBar: hasQuestions
            ? SafeArea(
                minimum: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    DecoratedBox(
                      decoration: ShapeDecoration(
                        shape: StadiumBorder(
                          side: BorderSide(
                            color: Theme.of(context).colorScheme.outlineVariant,
                          ),
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 8,
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.timer_outlined, size: 18),
                            const SizedBox(width: 6),
                            Text(duration),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: FilledButton(
                        onPressed: () => _confirmStart(context, exam, duration),
                        child: const Text('شروع آزمون'),
                      ),
                    ),
                  ],
                ),
              )
            : null,
      ),
    );
  }

  Widget _buildTitleCard(BuildContext context, String title) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: colors.primaryContainer,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              title,
              style: theme.textTheme.headlineSmall?.copyWith(
                color: colors.onPrimaryContainer,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Image.asset(
            'assets/images/jahat-character.png',
            width: 88,
            height: 88,
            excludeFromSemantics: true,
          ),
        ],
      ),
    );
  }

  String _durationLabel(ExamDetails exam) =>
      '${exam.durationMinutes.toString().toPersianDigits()} دقیقه';

  Future<void> _confirmStart(
    BuildContext context,
    ExamDetails exam,
    String duration,
  ) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: const Text('آمادهٔ شروع آزمون هستید؟'),
          content: Text('با تأیید شروع، $duration برای پاسخ‌گویی فرصت دارید.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: const Text('بازگشت'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: const Text('تأیید و شروع'),
            ),
          ],
        ),
      ),
    );
    if (confirmed != true || !context.mounted) return;

    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) => ExamPage(examId: examId, initialDetails: exam),
      ),
    );
  }
}

class _ExamFact extends StatelessWidget {
  const _ExamFact({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      children: [
        Icon(icon, size: 20, color: theme.colorScheme.primary),
        const SizedBox(width: 8),
        Expanded(child: Text(label, style: theme.textTheme.bodyMedium)),
        Text(value, style: theme.textTheme.titleSmall),
      ],
    );
  }
}
