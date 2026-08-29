import 'package:jahat/models/quiz_api_model.dart';
import 'package:jahat/provider/learn_provider.dart';
import 'package:jahat/pages/learn/quiz_detail_page.dart';
import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A page that displays all the available mini-quizzes.
class AllMiniQuizzesPage extends ConsumerStatefulWidget {
  /// Creates an [AllMiniQuizzesPage].
  const AllMiniQuizzesPage({super.key});

  @override
  ConsumerState<AllMiniQuizzesPage> createState() => _AllMiniQuizzesPageState();
}

class _AllMiniQuizzesPageState extends ConsumerState<AllMiniQuizzesPage> {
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

    final allQuizzes = learnState.quizzes;

    // Filter quizzes
    final filteredQuizzes = allQuizzes.where((quiz) {
      final query = _searchController.text.toLowerCase();
      final titleMatches = quiz.title.toLowerCase().contains(query);
      if (_selectedFilter == 'All') {
        return titleMatches;
      }
      // Filters removed
      return false;
    }).toList();

    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      appBar: AppBar(
        title: _isSearching
            ? _buildSearchBar()
            : Text(
                'همه کوئیزهای کوچک',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge!.copyWith(fontFamily: 'IRANYekan'),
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
            // _buildFilterChips(),
            Expanded(
              child: learnState.isLoading && allQuizzes.isEmpty
                  ? const Center(child: CircularProgressIndicator())
                  : _buildQuizzesList(filteredQuizzes),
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
        hintText: 'جستجوی کوئیزها...',
        hintStyle: Theme.of(context).textTheme.bodyMedium!.copyWith(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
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
      style: Theme.of(context).textTheme.bodyLarge!.copyWith(
            color: Theme.of(context).colorScheme.onSurface,
          ),
      onChanged: (value) {
        setState(() {});
      },
    );
  }

  // Widget _buildFilterChips() { ... }

  Widget _buildQuizzesList(List<QuizApiModel> quizzes) {
    if (quizzes.isEmpty) {
      return Center(
        child: Text(
          'No quizzes found.',
          style: Theme.of(context).textTheme.bodyLarge,
        ),
      );
    }
    return ListView.builder(
      padding: const EdgeInsets.all(16.0),
      itemCount: quizzes.length,
      itemBuilder: (context, index) {
        final quiz = quizzes[index];
        return Card(
          elevation: 2,
          shadowColor: Colors.black.withValues(alpha: 0.1),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          child: InkWell(
            onTap: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => QuizDetailPage(quiz: quiz),
                ),
              );
            },
            child: Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    quiz.title,
                    style: Theme.of(
                      context,
                    ).textTheme.titleMedium!.copyWith(fontFamily: 'IRANSans'),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Icon(
                        Icons.question_answer,
                        size: 16,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '-',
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
                        '-',
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                    ],
                  ),
                  if (quiz.description != null &&
                      quiz.description!.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(
                      quiz.description!,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                            color:
                                Theme.of(context).colorScheme.onSurfaceVariant,
                          ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
