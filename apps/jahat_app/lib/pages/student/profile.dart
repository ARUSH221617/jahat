import 'dart:io';
import 'dart:ui';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:intl/intl.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/avatar_service.dart';
import 'package:jahat/widgets/template.dart';
import 'package:table_calendar/table_calendar.dart';
import 'package:go_router/go_router.dart';

/// A custom scroll behavior that enables dragging with a mouse.
class MyCustomScrollBehavior extends MaterialScrollBehavior {
  @override
  Set<PointerDeviceKind> get dragDevices => {
    PointerDeviceKind.touch,
    PointerDeviceKind.mouse,
  };
}

/// The state of the calendar.
class CalendarState {
  /// The currently focused day.
  final DateTime focusedDay;

  /// The currently selected day.
  final DateTime? selectedDay;

  /// Creates a [CalendarState].
  CalendarState({required this.focusedDay, this.selectedDay});

  /// Creates a copy of the [CalendarState] with the given fields replaced with the new values.
  CalendarState copyWith({DateTime? focusedDay, DateTime? selectedDay}) {
    return CalendarState(
      focusedDay: focusedDay ?? this.focusedDay,
      selectedDay: selectedDay ?? this.selectedDay,
    );
  }
}

/// A notifier for the calendar state.
class CalendarNotifier extends AppNotifier<CalendarState> {
  @override
  CalendarState build() {
    return CalendarState(
      focusedDay: DateTime.now(),
      selectedDay: DateTime.now(),
    );
  }

  /// Called when a day is selected.
  void onDaySelected(DateTime selectedDay, DateTime focusedDay) {
    state = state.copyWith(selectedDay: selectedDay, focusedDay: focusedDay);
  }

  /// Called when the page is changed.
  void onPageChanged(DateTime focusedDay) {
    state = state.copyWith(focusedDay: focusedDay);
  }
}

/// A provider for the calendar notifier.
final calendarProvider = NotifierProvider<CalendarNotifier, CalendarState>(
  CalendarNotifier.new,
);

/// The main profile page for a student.
class StudentProfilePage extends ConsumerStatefulWidget {
  /// Creates a [StudentProfilePage].
  const StudentProfilePage({super.key});

  @override
  ConsumerState<StudentProfilePage> createState() => _StudentProfilePageState();
}

class _StudentProfilePageState extends ConsumerState<StudentProfilePage>
    with SingleTickerProviderStateMixin {
  late AnimationController _animationController;

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 600),
      vsync: this,
    )..forward();
  }

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final userState = ref.watch(userProviderNotifier);
    final calendarState = ref.watch(calendarProvider);
    final calendarNotifier = ref.read(calendarProvider.notifier);
    final size = MediaQuery.of(context).size;
    final isDesktop = size.width > 900;
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    if (userState.isLoading) {
      return Template(
        pageTitle: "صفحه شخصی",
        showBackButton: true,
        child: Scaffold(
          backgroundColor: colorScheme.surface,
          body: Center(
            child: CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(colorScheme.primary),
            ),
          ),
        ),
      );
    }

    if (userState.error != null) {
      return Template(
        pageTitle: "صفحه شخصی",
        showBackButton: true,
        child: Scaffold(
          backgroundColor: colorScheme.surface,
          body: Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(
                  Icons.error_outline,
                  size: 64,
                  color: Colors.red, // Fallback to red
                ),
                const SizedBox(height: 16),
                Text('خطا در بارگذاری اطلاعات', style: textTheme.titleMedium),
                const SizedBox(height: 8),
                Text(userState.error ?? '', style: textTheme.bodyMedium),
                const SizedBox(height: 24),
                FilledButton.icon(
                  onPressed: () {
                    final _ = ref.refresh(userProviderNotifier);
                  },
                  icon: const Icon(Icons.refresh),
                  label: const Text('تلاش مجدد'),
                  style: FilledButton.styleFrom(
                    backgroundColor: colorScheme.primary,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final user = userState.userData;
    final userId = user?.id.toString() ?? '';
    final userName = user?.name ?? 'نام کاربر';
    final userMobile = user?.mobile;
    final userAvatar = user?.avatar;
    final grade = user?.grade?.trim();
    final userGrade = (grade != null && grade.isNotEmpty)
        ? grade
        : 'تعیین نشده';

    return Template(
      pageTitle: "پروفایل",
      showBackButton: true,
      showSettingsButton: true,
      backgroundColor: colorScheme.surface,
      child: ScrollConfiguration(
        behavior: MyCustomScrollBehavior(),
        child: SingleChildScrollView(
          padding: EdgeInsets.symmetric(
            horizontal: isDesktop ? 24 : 16,
            vertical: 16,
          ),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 1200),
              child: Column(
                children: [
                  FadeTransition(
                    opacity: _animationController,
                    child: SlideTransition(
                      position:
                          Tween<Offset>(
                            begin: const Offset(0, 0.1),
                            end: Offset.zero,
                          ).animate(
                            CurvedAnimation(
                              parent: _animationController,
                              curve: Curves.easeOutCubic,
                            ),
                          ),
                      child: Column(
                        children: [
                          _ProfileHeader(
                            userID: userId,
                            userName: userName,
                            userMobile: userMobile,
                            userGrade: userGrade,
                            userAvatar: userAvatar, // Pass avatar to header
                          ),
                          const SizedBox(height: 24),
                          _QuickStats(user: user),
                          const SizedBox(height: 24),
                          if (isDesktop)
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  flex: 2,
                                  child: _AcademicProgress(user: user),
                                ),
                                const SizedBox(width: 16),
                                Expanded(
                                  flex: 3,
                                  child: Column(
                                    children: [
                                      _CalendarSection(
                                        calendarState: calendarState,
                                        calendarNotifier: calendarNotifier,
                                      ),
                                      const SizedBox(height: 16),
                                      _ScheduleSection(
                                        selectedDay: calendarState.selectedDay,
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            )
                          else ...[
                            _AcademicProgress(user: user),
                            const SizedBox(height: 24),
                            _CalendarSection(
                              calendarState: calendarState,
                              calendarNotifier: calendarNotifier,
                            ),
                            const SizedBox(height: 24),
                            _ScheduleSection(
                              selectedDay: calendarState.selectedDay,
                            ),
                          ],
                          const SizedBox(height: 100),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// Profile Header Widget
/// A widget that displays the profile header.
class _ProfileHeader extends ConsumerStatefulWidget {
  /// The ID of the user.
  final String userID;

  /// The name of the user.
  final String userName;

  /// The mobile number of the user.
  final String? userMobile;

  /// The grade of the user.
  final String userGrade;

  /// The avatar of the user.
  final String? userAvatar;

  /// Creates a [_ProfileHeader].
  const _ProfileHeader({
    required this.userID,
    required this.userName,
    required this.userMobile,
    required this.userGrade,
    this.userAvatar,
  });

  @override
  ConsumerState<_ProfileHeader> createState() => _ProfileHeaderState();
}

class _ProfileHeaderState extends ConsumerState<_ProfileHeader> {
  ImageProvider? _getAvatarImageProvider(String? avatar) {
    if (avatar == null || avatar.trim().isEmpty) return null;
    final trimmed = avatar.trim();
    if (!kIsWeb &&
        (trimmed.startsWith('/') || trimmed.startsWith('file://')) &&
        !trimmed.startsWith('/api') &&
        !trimmed.startsWith('/images')) {
      final localPath = trimmed.startsWith('file://')
          ? trimmed.substring(7)
          : trimmed;
      final file = File(localPath);
      if (file.existsSync()) {
        return FileImage(file);
      }
    }
    final resolved =
        AvatarService().resolveCanonicalAvatarUrl(trimmed) ?? trimmed;
    return NetworkImage(resolved);
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    return Container(
      width: 300,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: colorScheme.primaryContainer,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: colorScheme.primary.withAlpha(51)),
      ),
      child: Column(
        children: [
          Stack(
            alignment: Alignment.bottomRight,
            children: [
              Container(
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: colorScheme.primary, width: 2),
                ),
                child:
                    widget.userAvatar != null && widget.userAvatar!.isNotEmpty
                    ? CircleAvatar(
                        radius: 50,
                        backgroundImage: _getAvatarImageProvider(
                          widget.userAvatar,
                        ),
                      )
                    : CircleAvatar(
                        radius: 50,
                        backgroundColor: colorScheme.primary.withAlpha(26),
                        child: Text(
                          widget.userName.isNotEmpty
                              ? widget.userName[0].toUpperCase()
                              : 'U',
                          style: textTheme.displaySmall!.copyWith(
                            color: colorScheme.primary,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
              ),
              Positioned(
                top: 0,
                right: 0,
                child: Material(
                  color: Colors.transparent,
                  child: InkWell(
                    onTap: () => context.go('/documents/edit'),
                    borderRadius: BorderRadius.circular(20),
                    child: Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: colorScheme.primary,
                        shape: BoxShape.circle,
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withAlpha(25),
                            blurRadius: 6,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: const Icon(
                        Icons.edit,
                        size: 14,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.all(8),
                decoration: const BoxDecoration(
                  color: Colors.amber,
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.star, size: 16, color: Colors.white),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            widget.userName,
            style: textTheme.headlineMedium!.copyWith(
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 4),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: colorScheme.primary.withAlpha(26),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Text(
              widget.userGrade,
              style: textTheme.bodyMedium!.copyWith(color: colorScheme.primary),
            ),
          ),
          if (widget.userMobile != null) ...[
            const SizedBox(height: 8),
            Text(widget.userMobile!, style: textTheme.bodyMedium),
          ],
        ],
      ),
    );
  }
}

// Quick Stats Widget
/// A widget that displays quick stats about the user.
class _QuickStats extends StatelessWidget {
  /// The user data.
  final dynamic user;

  /// Creates a [_QuickStats].
  const _QuickStats({this.user});

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final stats = [
      _StatItem('سطح', 'A', colorScheme.primary, Icons.school_outlined),
      _StatItem(
        'رتبه',
        '5',
        Colors.amber,
        Icons.emoji_events_outlined,
      ), // Using central theme for warning
      _StatItem('حضور', '95%', colorScheme.error, Icons.check_circle_outline),
      _StatItem(
        'تکالیف',
        '12/15',
        colorScheme.primary,
        Icons.assignment_outlined,
      ),
    ];

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 12,
        mainAxisSpacing: 12,
        childAspectRatio: 1.2,
      ),
      itemCount: stats.length,
      itemBuilder: (context, index) {
        final stat = stats[index];
        return Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: colorScheme.surfaceContainer,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: colorScheme.outline),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(stat.icon, color: stat.color, size: 24),
              const SizedBox(height: 8),
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  stat.value,
                  style: textTheme.titleLarge!.copyWith(
                    color: stat.color,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              const SizedBox(height: 4),
              Text(
                stat.label,
                style: textTheme.labelSmall,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        );
      },
    );
  }
}

// Academic Progress Widget
/// A widget that displays the user's academic progress.
class _AcademicProgress extends StatelessWidget {
  /// The user data.
  final dynamic user;

  /// Creates an [_AcademicProgress].
  const _AcademicProgress({this.user});

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final subjects = [
      _SubjectProgress('ریاضی', 0.85, colorScheme.primary),
      _SubjectProgress(
        'فیزیک',
        0.75,
        Colors.amber,
      ), // Using central theme for warning
      _SubjectProgress('شیمی', 0.90, colorScheme.error),
      _SubjectProgress('ادبیات', 0.70, colorScheme.primary),
    ];

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: colorScheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.trending_up,
                size: 20,
                color: Colors.blue,
              ), // Fallback to blue
              const SizedBox(width: 8),
              Text(
                'پیشرفت تحصیلی',
                style: textTheme.titleMedium!.copyWith(fontFamily: 'IRANYekan'),
              ),
            ],
          ),
          const SizedBox(height: 20),
          ...subjects.map(
            (subject) => Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        subject.name,
                        style: textTheme.bodyMedium!.copyWith(
                          fontFamily: 'IRANSans',
                          color: colorScheme.onSurface,
                        ),
                      ),
                      Text(
                        '${(subject.progress * 100).toInt()}%',
                        style: textTheme.labelLarge!.copyWith(
                          color: subject.color,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: LinearProgressIndicator(
                      value: subject.progress,
                      backgroundColor: colorScheme.outlineVariant,
                      valueColor: AlwaysStoppedAnimation<Color>(subject.color),
                      minHeight: 6,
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
}

// Calendar Section Widget
/// A widget that displays the calendar.
class _CalendarSection extends StatelessWidget {
  /// The state of the calendar.
  final CalendarState calendarState;

  /// The notifier for the calendar.
  final CalendarNotifier calendarNotifier;

  /// Creates a [_CalendarSection].
  const _CalendarSection({
    required this.calendarState,
    required this.calendarNotifier,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: colorScheme.outline),
      ),
      child: TableCalendar(
        locale: 'fa_IR',
        firstDay: DateTime.utc(2020, 1, 1),
        lastDay: DateTime.utc(2030, 12, 31),
        focusedDay: calendarState.focusedDay,
        selectedDayPredicate: (day) =>
            isSameDay(calendarState.selectedDay, day),
        onDaySelected: calendarNotifier.onDaySelected,
        onPageChanged: calendarNotifier.onPageChanged,
        calendarFormat: CalendarFormat.week,
        headerStyle: HeaderStyle(
          formatButtonVisible: false,
          titleCentered: true,
          titleTextStyle: textTheme.titleMedium!.copyWith(
            fontFamily: 'IRANYekan',
          ),
          leftChevronIcon: const Icon(
            Icons.chevron_left,
            color: Colors.black, // Fallback to black
            size: 20,
          ),
          rightChevronIcon: const Icon(
            Icons.chevron_right,
            color: Colors.black, // Fallback to black
            size: 20,
          ),
        ),
        calendarStyle: CalendarStyle(
          todayDecoration: BoxDecoration(
            color: colorScheme.primary.withAlpha(51),
            shape: BoxShape.circle,
          ),
          todayTextStyle: TextStyle(color: colorScheme.primary),
          selectedDecoration: BoxDecoration(
            color: colorScheme.primary,
            shape: BoxShape.circle,
          ),
          selectedTextStyle: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.bold,
          ),
          weekendTextStyle: TextStyle(color: colorScheme.error.withAlpha(204)),
          defaultTextStyle: TextStyle(color: colorScheme.onSurface),
          outsideTextStyle: TextStyle(
            color: colorScheme.onSurfaceVariant.withAlpha(128),
          ),
        ),
        daysOfWeekStyle: DaysOfWeekStyle(
          weekdayStyle: textTheme.labelSmall!.copyWith(fontFamily: 'IRANSans'),
          weekendStyle: textTheme.labelSmall!.copyWith(
            color: colorScheme.error.withAlpha(204),
            fontFamily: 'IRANSans',
          ),
        ),
      ),
    );
  }
}

// Schedule Section Widget
/// A widget that displays the schedule for the selected day.
class _ScheduleSection extends StatelessWidget {
  /// The selected day.
  final DateTime? selectedDay;

  /// Creates a [_ScheduleSection].
  const _ScheduleSection({required this.selectedDay});

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final formattedDate = selectedDay != null
        ? DateFormat('EEEE، d MMMM', 'fa_IR').format(selectedDay!)
        : 'یک روز را انتخاب کنید';

    final schedules = [
      _ScheduleItem(
        time: '8:00 - 9:30',
        title: 'ریاضیات',
        teacher: 'آقای احمدی',
        color: colorScheme.primary,
        icon: Icons.calculate_outlined,
      ),
      _ScheduleItem(
        time: '10:00 - 11:30',
        title: 'فیزیک',
        teacher: 'خانم رضایی',
        color: Colors.amber, // Using central theme for warning
        icon: Icons.science_outlined,
      ),
      _ScheduleItem(
        time: '12:00 - 1:30',
        title: 'شیمی',
        teacher: 'آقای کریمی',
        color: colorScheme.error,
        icon: Icons.biotech_outlined,
      ),
    ];

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: colorScheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.calendar_today_outlined,
                size: 20,
                color: Colors.grey, // Fallback to grey
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  formattedDate,
                  style: textTheme.titleMedium!.copyWith(
                    fontFamily: 'IRANYekan',
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          if (selectedDay != null)
            ...schedules.map(
              (schedule) => _buildScheduleCard(context, schedule),
            )
          else
            Container(
              padding: const EdgeInsets.symmetric(vertical: 40),
              child: Center(
                child: Column(
                  children: [
                    Icon(
                      Icons.event_note_outlined,
                      size: 48,
                      color: colorScheme.onSurfaceVariant.withAlpha(128),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'یک روز را از تقویم انتخاب کنید',
                      style: textTheme.bodyMedium!.copyWith(
                        fontFamily: 'IRANSans',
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

  Widget _buildScheduleCard(BuildContext context, _ScheduleItem schedule) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: schedule.color.withAlpha(13),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: schedule.color.withAlpha(51)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: schedule.color.withAlpha(26),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(schedule.icon, color: schedule.color, size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  schedule.title,
                  style: textTheme.bodyLarge!.copyWith(
                    fontWeight: FontWeight.w500,
                    fontFamily: 'IRANSans',
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Icon(
                      Icons.person_outline,
                      size: 14,
                      color: colorScheme.onSurfaceVariant,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      schedule.teacher,
                      style: textTheme.labelSmall!.copyWith(
                        fontFamily: 'IRANSans',
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: colorScheme.surfaceContainerHighest,
              borderRadius: BorderRadius.circular(4),
            ),
            child: Text(
              schedule.time,
              style: textTheme.labelSmall!.copyWith(fontFamily: 'IRANSans'),
            ),
          ),
        ],
      ),
    );
  }
}

// Data Models
class _StatItem {
  final String label;
  final String value;
  final Color color;
  final IconData icon;

  const _StatItem(this.label, this.value, this.color, this.icon);
}

class _SubjectProgress {
  final String name;
  final double progress;
  final Color color;

  const _SubjectProgress(this.name, this.progress, this.color);
}

class _ScheduleItem {
  final String time;
  final String title;
  final String teacher;
  final Color color;
  final IconData icon;

  const _ScheduleItem({
    required this.time,
    required this.title,
    required this.teacher,
    required this.color,
    required this.icon,
  });
}
