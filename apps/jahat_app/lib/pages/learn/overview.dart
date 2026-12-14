import 'dart:async';

import 'package:jahat/models/course.dart';
import 'package:jahat/models/exam_overview.dart';
import 'package:jahat/models/quiz_api_model.dart';
import 'package:jahat/pages/learn/all_courses_page.dart';
import 'package:jahat/pages/learn/all_exams_page.dart';
import 'package:jahat/pages/learn/all_mini_quizzes_page.dart';
import 'package:jahat/pages/learn/course_page.dart';
import 'package:jahat/pages/learn/quiz_detail_page.dart';
import 'package:jahat/provider/learn_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/cached_network_image_view.dart';
import 'package:jahat/widgets/template.dart';
import 'package:jahat/config/theme.dart';
import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A page that provides an overview of the user's learning content.
class LearnOverviewPage extends ConsumerStatefulWidget {
  /// Creates a [LearnOverviewPage].
  const LearnOverviewPage({super.key});

  @override
  ConsumerState<LearnOverviewPage> createState() => _LearnOverviewPageState();
}

class _LearnOverviewPageState extends ConsumerState<LearnOverviewPage> {
  final ScrollController _scrollController = ScrollController();

  List<Course> _courses = [];
  bool _isLoadingCourses = true;
  bool _isRefreshingCourses = false;
  String? _coursesErrorMessage;

  @override
  void initState() {
    super.initState();
    _fetchCourses();
    Future.microtask(() {
      ref.read(learnProviderNotifier).refreshData();
      ref.read(learnProviderNotifier).refreshOverview();
    });
    // LearnProvider fetches data on init, but we can refresh if needed.
  }

  Future<void> _fetchCourses() async {
    final apiService = ref.read(apiServiceProvider);
    bool hasCache = false;

    try {
      final cachedCourses = await apiService.getCachedCourses();
      if (cachedCourses != null && mounted) {
        setState(() {
          _courses = cachedCourses
              .map((data) => Course.fromJson(data as Map<String, dynamic>))
              .toList();
          _isLoadingCourses = false;
          _isRefreshingCourses = true;
          _coursesErrorMessage = null;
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
          _courses = coursesData
              .map((data) => Course.fromJson(data as Map<String, dynamic>))
              .toList();
          _isLoadingCourses = false;
          _isRefreshingCourses = false;
          _coursesErrorMessage = null;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          if (!hasCache) {
            _coursesErrorMessage =
                'خطا در دریافت دوره‌ها. لطفا اتصال اینترنت خود را بررسی کنید.';
            _isLoadingCourses = false;
          }
          _isRefreshingCourses = false;
        });
      }
    }
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.of(context).size;
    final isDesktop = size.width > 900;
    final isTablet = size.width > 600;

    return Template(
      pageTitle: 'یادگیری',
      child: Scaffold(
        backgroundColor: M3Theme.surface,
        body: SingleChildScrollView(
          controller: _scrollController,
          padding: EdgeInsets.symmetric(
            horizontal: isDesktop ? 24 : 16,
            vertical: 16,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _buildHeader(context),
              const SizedBox(height: 16),
              _buildSummarySection(context),
              const SizedBox(height: 24),
              _buildLessonsSection(context, isDesktop, isTablet),
              const SizedBox(height: 32),
              _buildExamsSection(context, isDesktop, isTablet),
              const SizedBox(height: 32),
              _buildMiniQuizzesSection(context, isDesktop, isTablet),
              const SizedBox(height: 100),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'یادگیری',
          style: M3Theme.headlineMedium.copyWith(fontFamily: 'IRANYekan'),
        ),
        const SizedBox(height: 4),
        Text(
          'محتوای آموزشی شما',
          style: M3Theme.bodyMedium.copyWith(fontFamily: 'IRANSans'),
        ),
      ],
    );
  }

  Widget _buildSummarySection(BuildContext context) {
    final learnState = ref.watch(learnProviderNotifier);
    final overview = learnState.overview;

    if (learnState.isOverviewLoading && overview == null) {
      return Row(
        children: List.generate(
          3,
          (index) => Expanded(
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: index == 1 ? 8.0 : 0.0),
              child: Card(
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(14.0),
                  child: Column(
                    children: const [
                      JahatSkeleton.circle(size: 28),
                      SizedBox(height: 8),
                      JahatSkeleton(width: 40, height: 16),
                      SizedBox(height: 6),
                      JahatSkeleton(width: 60, height: 10),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }

    if (learnState.overviewError != null) {
      return Card(
        elevation: 0,
        color: M3Theme.errorContainer,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        child: Padding(
          padding: const EdgeInsets.all(16.0),
          child: Row(
            children: [
              const Icon(Icons.error_outline, color: M3Theme.error),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  learnState.overviewError ?? 'خطا در دریافت خلاصه',
                  style: M3Theme.bodyMedium.copyWith(fontFamily: 'IRANSans'),
                ),
              ),
            ],
          ),
        ),
      );
    }

    if (overview == null) {
      return const SizedBox.shrink();
    }

    final completionText = '${overview.completionRate.toStringAsFixed(0)}%';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(
              Icons.insights_outlined,
              size: 20,
              color: M3Theme.onSurfaceVariant,
            ),
            const SizedBox(width: 8),
            Text(
              'خلاصه یادگیری',
              style: M3Theme.titleMedium.copyWith(fontFamily: 'IRANYekan'),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            _SummaryCard(
              title: 'دوره‌های فعال',
              value: overview.activeCoursesCount.toString(),
              icon: Icons.menu_book_outlined,
            ),
            _SummaryCard(
              title: 'نرخ تکمیل',
              value: completionText,
              icon: Icons.bar_chart_outlined,
            ),
          ],
        ),
        if (overview.weakSkills.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(
            'مهارت‌های ضعیف',
            style: M3Theme.titleMedium.copyWith(
              fontFamily: 'IRANYekan',
              fontSize: 14,
            ),
          ),
          const SizedBox(height: 4),
          Wrap(
            spacing: 4,
            runSpacing: 4,
            children: overview.weakSkills
                .map(
                  (skill) => Chip(
                    label: Text(skill),
                    backgroundColor: M3Theme.surfaceContainerHighest,
                  ),
                )
                .toList(),
          ),
        ],
        if (overview.upcomingExams.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(
            'امتحان‌های پیش‌رو',
            style: M3Theme.titleMedium.copyWith(
              fontFamily: 'IRANYekan',
              fontSize: 14,
            ),
          ),
          const SizedBox(height: 4),
          Column(
            children: overview.upcomingExams.map((exam) {
              final date = _formatDate(exam.startTime);
              return Card(
                elevation: 0,
                color: M3Theme.surface,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                  side: BorderSide(color: M3Theme.outlineVariant),
                ),
                margin: const EdgeInsets.symmetric(vertical: 6),
                child: ListTile(
                  leading: const Icon(Icons.quiz_outlined),
                  title: Text(
                    exam.title,
                    style: M3Theme.bodyLarge.copyWith(fontFamily: 'IRANSans'),
                  ),
                  subtitle: Text(
                    '$date • ${exam.durationMinutes} دقیقه',
                    style: M3Theme.bodyMedium.copyWith(fontFamily: 'IRANSans'),
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ],
    );
  }

  String _formatDate(String value) {
    final parsed = DateTime.tryParse(value);
    if (parsed == null) {
      return value;
    }
    final y = parsed.year.toString().padLeft(4, '0');
    final m = parsed.month.toString().padLeft(2, '0');
    final d = parsed.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }

  Widget _buildLessonsSection(
    BuildContext context,
    bool isDesktop,
    bool isTablet,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(
              Icons.play_circle_outline,
              size: 20,
              color: M3Theme.onSurfaceVariant,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'درس ها',
                style: M3Theme.titleMedium.copyWith(fontFamily: 'IRANYekan'),
              ),
            ),
            TextButton(
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) => const AllCoursesPage(),
                  ),
                );
              },
              child: Text(
                'مشاهده همه',
                style: M3Theme.labelLarge.copyWith(
                  color: M3Theme.primary,
                  fontFamily: 'IRANSans',
                ),
              ),
            ),
          ],
        ),
        if (_isRefreshingCourses) ...[
          const SizedBox(height: 8),
          const LinearProgressIndicator(minHeight: 2),
        ],
        const SizedBox(height: 16),
        SizedBox(
          height: isDesktop ? 220 : 200,
          child: _isLoadingCourses
              ? ListView.separated(
                  scrollDirection: Axis.horizontal,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: 3,
                  separatorBuilder: (_, _) => const SizedBox(width: 16),
                  itemBuilder: (_, _) => Container(
                    width: 240,
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.surface,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: const [
                        JahatSkeleton(
                          width: 240,
                          height: 100,
                          borderRadius: BorderRadius.vertical(
                            top: Radius.circular(12),
                          ),
                        ),
                        Padding(
                          padding: EdgeInsets.all(10),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              JahatSkeleton(width: 140, height: 14),
                              SizedBox(height: 8),
                              JahatSkeleton(width: 90, height: 10),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                )
              : _coursesErrorMessage != null
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.cloud_off,
                        size: 48,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        _coursesErrorMessage ?? 'خطا در بارگذاری دوره‌ها.',
                        style: Theme.of(context).textTheme.titleMedium,
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                )
              : _courses.isEmpty
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.school_outlined,
                        size: 48,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'هیچ دوره ای در دسترس نیست.',
                        style: Theme.of(context).textTheme.titleMedium,
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                )
              : _AutoScrollingSlider(
                  children: _courses
                      .map((course) => CourseCard(course: course))
                      .toList(),
                ),
        ),
      ],
    );
  }

  Widget _buildExamsSection(
    BuildContext context,
    bool isDesktop,
    bool isTablet,
  ) {
    final learnState = ref.watch(learnProviderNotifier);
    final exams = learnState.exams.map((e) {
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

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(
              Icons.quiz_outlined,
              size: 20,
              color: M3Theme.onSurfaceVariant,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'امتحانات',
                style: M3Theme.titleMedium.copyWith(fontFamily: 'IRANYekan'),
              ),
            ),
            TextButton(
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (context) => const AllExamsPage()),
                );
              },
              child: Text(
                'مشاهده همه',
                style: M3Theme.labelLarge.copyWith(
                  color: M3Theme.primary,
                  fontFamily: 'IRANSans',
                ),
              ),
            ),
          ],
        ),
        if (learnState.isRefreshing) ...[
          const SizedBox(height: 8),
          const LinearProgressIndicator(minHeight: 2),
        ],
        const SizedBox(height: 16),
        SizedBox(
          height: isDesktop ? 160 : 140,
          child: learnState.isLoading && learnState.exams.isEmpty
              ? ListView.separated(
                  scrollDirection: Axis.horizontal,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: 3,
                  separatorBuilder: (_, _) => const SizedBox(width: 16),
                  itemBuilder: (_, _) => Container(
                    width: 220,
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.surface,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                      children: const [
                        JahatSkeleton(width: 120, height: 14),
                        JahatSkeleton(width: 80, height: 10),
                        JahatSkeleton.pill(width: 60, height: 22),
                      ],
                    ),
                  ),
                )
              : exams.isEmpty
              ? Center(child: Text('هیچ امتحانی موجود نیست'))
              : _AutoScrollingSlider(
                  children: exams.map((exam) => _ExamCard(exam: exam)).toList(),
                ),
        ),
      ],
    );
  }

  Widget _buildMiniQuizzesSection(
    BuildContext context,
    bool isDesktop,
    bool isTablet,
  ) {
    final learnState = ref.watch(learnProviderNotifier);
    final quizzes = learnState.quizzes;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(
              Icons.psychology_outlined,
              size: 20,
              color: M3Theme.onSurfaceVariant,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'کوئیزهای کوچک',
                style: M3Theme.titleMedium.copyWith(fontFamily: 'IRANYekan'),
              ),
            ),
            TextButton(
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) => const AllMiniQuizzesPage(),
                  ),
                );
              },
              child: Text(
                'مشاهده همه',
                style: M3Theme.labelLarge.copyWith(
                  color: M3Theme.primary,
                  fontFamily: 'IRANSans',
                ),
              ),
            ),
          ],
        ),
        if (learnState.isRefreshing) ...[
          const SizedBox(height: 8),
          const LinearProgressIndicator(minHeight: 2),
        ],
        const SizedBox(height: 16),
        SizedBox(
          height: isDesktop ? 160 : 140,
          child: learnState.isLoading && learnState.quizzes.isEmpty
              ? ListView.separated(
                  scrollDirection: Axis.horizontal,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: 3,
                  separatorBuilder: (_, _) => const SizedBox(width: 16),
                  itemBuilder: (_, _) => Container(
                    width: 220,
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.surface,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                      children: const [
                        JahatSkeleton(width: 130, height: 14),
                        JahatSkeleton(width: 90, height: 10),
                        JahatSkeleton.pill(width: 60, height: 22),
                      ],
                    ),
                  ),
                )
              : quizzes.isEmpty
              ? Center(child: Text('هیچ کوییزی موجود نیست'))
              : _AutoScrollingSlider(
                  children: quizzes
                      .map((quiz) => _QuizCard(quiz: quiz))
                      .toList(),
                ),
        ),
      ],
    );
  }
}

class _SummaryCard extends StatelessWidget {
  final String title;
  final String value;
  final IconData icon;

  const _SummaryCard({
    required this.title,
    required this.value,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 140,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: M3Theme.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: M3Theme.outlineVariant),
        boxShadow: M3Theme.elevation1,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: M3Theme.primary),
          const SizedBox(height: 8),
          Text(
            title,
            style: M3Theme.bodyMedium.copyWith(
              fontFamily: 'IRANSans',
              fontSize: 12,
            ),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 8),
          Text(
            value,
            style: M3Theme.titleLarge.copyWith(fontFamily: 'IRANYekan'),
          ),
        ],
      ),
    );
  }
}

// Auto-scrolling slider widget
class _AutoScrollingSlider extends StatefulWidget {
  final List<Widget> children;

  const _AutoScrollingSlider({required this.children});

  @override
  State<_AutoScrollingSlider> createState() => _AutoScrollingSliderState();
}

class _AutoScrollingSliderState extends State<_AutoScrollingSlider>
    with AutomaticKeepAliveClientMixin {
  late PageController _pageController;
  late Timer _timer;
  int _currentPage = 0;

  @override
  void initState() {
    super.initState();
    _pageController = PageController(initialPage: 0, viewportFraction: 0.85);

    // Start auto-scrolling timer
    _timer = Timer.periodic(const Duration(seconds: 3), (timer) {
      if (_pageController.hasClients && widget.children.isNotEmpty) {
        int nextPage = (_currentPage + 1) % widget.children.length;
        _pageController.animateToPage(
          nextPage,
          duration: const Duration(milliseconds: 500),
          curve: Curves.easeInOut,
        );
      }
    });
  }

  @override
  void dispose() {
    _timer.cancel();
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context); // Required for AutomaticKeepAliveClientMixin

    return PageView.builder(
      controller: _pageController,
      onPageChanged: (index) {
        setState(() {
          _currentPage = index;
        });
      },
      itemCount: widget.children.length,
      itemBuilder: (context, index) {
        return Padding(
          padding: const EdgeInsets.symmetric(horizontal: 6),
          child: widget.children[index],
        );
      },
    );
  }

  @override
  bool get wantKeepAlive => true;
}

// Course Card with thumbnail
/// A card that displays an overview of a course.
class CourseCard extends StatelessWidget {
  /// The course to display.
  final Course course;

  /// Creates a [CourseCard].
  const CourseCard({super.key, required this.course});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(builder: (context) => CoursePage(course: course)),
        );
      },
      child: Container(
        width: 280,
        decoration: BoxDecoration(
          color: M3Theme.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: M3Theme.outlineVariant),
          boxShadow: M3Theme.elevation1,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(12),
                  ),
                  child: CachedNetworkImageView(
                    pathSegments: course.imageUrl!.split('/'),
                    width: double.infinity,
                    height: 100,
                    fit: BoxFit.cover,
                    placeholder: const JahatSkeleton(
                      width: double.infinity,
                      height: 100,
                      borderRadius: BorderRadius.vertical(
                        top: Radius.circular(12),
                      ),
                    ),
                    errorWidget: Container(
                      width: double.infinity,
                      height: 100,
                      color: Colors.grey[300],
                      child: Icon(Icons.broken_image, color: Colors.grey[600]),
                    ),
                  ),
                ),
                if (course.isComplete)
                  Positioned(
                    top: 8,
                    right: 8,
                    child: Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        color: M3Theme.primary,
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: const Icon(
                        Icons.check,
                        color: M3Theme.onPrimary,
                        size: 14,
                      ),
                    ),
                  ),
                Positioned(
                  bottom: 8,
                  right: 8,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: M3Theme.surface,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      course.getDurationOfCourse(),
                      style: M3Theme.labelSmall.copyWith(
                        color: M3Theme.onSurface,
                        fontFamily: 'IRANSans',
                      ),
                    ),
                  ),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    course.title,
                    style: M3Theme.titleMedium.copyWith(fontFamily: 'IRANSans'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${course.getProgressPercentage()}%',
                    style: M3Theme.bodyMedium.copyWith(
                      color: course.isComplete
                          ? M3Theme.primary
                          : M3Theme.onSurfaceVariant,
                      fontFamily: 'IRANSans',
                    ),
                  ),
                  const SizedBox(height: 8),
                  if (course.isComplete)
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: 1.0,
                        backgroundColor: M3Theme.outlineVariant,
                        valueColor: const AlwaysStoppedAnimation<Color>(
                          M3Theme.primary,
                        ),
                        minHeight: 4,
                      ),
                    )
                  else
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: 0.65,
                        backgroundColor: M3Theme.outlineVariant,
                        valueColor: const AlwaysStoppedAnimation<Color>(
                          M3Theme.primary,
                        ),
                        minHeight: 4,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// Exam Card
class _ExamCard extends StatelessWidget {
  final ExamOverview exam;

  const _ExamCard({required this.exam});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 280,
      decoration: BoxDecoration(
        color: M3Theme.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: M3Theme.outlineVariant),
        boxShadow: M3Theme.elevation1,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: exam.hasGrade
                  ? M3Theme.primaryContainer
                  : M3Theme.warningContainer,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(12),
              ),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.quiz_outlined,
                  color: exam.hasGrade ? M3Theme.primary : M3Theme.warning,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    exam.title,
                    style: M3Theme.titleMedium.copyWith(
                      color: exam.hasGrade ? M3Theme.primary : M3Theme.warning,
                      fontFamily: 'IRANSans',
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.calendar_today,
                      size: 16,
                      color: M3Theme.onSurfaceVariant,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      exam.date,
                      style: M3Theme.bodyMedium.copyWith(
                        fontFamily: 'IRANSans',
                      ),
                    ),
                    const SizedBox(width: 12),
                    Icon(
                      Icons.timer, // Changed to timer icon as we are showing duration now
                      size: 16,
                      color: M3Theme.onSurfaceVariant,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      exam.duration,
                      style: M3Theme.bodyMedium.copyWith(
                        fontFamily: 'IRANSans',
                      ),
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
                        color: M3Theme.primary,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'نمره: ${exam.grade}',
                        style: M3Theme.bodyMedium.copyWith(
                          color: M3Theme.primary,
                          fontFamily: 'IRANSans',
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// Quiz Card
class _QuizCard extends StatelessWidget {
  final QuizApiModel quiz;

  const _QuizCard({required this.quiz});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(builder: (context) => QuizDetailPage(quiz: quiz)),
        );
      },
      child: Container(
        width: 280,
        decoration: BoxDecoration(
          color: M3Theme.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: M3Theme.outlineVariant),
          boxShadow: M3Theme.elevation1,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: const BoxDecoration(
                color: M3Theme.warningContainer,
                borderRadius: BorderRadius.vertical(top: Radius.circular(12)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.psychology_outlined, color: M3Theme.warning),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      quiz.title,
                      style: M3Theme.titleMedium.copyWith(
                        color: M3Theme.warning,
                        fontFamily: 'IRANSans',
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(
                        Icons.question_answer,
                        size: 16,
                        color: M3Theme.onSurfaceVariant,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '-',
                        style: M3Theme.bodyMedium.copyWith(
                          fontFamily: 'IRANSans',
                        ),
                      ),
                      const SizedBox(width: 12),
                      Icon(
                        Icons.timer,
                        size: 16,
                        color: M3Theme.onSurfaceVariant,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '-',
                        style: M3Theme.bodyMedium.copyWith(
                          fontFamily: 'IRANSans',
                        ),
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
                      style: M3Theme.bodyMedium.copyWith(
                        fontFamily: 'IRANSans',
                        color: M3Theme.onSurfaceVariant,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
