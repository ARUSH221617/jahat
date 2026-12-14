import 'package:jahat/models/exam_overview.dart';
import 'package:jahat/provider/learn_provider.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A page that displays all the available exams.
class AllExamsPage extends ConsumerStatefulWidget {
  /// Creates an [AllExamsPage].
  const AllExamsPage({super.key});

  @override
  ConsumerState<AllExamsPage> createState() => _AllExamsPageState();
}

class _AllExamsPageState extends ConsumerState<AllExamsPage> {
  final TextEditingController _searchController = TextEditingController();
  final String _selectedFilter = 'All';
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
        date: e.startTime.split('T')[0],
        duration: '${e.durationMinutes} دقیقه',
        grade: '-',
        hasGrade: false,
        quizCount: quizCount,
      );
    }).toList();

    // Filter exams
    final filteredExams = allExams.where((exam) {
      final query = _searchController.text.toLowerCase();
      final titleMatches = exam.title.toLowerCase().contains(query);
      if (_selectedFilter == 'All') {
        return titleMatches;
      }
      // Filters removed as grade data is not linked to exams
      // else if (_selectedFilter == 'Graded') {
      //   return titleMatches && exam.hasGrade;
      // } else if (_selectedFilter == 'Not Graded') {
      //   return titleMatches && !exam.hasGrade;
      // }
      return false;
    }).toList();

    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      appBar: AppBar(
        title: _isSearching
            ? _buildSearchBar()
            : Text(
                'همه امتحانات',
                style: Theme.of(context).textTheme.titleLarge!
                    .copyWith(fontFamily: 'IRANYekan'),
              ),
        backgroundColor: Theme.of(context).colorScheme.surface,
        elevation: 0,
        iconTheme: IconThemeData(
          color: Theme.of(context).colorScheme.onSurface,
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
            // _buildFilterChips(), // Removed filter chips
            Expanded(
              child: learnState.isLoading && allExams.isEmpty
                  ? const LoadingState.list(itemCount: 5, itemHeight: 88)
                  : _buildExamsList(filteredExams),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSearchBar() {
    return TextField(
      controller: _searchController,
      decoration: InputDecoration(
        hintText: 'جستجوی امتحانات...',
        hintStyle: Theme.of(context).textTheme.bodyMedium!
            .copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant),
        prefixIcon: Icon(
          Icons.search,
          color: Theme.of(context).colorScheme.onSurfaceVariant,
        ),
        suffixIcon: _searchController.text.isNotEmpty
            ? IconButton(
                icon: const Icon(Icons.clear, color: Colors.grey),
                onPressed: () {
                  _searchController.clear();
                  setState(() {});
                },
              )
            : null,
        border: InputBorder.none,
        filled: true,
        fillColor: Theme.of(context).colorScheme.surfaceContainer,
      ),
      style: Theme.of(context).textTheme.bodyLarge!
          .copyWith(color: Theme.of(context).colorScheme.onSurface),
      onChanged: (value) {
        setState(() {});
      },
    );
  }

  // Filter chips removed
  // Widget _buildFilterChips() { ... }
  // Widget _buildFilterChip(String filterValue, String label) { ... }

  Widget _buildExamsList(List<ExamOverview> exams) {
    if (exams.isEmpty) {
      return Center(
        child: Text(
          'هیچ امتحانی یافت نشد',
          style: Theme.of(context).textTheme.bodyLarge,
        ),
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.all(16.0),
      itemCount: exams.length,
      itemBuilder: (context, index) {
        final exam = exams[index];
        return Card(
          elevation: 2,
          shadowColor: Colors.black.withValues(alpha: 0.1),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  exam.title,
                  style: Theme.of(context).textTheme.titleMedium!
                      .copyWith(fontFamily: 'IRANSans'),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Icon(
                      Icons.calendar_today,
                      size: 16,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      exam.date,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    const SizedBox(width: 16),
                    Icon(
                      Icons.timer,
                      size: 16,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      exam.duration,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                if (exam.hasGrade)
                  Row(
                    children: [
                      Icon(
                        Icons.emoji_events_outlined,
                        size: 16,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'نمره: ${exam.grade}',
                        style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                          color: Theme.of(context).colorScheme.primary,
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}
