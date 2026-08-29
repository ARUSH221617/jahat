import 'package:jahat/models/user_activity.dart';
import 'package:jahat/provider/dashboard_provider.dart';
import 'package:jahat/utils/jdf.dart';
import 'package:jahat/utils/notification_date_formatter.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:jahat/widgets/template.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:jahat/config/theme.dart'
    as theme_provider; // Import the central theme
import 'package:jahat/widgets/surface_card.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A page that displays the user's dashboard.
class DashboardPage extends ConsumerStatefulWidget {
  /// Creates a [DashboardPage].
  const DashboardPage({super.key});

  @override
  ConsumerState<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends ConsumerState<DashboardPage> {
  final ScrollController _scrollController = ScrollController();

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final dashboardState = ref.watch(dashboardProviderNotifier);
    final size = MediaQuery.of(context).size;
    final isDesktop = size.width > 900;
    final isTablet = size.width > 600;

    return Template(
      pageTitle: 'داشبورد',
      child: Scaffold(
        backgroundColor: Theme.of(context).colorScheme.surface,
        body: dashboardState.isLoading && dashboardState.stats == null
            ? const Center(child: CircularProgressIndicator())
            : SingleChildScrollView(
                controller: _scrollController,
                padding: EdgeInsets.symmetric(
                  horizontal: isDesktop ? 24 : 16,
                  vertical: 16,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildHeader(context),
                    const SizedBox(height: 24),
                    _buildStatsGrid(
                        context, isDesktop, isTablet, dashboardState),
                    const SizedBox(height: 32),
                    _buildQuickActions(context, isDesktop),
                    const SizedBox(height: 32),
                    _buildNotifications(context, dashboardState),
                    const SizedBox(height: 32),
                    _buildAnalytics(context, isDesktop, dashboardState),
                    const SizedBox(height: 32),
                    _buildRecentActivity(context, isDesktop, dashboardState),
                    const SizedBox(height: 100),
                  ],
                ),
              ),
      ),
    );
  }

  Widget _buildHeader(BuildContext context) {
    final hour = DateTime.now().hour;
    final greeting = hour < 12
        ? 'صبح بخیر'
        : hour < 18
            ? 'روز بخیر'
            : 'عصر بخیر';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          greeting,
          style: Theme.of(context)
              .textTheme
              .headlineMedium!
              .copyWith(fontFamily: 'IRANYekan'),
        ),
        const SizedBox(height: 4),
        Text(
          'خلاصه عملکرد شما',
          style: Theme.of(context)
              .textTheme
              .bodyMedium!
              .copyWith(fontFamily: 'IRANSans'),
        ),
      ],
    );
  }

  Widget _buildStatsGrid(BuildContext context, bool isDesktop, bool isTablet,
      DashboardState state) {
    final stats = [
      _StatData(
        'میانگین',
        state.stats?.averageGrade.toString() ?? '-',
        'نمره',
        Icons.school_outlined,
        Theme.of(context).colorScheme.primary,
        Theme.of(context).colorScheme.primaryContainer,
      ),
      _StatData(
        'دروس',
        state.stats?.activeCoursesCount.toString() ?? '-',
        'فعال',
        Icons.book_outlined,
        Theme.of(context).colorScheme.primary,
        Theme.of(context).colorScheme.surfaceContainer,
      ),
      _StatData(
        'تکالیف',
        state.stats?.assignmentsLeft.toString() ?? '-',
        'باقیمانده',
        Icons.assignment_outlined,
        theme_provider.M3Theme.warning, // Using central theme for warning
        theme_provider.M3Theme
            .warningContainer, // Using central theme for warningContainer
      ),
      _StatData(
        'امتحان',
        state.stats?.daysUntilExams.toString() ?? '-',
        'روز مانده',
        Icons.event_outlined,
        Theme.of(context).colorScheme.error,
        Theme.of(context).colorScheme.errorContainer,
      ),
    ];

    // Calculate appropriate aspect ratio based on screen size
    double aspectRatio;
    if (isDesktop) {
      aspectRatio = 1.6;
    } else if (isTablet) {
      aspectRatio = 1.5;
    } else {
      aspectRatio = 1.4;
    }

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: isDesktop ? 4 : 2,
        crossAxisSpacing: 12,
        mainAxisSpacing: 12,
        childAspectRatio: aspectRatio,
      ),
      itemCount: stats.length,
      itemBuilder: (context, index) => _StatCard(stat: stats[index]),
    );
  }

  Widget _buildQuickActions(BuildContext context, bool isDesktop) {
    final actions = [
      _ActionData('آموزش', Icons.school_outlined, "learn"),
      _ActionData('گفتگو', Icons.chat_bubble_outline, "chat"),
      _ActionData('امتحانات', Icons.quiz_outlined, "exams"),
      _ActionData('گزارشات', Icons.analytics_outlined, "reports"),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'دسترسی سریع',
          style: Theme.of(context)
              .textTheme
              .titleMedium!
              .copyWith(fontFamily: 'IRANYekan'),
        ),
        const SizedBox(height: 16),
        SizedBox(
          height: 80,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: actions.length,
            separatorBuilder: (context, index) => const SizedBox(width: 12),
            itemBuilder: (context, index) =>
                _ActionChip(action: actions[index]),
          ),
        ),
      ],
    );
  }

  Widget _buildNotifications(BuildContext context, DashboardState state) {
    return SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.notifications_outlined,
                size: 20,
                color: Color(0xFF49454F), // Using onSurfaceVariant
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'اعلان‌ها',
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium!
                      .copyWith(fontFamily: 'IRANYekan'),
                ),
              ),
              TextButton(
                onPressed: () {
                  context.goNamed("notifications");
                },
                child: Text(
                  'مشاهده همه',
                  style: Theme.of(context).textTheme.labelLarge!.copyWith(
                        color: Theme.of(context).colorScheme.primary,
                        fontFamily: 'IRANSans',
                      ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (state.notifications.isEmpty)
            Padding(
              padding: const EdgeInsets.all(8.0),
              child: Text(
                'هیچ اعلانی وجود ندارد',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            )
          else
            ...state.notifications.take(3).map((n) => _NotificationTile(
                  title: n.title,
                  time: NotificationDateFormatter.format(n.createdAt),
                  isNew: !n.isRead,
                  color: n.type == 'warning'
                      ? theme_provider.M3Theme.warning
                      : Theme.of(context).colorScheme.primary,
                )),
        ],
      ),
    );
  }

  Widget _buildAnalytics(
      BuildContext context, bool isDesktop, DashboardState state) {
    if (isDesktop) {
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: _buildProgressChart(state)),
          const SizedBox(width: 16),
          Expanded(child: _buildGradeChart(state)),
        ],
      );
    }

    return Column(
      children: [
        _buildProgressChart(state),
        const SizedBox(height: 16),
        _buildGradeChart(state),
      ],
    );
  }

  Widget _buildProgressChart(DashboardState state) {
    final sortedProgress = [...state.progress]
      ..sort((a, b) => a.timestamp.compareTo(b.timestamp));
    final progressSpots = sortedProgress
        .asMap()
        .entries
        .map((e) => FlSpot(e.key.toDouble(), e.value.score))
        .toList();

    final labelStep = _calculateLabelStep(sortedProgress.length);

    return SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'روند پیشرفت',
            style: Theme.of(context)
                .textTheme
                .titleMedium!
                .copyWith(fontFamily: 'IRANYekan'),
          ),
          const SizedBox(height: 20),
          SizedBox(
            height: 160,
            child: LineChart(
              LineChartData(
                gridData: FlGridData(
                  show: true,
                  drawVerticalLine: false,
                  horizontalInterval: 5,
                  getDrawingHorizontalLine: (value) => FlLine(
                    color: Theme.of(context).colorScheme.outlineVariant,
                    strokeWidth: 1,
                    dashArray: [5, 5],
                  ),
                ),
                titlesData: FlTitlesData(
                  leftTitles: const AxisTitles(
                    sideTitles: SideTitles(showTitles: false),
                  ),
                  rightTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      interval: 5,
                      reservedSize: 30,
                      getTitlesWidget: (value, meta) => Text(
                        value.toInt().toString(),
                        style: Theme.of(context).textTheme.labelSmall!,
                      ),
                    ),
                  ),
                  topTitles: const AxisTitles(
                    sideTitles: SideTitles(showTitles: false),
                  ),
                  bottomTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      reservedSize: 30,
                      getTitlesWidget: (value, meta) {
                        final idx = value.toInt();
                        if (value != idx.toDouble() ||
                            idx < 0 ||
                            idx >= sortedProgress.length ||
                            idx % labelStep != 0) {
                          return const SizedBox.shrink();
                        }

                        final label =
                            _formatProgressDate(sortedProgress[idx].timestamp);

                        return SideTitleWidget(
                          axisSide: meta.axisSide,
                          space: 8,
                          child: Text(
                            label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            textDirection: TextDirection.rtl,
                            style: Theme.of(context).textTheme.labelSmall,
                          ),
                        );
                      },
                    ),
                  ),
                ),
                borderData: FlBorderData(show: false),
                lineBarsData: [
                  LineChartBarData(
                    spots: progressSpots.isEmpty
                        ? [const FlSpot(0, 0)]
                        : progressSpots,
                    isCurved: true,
                    curveSmoothness: 0.3,
                    color: Theme.of(context).colorScheme.primary,
                    barWidth: 2,
                    isStrokeCapRound: true,
                    dotData: FlDotData(
                      show: true,
                      getDotPainter: (spot, percent, barData, index) =>
                          FlDotCirclePainter(
                        radius: 3,
                        color: Theme.of(context).colorScheme.surface,
                        strokeWidth: 2,
                        strokeColor: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                    belowBarData: BarAreaData(
                      show: true,
                      color: Theme.of(context)
                          .colorScheme
                          .primaryContainer
                          .withValues(alpha: 0.3),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  int _calculateLabelStep(int length) {
    if (length <= 6) {
      return 1;
    }
    if (length <= 12) {
      return 2;
    }
    if (length <= 20) {
      return 3;
    }
    return 4;
  }

  String _formatProgressDate(DateTime date) {
    final jalali = gregorianToJalali(date.year, date.month, date.day);
    final month = jalali[1].toString().padLeft(2, '0');
    final day = jalali[2].toString().padLeft(2, '0');
    return _toPersianDigits('$month/$day');
  }

  String _toPersianDigits(String input) {
    const latin = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    const persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

    var result = input;
    for (var i = 0; i < latin.length; i++) {
      result = result.replaceAll(latin[i], persian[i]);
    }
    return result;
  }

  Widget _buildGradeChart(DashboardState state) {
    final data = state.grades.map((g) => _BarData(g.subject, g.grade)).toList();

    return SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'نمرات دروس',
            style: Theme.of(context)
                .textTheme
                .titleMedium!
                .copyWith(fontFamily: 'IRANYekan'),
          ),
          const SizedBox(height: 20),
          SizedBox(
            height: 160,
            child: BarChart(
              BarChartData(
                alignment: BarChartAlignment.spaceAround,
                maxY: 20,
                barTouchData: BarTouchData(enabled: false),
                titlesData: FlTitlesData(
                  leftTitles: const AxisTitles(
                    sideTitles: SideTitles(showTitles: false),
                  ),
                  rightTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      interval: 5,
                      reservedSize: 30,
                      getTitlesWidget: (value, meta) => Text(
                        value.toInt().toString(),
                        style: Theme.of(context).textTheme.labelSmall!,
                      ),
                    ),
                  ),
                  topTitles: const AxisTitles(
                    sideTitles: SideTitles(showTitles: false),
                  ),
                  bottomTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      reservedSize: 40,
                      getTitlesWidget: (value, meta) => value.toInt() <
                              data.length
                          ? Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: Text(
                                data[value.toInt()].label.length > 5
                                    ? '${data[value.toInt()].label.substring(0, 5)}...'
                                    : data[value.toInt()].label,
                                style: Theme.of(context).textTheme.labelSmall,
                              ),
                            )
                          : const SizedBox(),
                    ),
                  ),
                ),
                gridData: FlGridData(
                  show: true,
                  drawVerticalLine: false,
                  horizontalInterval: 5,
                  getDrawingHorizontalLine: (value) => FlLine(
                    color: Theme.of(context).colorScheme.outlineVariant,
                    strokeWidth: 1,
                    dashArray: [5, 5],
                  ),
                ),
                borderData: FlBorderData(show: false),
                barGroups: data
                    .asMap()
                    .entries
                    .map(
                      (entry) => BarChartGroupData(
                        x: entry.key,
                        barRods: [
                          BarChartRodData(
                            toY: entry.value.value,
                            color: Theme.of(context).colorScheme.primary,
                            width: 24,
                            borderRadius: const BorderRadius.vertical(
                              top: Radius.circular(4),
                            ),
                          ),
                        ],
                      ),
                    )
                    .toList(),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRecentActivity(
      BuildContext context, bool isDesktop, DashboardState state) {
    // Attempt to find one course activity and one exam activity
    final UserActivity? courseActivity =
        state.activities.cast<UserActivity?>().firstWhere(
              (a) => a!.type == 'course',
              orElse: () => null,
            );

    final UserActivity? examActivity =
        state.activities.cast<UserActivity?>().firstWhere(
              (a) => a!.type == 'exam',
              orElse: () => null,
            );

    if (isDesktop) {
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
              child: _ActivityCard(
                  activity: courseActivity, fallbackType: 'course')),
          const SizedBox(width: 16),
          Expanded(
              child:
                  _ActivityCard(activity: examActivity, fallbackType: 'exam')),
        ],
      );
    }

    return Column(
      children: [
        _ActivityCard(activity: courseActivity, fallbackType: 'course'),
        const SizedBox(height: 16),
        _ActivityCard(activity: examActivity, fallbackType: 'exam'),
      ],
    );
  }
}

// Stat Card (Material 3 Style) - FIXED OVERFLOW
class _StatCard extends StatelessWidget {
  final _StatData stat;

  const _StatCard({required this.stat});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: stat.backgroundColor,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: stat.color.withAlpha((0.2 * 255).round()),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Icon(stat.icon, size: 20, color: stat.color),
              Expanded(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    stat.value,
                    style: TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                      color: stat.color,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            stat.label,
            style:
                Theme.of(context).textTheme.labelSmall!.copyWith(fontSize: 10),
            overflow: TextOverflow.ellipsis,
          ),
          Text(
            stat.subtitle,
            style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                  fontSize: 11,
                  fontFamily: 'IRANSans',
                ),
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }
}

// Action Chip (Material 3)
class _ActionChip extends StatelessWidget {
  final _ActionData action;

  const _ActionChip({required this.action});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Theme.of(context).colorScheme.surfaceContainer,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        onTap: () => {
          HapticFeedback.lightImpact(),
          context.goNamed(action.route),
        },
        borderRadius: BorderRadius.circular(12),
        child: Container(
          width: 100,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            border:
                Border.all(color: Theme.of(context).colorScheme.outlineVariant),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(action.icon,
                  color: Theme.of(context).colorScheme.primary, size: 22),
              const SizedBox(height: 6),
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  action.title,
                  style: Theme.of(context)
                      .textTheme
                      .labelSmall!
                      .copyWith(fontFamily: 'IRANSans'),
                  textAlign: TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// Notification Tile (Material 3)
class _NotificationTile extends StatelessWidget {
  final String title;
  final String time;
  final bool isNew;
  final Color color;

  const _NotificationTile({
    required this.title,
    required this.time,
    required this.isNew,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: isNew ? color.withValues(alpha: 0.05) : Colors.transparent,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        children: [
          if (isNew)
            Container(
              width: 4,
              height: 4,
              margin: const EdgeInsets.only(left: 8),
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                        fontFamily: 'IRANSans',
                        color: Theme.of(context).colorScheme.onSurface,
                      ),
                ),
                const SizedBox(height: 2),
                Text(time, style: Theme.of(context).textTheme.labelSmall!),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// Activity Card (Material 3)
class _ActivityCard extends StatelessWidget {
  final UserActivity? activity;
  final String fallbackType;

  const _ActivityCard({this.activity, required this.fallbackType});

  @override
  Widget build(BuildContext context) {
    final type = activity?.type ?? fallbackType;
    final isCourse = type == 'course';
    final title =
        activity?.title ?? (isCourse ? 'درس یافت نشد' : 'امتحان یافت نشد');
    final status = activity?.status ?? '-';

    // If no activity, we can show placeholders or empty state.
    // Assuming if activity is null we show a placeholder.
    if (activity == null) {
      return SurfaceCard(
          child: SizedBox(
              height: 100,
              child: Center(
                  child: Text(
                isCourse
                    ? 'هنوز درسی را شروع نکرده‌اید'
                    : 'هنوز امتحانی نداده‌اید',
                style: Theme.of(context).textTheme.bodyMedium,
              ))));
    }

    return SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                isCourse
                    ? Icons.play_circle_outline
                    : Icons.assignment_turned_in_outlined,
                size: 20,
                color: isCourse
                    ? Theme.of(context).colorScheme.primary
                    : theme_provider
                        .M3Theme.warning, // Using central theme for warning
              ),
              const SizedBox(width: 8),
              Text(
                isCourse ? 'آخرین درس' : 'آخرین امتحان',
                style: Theme.of(context)
                    .textTheme
                    .titleMedium!
                    .copyWith(fontFamily: 'IRANYekan'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (isCourse) ...[
            Builder(
              builder: (context) {
                final progress = activity?.progress;
                final normalizedProgress = progress?.clamp(0.0, 1.0).toDouble();

                if (normalizedProgress == null) {
                  return Text(
                    '0%',
                    style: Theme.of(context).textTheme.labelMedium,
                  );
                }

                return ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: normalizedProgress,
                    backgroundColor:
                        Theme.of(context).colorScheme.outlineVariant,
                    valueColor: AlwaysStoppedAnimation<Color>(
                      Theme.of(context).colorScheme.primary,
                    ),
                    minHeight: 4,
                  ),
                );
              },
            ),
            const SizedBox(height: 12),
            Text(
              title,
              style: Theme.of(context)
                  .textTheme
                  .bodyLarge!
                  .copyWith(fontFamily: 'IRANSans'),
            ),
            const SizedBox(height: 4),
            Text(
              status,
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium!
                  .copyWith(fontFamily: 'IRANSans'),
            ),
          ] else ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: theme_provider.M3Theme
                    .warningContainer, // Using central theme for warningContainer
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.emoji_events_outlined,
                    color: theme_provider
                        .M3Theme.warning, // Using central theme for warning
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style:
                              Theme.of(context).textTheme.bodyLarge!.copyWith(
                                    fontFamily: 'IRANSans',
                                  ),
                        ),
                        Text(
                          status,
                          style:
                              Theme.of(context).textTheme.labelLarge!.copyWith(
                                    color: theme_provider.M3Theme
                                        .warning, // Using central theme for warning
                                    fontFamily: 'IRANSans',
                                  ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

// Data Models
class _StatData {
  final String label;
  final String value;
  final String subtitle;
  final IconData icon;
  final Color color;
  final Color backgroundColor;

  const _StatData(
    this.label,
    this.value,
    this.subtitle,
    this.icon,
    this.color,
    this.backgroundColor,
  );
}

class _ActionData {
  final String title;
  final IconData icon;
  final String route;

  const _ActionData(this.title, this.icon, this.route);
}

class _BarData {
  final String label;
  final double value;

  const _BarData(this.label, this.value);
}
