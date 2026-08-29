import 'package:jahat/models/course.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/widgets/cached_network_image_view.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/pages/learn/course_page.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A page that displays all the available courses.
class AllCoursesPage extends ConsumerStatefulWidget {
  /// Creates an [AllCoursesPage].
  const AllCoursesPage({super.key});

  @override
  ConsumerState<AllCoursesPage> createState() => _AllCoursesPageState();
}

class _AllCoursesPageState extends ConsumerState<AllCoursesPage> {
  final TextEditingController _searchController = TextEditingController();
  List<Course> _filteredCourses = [];
  String _selectedFilter = 'All';
  bool _isSearching = false;

  List<Course> _allCourses = [];
  bool _isLoading = true;
  bool _isRefreshing = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _fetchCourses();
    _searchController.addListener(_filterCourses);
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _fetchCourses() async {
    final apiService = ref.read(apiServiceProvider);
    bool hasCache = false;

    try {
      final cachedCourses = await apiService.getCachedCourses();
      if (cachedCourses != null && mounted) {
        setState(() {
          _allCourses =
              cachedCourses.map((data) => Course.fromJson(data)).toList();
          _filteredCourses = _applyFilter(_allCourses);
          _isLoading = false;
          _isRefreshing = true;
          _errorMessage = null;
        });
        hasCache = true;
      }
    } catch (_) {
      // Ignore cache read failures.
    }

    try {
      final coursesData = await apiService.refreshCourses();
      if (mounted) {
        setState(() {
          _allCourses =
              coursesData.map((data) => Course.fromJson(data)).toList();
          _filteredCourses = _applyFilter(_allCourses);
          _isLoading = false;
          _isRefreshing = false;
          _errorMessage = null;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          if (!hasCache) {
            _errorMessage =
                'خطا در دریافت دوره‌ها. لطفا اتصال اینترنت خود را بررسی کنید.';
            _isLoading = false;
          }
          _isRefreshing = false;
        });
      }
    }
  }

  List<Course> _applyFilter(List<Course> courses) {
    final query = _searchController.text.toLowerCase();
    return courses.where((course) {
      // Check if search query matches any of the course fields
      final titleMatches = course.title.toLowerCase().contains(query);
      final descriptionMatches =
          course.description?.toLowerCase().contains(query) ?? false;
      final instructorMatches =
          course.instructor.name.toLowerCase().contains(query);
      final levelMatches = course.level.toLowerCase().contains(query);
      final typeMatches = course.type.toLowerCase().contains(query);

      // Check if course matches search query (or if there's no search query)
      bool matchesSearch = query.isEmpty ||
          titleMatches ||
          descriptionMatches ||
          instructorMatches ||
          levelMatches ||
          typeMatches;

      // Apply filter based on selected filter chip
      bool matchesFilter = true;
      if (_selectedFilter == 'Completed') {
        matchesFilter = course.isComplete;
      } else if (_selectedFilter == 'In Progress') {
        matchesFilter =
            !course.isComplete && course.getProgressPercentage() > 0;
      }
      // For 'All', matchesFilter remains true

      return matchesSearch && matchesFilter;
    }).toList();
  }

  void _filterCourses() {
    setState(() {
      _filteredCourses = _applyFilter(_allCourses);
    });
  }

  void _onFilterChanged(String filter) {
    setState(() {
      _selectedFilter = filter;
      _filterCourses();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      appBar: AppBar(
        title: _isSearching
            ? _buildSearchBar()
            : Text(
                'همه دوره‌ها',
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
      body: Column(
        children: [
          _buildFilterChips(),
          if (_isRefreshing) const LinearProgressIndicator(minHeight: 2),
          Expanded(child: _buildCoursesGrid()),
        ],
      ),
    );
  }

  Widget _buildSearchBar() {
    return TextField(
      controller: _searchController,
      decoration: InputDecoration(
        hintText: 'جستجوی دوره‌ها...',
        hintStyle: Theme.of(context).textTheme.bodyMedium!.copyWith(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
        prefixIcon: Icon(
          Icons.search,
          color: Theme.of(context).colorScheme.onSurfaceVariant,
        ),
        suffixIcon: _searchController.text.isNotEmpty
            ? IconButton(
                icon: const Icon(
                  Icons.clear,
                  color: Colors.grey, // Fallback color
                ),
                onPressed: () {
                  _searchController.clear();
                  _filterCourses();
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
    );
  }

  Widget _buildFilterChips() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            _buildFilterChip('All', 'همه'),
            const SizedBox(width: 8),
            _buildFilterChip('Completed', 'تکمیل شده'),
            const SizedBox(width: 8),
            _buildFilterChip('In Progress', 'در حال انجام'),
          ],
        ),
      ),
    );
  }

  Widget _buildFilterChip(String filterValue, String label) {
    return FilterChip(
      label: Text(
        label,
        style: Theme.of(context).textTheme.labelLarge!.copyWith(
              color: _selectedFilter == filterValue
                  ? Theme.of(context).colorScheme.onPrimary
                  : Theme.of(context).colorScheme.onSurface,
            ),
      ),
      selected: _selectedFilter == filterValue,
      onSelected: (selected) => _onFilterChanged(filterValue),
      selectedColor: Theme.of(context).colorScheme.primary,
      checkmarkColor: Theme.of(context).colorScheme.onPrimary,
      backgroundColor: Theme.of(context).colorScheme.surfaceContainer,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      side: BorderSide(
        color: _selectedFilter == filterValue
            ? Theme.of(context).colorScheme.primary
            : Theme.of(context).colorScheme.outlineVariant,
      ),
    );
  }

  Widget _buildCoursesGrid() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_errorMessage != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.cloud_off,
              size: 64,
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
            const SizedBox(height: 16),
            Text(
              _errorMessage!,
              style: Theme.of(context).textTheme.titleMedium!.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      );
    }

    if (_filteredCourses.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.book_outlined,
              size: 64,
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
            const SizedBox(height: 16),
            Text(
              'هیچ دوره ای یافت نشد.',
              style: Theme.of(context).textTheme.titleMedium!.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      );
    }

    return GridView.builder(
      padding: const EdgeInsets.all(16.0),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 1,
        crossAxisSpacing: 16.0,
        mainAxisSpacing: 16.0,
        childAspectRatio: 1.4,
      ),
      itemCount: _filteredCourses.length,
      itemBuilder: (context, index) {
        final course = _filteredCourses[index];
        return GestureDetector(
          onTap: () {
            Navigator.push(
              context,
              MaterialPageRoute(
                builder: (context) => CoursePage(course: course),
              ),
            );
          },
          child: Card(
            elevation: 2,
            shadowColor: Colors.black.withValues(alpha: 0.1),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(12),
                  ),
                  child: CachedNetworkImageView(
                    pathSegments: course.imageUrl!.split("/"),
                    height: 100,
                    width: double.infinity,
                    fit: BoxFit.cover,
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(12.0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        course.title,
                        style: Theme.of(context)
                            .textTheme
                            .titleMedium!
                            .copyWith(fontFamily: 'IRANSans'),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 4),
                      Row(
                        children: [
                          Icon(
                            Icons.timer_outlined,
                            size: 16,
                            color: Theme.of(
                              context,
                            ).colorScheme.onSurfaceVariant,
                          ),
                          const SizedBox(width: 4),
                          Expanded(
                            child: Text(
                              course.getDurationOfCourse(),
                              style: Theme.of(context).textTheme.bodyMedium,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Icon(
                            course.isComplete
                                ? Icons.check_circle
                                : course.getProgressPercentage() > 0
                                    ? Icons.hourglass_bottom
                                    : Icons.radio_button_unchecked,
                            size: 16,
                            color: course.isComplete
                                ? Theme.of(context).colorScheme.primary
                                : Theme.of(
                                    context,
                                  ).colorScheme.onSurfaceVariant,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            course.isComplete
                                ? 'تکمیل شده'
                                : course.getProgressPercentage() > 0
                                    ? 'در حال انجام'
                                    : 'شروع نشده',
                            style: Theme.of(context)
                                .textTheme
                                .bodyMedium!
                                .copyWith(
                                  color: course.isComplete
                                      ? Theme.of(context).colorScheme.primary
                                      : Theme.of(
                                          context,
                                        ).colorScheme.onSurfaceVariant,
                                ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
