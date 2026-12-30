import 'package:jahat/models/exam_overview.dart';
import 'package:jahat/pages/exam/exam_preview_page.dart';
import 'package:jahat/provider/learn_provider.dart';
import 'package:jahat/utils/jdf.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A page that displays the user's exams.
class ExamsPage extends ConsumerStatefulWidget {
  /// Creates an [ExamsPage].
  const ExamsPage({super.key});

  @override
  ConsumerState<ExamsPage> createState() => _ExamsPageState();
}

class _ExamsPageState extends ConsumerState<ExamsPage> {
  final TextEditingController _searchController = TextEditingController();
  bool _isSearching = false;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final learnState = ref.watch(learnProviderNotifier);

    // Map API models to UI models
    final allExams = learnState.exams.map((e) {
      final quizCount = learnState.quizzes
          .where((q) => q.courseId == e.courseId)
          .length;
      return ExamOverview(
        id: e.id,
        title: e.title,
        date: _formatExamDate(e.startTime),
        duration: '${e.durationMinutes} دقیقه',
        grade: '-',
        hasGrade: false,
        quizCount: quizCount,
      );
    }).toList();

    // Filter exams
    final filteredExams = allExams.where((exam) {
      final query = _searchController.text.toLowerCase();
      return exam.title.toLowerCase().contains(query);
    }).toList();

    return Template(
      pageTitle: 'امتحانات',
      showBackButton: true,
      child: Scaffold(
        backgroundColor: Theme.of(context).colorScheme.surface,
        appBar: AppBar(
          backgroundColor: Theme.of(context).colorScheme.surface,
          elevation: 0,
          automaticallyImplyLeading: false,
          title: _isSearching
              ? _buildSearchBar()
              : Text(
                  'لیست امتحانات',
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    fontFamily: 'IRANYekan',
                    fontWeight: FontWeight.bold,
                  ),
                ),
          actions: [
            IconButton(
              icon: Icon(_isSearching ? Icons.close : Icons.search),
              onPressed: () {
                setState(() {
                  _isSearching = !_isSearching;
                  if (!_isSearching) {
                    _searchController.clear();
                  }
                });
              },
            ),
          ],
        ),
        body: RefreshIndicator(
          onRefresh: () async {
            await ref.read(learnProviderNotifier).refreshData();
          },
          child: Column(
            children: [
              Expanded(
                child: learnState.isLoading && allExams.isEmpty
                    ? const LoadingState.list(itemCount: 5, itemHeight: 88)
                    : _buildExamsList(filteredExams),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _formatExamDate(String startTime) {
    final date = DateTime.tryParse(startTime.trim())?.toLocal();
    if (date == null) return 'نامشخص';

    final jalali = gregorianToJalali(date.year, date.month, date.day);
    return jalali
        .map((part) => part.toString().padLeft(2, '0'))
        .join('/')
        .toPersianDigits();
  }

  Widget _buildSearchBar() {
    return TextField(
      controller: _searchController,
      decoration: InputDecoration(
        hintText: 'جستجوی امتحانات...',
        hintStyle: Theme.of(context).textTheme.bodyMedium?.copyWith(
          color: Theme.of(context).colorScheme.onSurfaceVariant,
          fontFamily: 'IRANSans',
        ),
        border: InputBorder.none,
      ),
      style: Theme.of(context).textTheme.bodyLarge
          ?.copyWith(fontFamily: 'IRANSans'),
      onChanged: (value) {
        setState(() {});
      },
    );
  }

  Widget _buildExamsList(List<ExamOverview> exams) {
    if (exams.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.quiz_outlined,
              size: 64,
              color: Theme.of(context).colorScheme.outline,
            ),
            const SizedBox(height: 16),
            Text(
              'هیچ امتحانی یافت نشد',
              style: Theme.of(context).textTheme.bodyLarge
                  ?.copyWith(fontFamily: 'IRANSans'),
            ),
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16.0, 8.0, 16.0, 96.0),
      itemCount: exams.length,
      itemBuilder: (context, index) {
        final exam = exams[index];
        return _ExamListItem(exam: exam);
      },
    );
  }
}

class _ExamListItem extends StatelessWidget {
  final ExamOverview exam;

  const _ExamListItem({required this.exam});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colorScheme = theme.colorScheme;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: colorScheme.outlineVariant, width: 1),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () {
            Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => ExamPreviewPage(examId: exam.id),
              ),
            );
          },
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.all(16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: exam.hasGrade
                            ? colorScheme.primaryContainer
                            : colorScheme.tertiaryContainer,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(
                        Icons.assignment_outlined,
                        color: exam.hasGrade
                            ? colorScheme.primary
                            : colorScheme.tertiary,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        exam.title,
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontFamily: 'IRANSans',
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    if (exam.hasGrade)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: colorScheme.primary.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          'نمره: ${exam.grade}',
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: colorScheme.primary,
                            fontFamily: 'IRANSans',
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    _InfoChip(
                      icon: Icons.calendar_today_outlined,
                      label: exam.date,
                    ),
                    const SizedBox(width: 16),
                    _InfoChip(icon: Icons.timer_outlined, label: exam.duration),
                    const SizedBox(width: 16),
                    _InfoChip(
                      icon: Icons.quiz_outlined,
                      label: '${exam.quizCount} کوییز',
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _InfoChip extends StatelessWidget {
  final IconData icon;
  final String label;

  const _InfoChip({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(
          icon,
          size: 16,
          color: Theme.of(context).colorScheme.onSurfaceVariant,
        ),
        const SizedBox(width: 4),
        Text(
          label,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
            color: Theme.of(context).colorScheme.onSurfaceVariant,
            fontFamily: 'IRANSans',
          ),
        ),
      ],
    );
  }
}
