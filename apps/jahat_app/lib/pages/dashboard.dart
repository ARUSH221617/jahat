import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/models/user_stats.dart';
import 'package:jahat/provider/dashboard_provider.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/pet_provider.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/atoms/jahat_numeral.dart';
import 'package:jahat/widgets/mascot/mascot_view.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';

/// Modern Dashboard Page with Gamification Header, Virtual Pet Companion & Quick Resume.
class DashboardPage extends ConsumerStatefulWidget {
  const DashboardPage({super.key});

  @override
  ConsumerState<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends ConsumerState<DashboardPage> {
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      ref.read(dashboardProviderNotifier.notifier).refreshData();
      ref.read(gamificationProvider.notifier).loadGamification();
      ref.read(petProvider.notifier).loadPet();
    });
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final dashboardState = ref.watch(dashboardProviderNotifier);
    final gamification = ref.watch(gamificationProvider);
    final pet = ref.watch(petProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final size = MediaQuery.of(context).size;
    final isDesktop = size.width > 800;

    return Template(
      pageTitle: 'داشبورد',
      showBackButton: false,
      backgroundColor: isDark
          ? JahatColors.backgroundDark
          : JahatColors.background,
      child: SingleChildScrollView(
        controller: _scrollController,
        physics: const BouncingScrollPhysics(),
        padding: EdgeInsets.symmetric(
          horizontal: isDesktop ? 32 : 16,
          vertical: 16,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Sticky-style Gamification Top Bar
            _buildGamificationBar(gamification, isDark),
            const SizedBox(height: 18),

            // Hero Quick Resume Card
            _buildQuickResumeCard(context, dashboardState, isDark),
            const SizedBox(height: 20),

            // Pet Companion Banner
            _buildPetCompanionCard(context, pet, isDark),
            const SizedBox(height: 24),

            // Quick Action Grid (Roadmap, Chat, Skill Tree, Leaderboard)
            _buildQuickActions(context, isDark),
            const SizedBox(height: 24),

            // Daily Study Summary Stats
            _buildOverviewStats(
              dashboardState.stats,
              dashboardState.isLoading,
              isDark,
            ),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }

  Widget _buildGamificationBar(GamificationSummary gamification, bool isDark) {
    if (!gamification.isLoaded) {
      return const LoadingState.gamificationBar();
    }
    final streak = gamification.streakDays;
    final xp = gamification.totalXp;
    final level = gamification.currentLevel;
    final gems = gamification.gems;
    final levelProgress = xp > 0 ? ((xp % 500) / 500.0).clamp(0.05, 1.0) : 0.0;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(JahatColors.radiusXl),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
        boxShadow: const [
          BoxShadow(color: Colors.black12, blurRadius: 4, offset: Offset(0, 2)),
        ],
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          // Level & XP bar
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    JahatNumeral.persian(
                      level,
                      prefix: 'سطح ',
                      style: const TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Flexible(
                      child: JahatNumeral.persian(
                        xp,
                        suffix: ' XP',
                        style: const TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 11,
                          color: JahatColors.mutedForeground,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: levelProgress,
                    minHeight: 6,
                    backgroundColor: isDark ? Colors.white12 : Colors.black12,
                    valueColor: const AlwaysStoppedAnimation(
                      JahatColors.primary,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 16),

          // Streak flame & Gems
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: JahatColors.streakFlame.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(JahatColors.radiusPill),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.local_fire_department_rounded,
                      color: JahatColors.streakFlame,
                      size: 16,
                    ),
                    const SizedBox(width: 4),
                    JahatNumeral.persian(
                      streak,
                      suffix: ' روز',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: JahatColors.streakFlame,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: JahatColors.gems.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(JahatColors.radiusPill),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.diamond_rounded,
                      color: JahatColors.gems,
                      size: 16,
                    ),
                    const SizedBox(width: 4),
                    JahatNumeral.persian(
                      gems,
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: JahatColors.gems,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildQuickResumeCard(
    BuildContext context,
    DashboardState dashboardState,
    bool isDark,
  ) {
    if (dashboardState.isLoadingResume && dashboardState.resumeLesson == null) {
      return const LoadingState.quickResumeCard();
    }

    final resume = dashboardState.resumeLesson;
    if (resume != null &&
        resume.hasActiveLesson &&
        resume.lessonId.isNotEmpty) {
      final title = resume.courseTitle.isNotEmpty
          ? resume.courseTitle
          : 'مسیر یادگیری فعال';
      final subtitle = resume.chapterTitle.isNotEmpty
          ? '${resume.chapterTitle} • ${resume.title}'
          : resume.title;
      final badgeText = resume.badgeText;
      final isResume = resume.isResume;
      final progressPercent = resume.progressPercent;

      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: isDark
                ? [const Color(0xFF1E268A), const Color(0xFF101D22)]
                : [JahatColors.primary, const Color(0xFF4338CA)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: JahatColors.primary.withValues(alpha: 0.3),
              blurRadius: 16,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.white24,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    badgeText,
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 11,
                      color: Colors.white,
                    ),
                  ),
                ),
                Icon(
                  isResume
                      ? Icons.play_circle_filled_rounded
                      : Icons.trending_up_rounded,
                  color: JahatColors.accent,
                  size: 22,
                ),
              ],
            ),
            const SizedBox(height: 14),
            Text(
              title,
              style: const TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              subtitle,
              style: const TextStyle(
                fontFamily: 'IRANSans',
                fontSize: 13,
                color: Colors.white70,
              ),
            ),
            if (progressPercent > 0) ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: (progressPercent / 100.0).clamp(0.0, 1.0),
                        minHeight: 6,
                        backgroundColor: Colors.white24,
                        valueColor: const AlwaysStoppedAnimation(
                          JahatColors.accent,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text(
                    '${progressPercent.round().toPersianDigits()}٪',
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: () {
                  context.push(
                    '/player/${resume.lessonId}',
                    extra: {
                      'startSeconds': resume.currentTime,
                      'courseId': resume.courseId,
                      'courseTitle': resume.courseTitle,
                    },
                  );
                },
                icon: Icon(
                  isResume ? Icons.play_arrow_rounded : Icons.skip_next_rounded,
                  color: JahatColors.foreground,
                ),
                label: Text(
                  resume.actionLabel,
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.bold,
                    color: JahatColors.foreground,
                  ),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: JahatColors.accent,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                ),
              ),
            ),
          ],
        ),
      );
    }

    // Fallback: Roadmap state
    final roadmapState = ref.watch(roadmapProvider);
    final activeRoadmap = roadmapState.roadmap;
    final activeNodeId = roadmapState.activeNodeId;

    final String title;
    final String subtitle;
    final String badgeText;
    final bool hasActiveRoadmap;

    if (activeRoadmap != null && activeRoadmap.nodes.isNotEmpty) {
      final activeNode = activeRoadmap.nodes.firstWhere(
        (n) => n.id == activeNodeId,
        orElse: () => activeRoadmap.nodes.first,
      );
      title = activeRoadmap.title.isNotEmpty
          ? activeRoadmap.title
          : 'مسیر یادگیری فعال';
      subtitle =
          'مرحله ${NumeralFormatter.toPersianDigits((activeNode.order + 1).toString())}: ${activeNode.title}';
      badgeText = 'آخرین گره فعال در مسیر';
      hasActiveRoadmap = true;
    } else {
      title = 'شروع مسیر یادگیری';
      subtitle = 'برای انتخاب دوره و ورود به نقشه راه ضربه بزنید';
      badgeText = 'نقشه راه';
      hasActiveRoadmap = false;
    }

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: isDark
              ? [const Color(0xFF1E268A), const Color(0xFF101D22)]
              : [JahatColors.primary, const Color(0xFF4338CA)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: JahatColors.primary.withValues(alpha: 0.3),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: Colors.white24,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  badgeText,
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 11,
                    color: Colors.white,
                  ),
                ),
              ),
              const Icon(
                Icons.trending_up_rounded,
                color: JahatColors.accent,
                size: 22,
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            title,
            style: const TextStyle(
              fontFamily: 'IRANYekan',
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            subtitle,
            style: const TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 13,
              color: Colors.white70,
            ),
          ),
          const SizedBox(height: 18),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: () => context.push('/roadmap'),
              icon: const Icon(
                Icons.play_arrow_rounded,
                color: JahatColors.foreground,
              ),
              label: Text(
                hasActiveRoadmap
                    ? 'ادامه یادگیری در نقشه راه'
                    : 'مشاهده نقشه‌های راه',
                style: const TextStyle(
                  fontFamily: 'IRANSans',
                  fontWeight: FontWeight.bold,
                  color: JahatColors.foreground,
                ),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: JahatColors.accent,
                padding: const EdgeInsets.symmetric(vertical: 12),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPetCompanionCard(
    BuildContext context,
    PetModel? pet,
    bool isDark,
  ) {
    if (pet == null || !pet.isLoaded) {
      return const LoadingState.petCard();
    }

    final mascotState = switch (pet.mood) {
      PetMood.happy => MascotState.happy,
      PetMood.sleepy => MascotState.sleeping,
      PetMood.hungry => MascotState.worried,
      PetMood.studying => MascotState.thinking,
    };

    final dialogue = switch (pet.mood) {
      PetMood.happy => '«امروز عالی پیش میریم! آماده چالش بعدی هستی؟»',
      PetMood.sleepy => '«کمی استراحت چطوره؟ انرژی‌مون نیاز به شارژ داره!»',
      PetMood.hungry => '«ذهنم گرسنه یادگیریه! بریم یک درس جدید بخونیم؟»',
      PetMood.studying => '«تمرکز کامل روی مباحث... موفقیت همین نزدیکیه!»',
    };

    final petName = pet.name.isNotEmpty ? pet.name : 'جهت‌یار';
    final stageName = pet.stage.titleFa;
    final energy = pet.energy;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(JahatColors.radiusXl),
        onTap: () => context.push('/gamification/pet'),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: isDark ? JahatColors.cardDark : JahatColors.card,
            borderRadius: BorderRadius.circular(JahatColors.radiusXl),
            border: Border.all(
              color: isDark ? JahatColors.borderDark : JahatColors.border,
            ),
          ),
          child: Row(
            children: [
              MascotView(size: 56, state: mascotState),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$petName: $dialogue',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '$stageName • انرژی: ${energy.toPersianDigits()}٪ (برای پرورش و تعامل ضربه بزنید)',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11,
                        color: JahatColors.mutedForeground,
                      ),
                    ),
                  ],
                ),
              ),
              const Icon(
                Icons.arrow_forward_ios_rounded,
                size: 14,
                color: JahatColors.mutedForeground,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildQuickActions(BuildContext context, bool isDark) {
    final actions = [
      _ActionItem(
        title: 'نقشه راه',
        subtitle: 'مسیر زیگزاگی',
        icon: Icons.map_rounded,
        color: JahatColors.primary,
        route: '/roadmap',
      ),
      _ActionItem(
        title: 'پیام‌رسان',
        subtitle: 'گفتگو و پشتیبان',
        icon: Icons.chat_rounded,
        color: Colors.teal,
        route: '/chat',
      ),
      _ActionItem(
        title: 'درخت مهارت',
        subtitle: 'نمودار رشد',
        icon: Icons.account_tree_rounded,
        color: Colors.purple,
        route: '/gamification/skill-tree',
      ),
      _ActionItem(
        title: 'برترین‌ها',
        subtitle: 'جدول رتبه‌ها',
        icon: Icons.emoji_events_rounded,
        color: JahatColors.accent,
        route: '/gamification/leaderboard',
      ),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'دسترسی سریع به بخش‌ها',
          style: TextStyle(
            fontFamily: 'IRANYekan',
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
        const SizedBox(height: 12),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 2,
            crossAxisSpacing: 12,
            mainAxisSpacing: 12,
            childAspectRatio: 2.2,
          ),
          itemCount: actions.length,
          itemBuilder: (context, index) {
            final item = actions[index];
            return Material(
              color: Colors.transparent,
              child: InkWell(
                borderRadius: BorderRadius.circular(JahatColors.radiusMd),
                onTap: () => context.push(item.route),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: isDark ? JahatColors.cardDark : JahatColors.card,
                    borderRadius: BorderRadius.circular(JahatColors.radiusMd),
                    border: Border.all(
                      color: isDark
                          ? JahatColors.borderDark
                          : JahatColors.border,
                    ),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: item.color.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Icon(item.icon, color: item.color, size: 20),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              item.title,
                              style: const TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 13,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            Text(
                              item.subtitle,
                              style: const TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 10.5,
                                color: JahatColors.mutedForeground,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ],
    );
  }

  Widget _buildOverviewStats(UserStats? stats, bool isLoading, bool isDark) {
    if (isLoading && stats == null) {
      return const LoadingState.overviewStats();
    }

    final studyTimeText = stats == null || stats.studyTimeMinutes == 0
        ? '۰ ساعت'
        : (stats.studyTimeHours == stats.studyTimeHours.roundToDouble()
              ? '${stats.studyTimeHours.toInt().toPersianDigits()} ساعت'
              : '${NumeralFormatter.toPersianDigits(stats.studyTimeHours.toStringAsFixed(1))} ساعت');
    final testsText = '${(stats?.completedTests ?? 0).toPersianDigits()} تست';
    final accuracyText =
        '${(stats?.accuracy ?? 0.0).round().toPersianDigits()}٪';

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(JahatColors.radiusXl),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'آمار مطالعه هفتگی',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontSize: 15,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              Expanded(
                child: _buildMetric(
                  'زمان مطالعه',
                  studyTimeText,
                  Icons.timer_rounded,
                ),
              ),
              Expanded(
                child: _buildMetric(
                  'تست‌های حل‌شده',
                  testsText,
                  Icons.check_circle_outline_rounded,
                ),
              ),
              Expanded(
                child: _buildMetric(
                  'دقت پاسخ‌ها',
                  accuracyText,
                  Icons.pie_chart_outline_rounded,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildMetric(String label, String value, IconData icon) {
    return Column(
      children: [
        Icon(icon, color: JahatColors.primary, size: 22),
        const SizedBox(height: 6),
        Text(
          value,
          style: const TextStyle(
            fontFamily: 'IRANYekan',
            fontSize: 15,
            fontWeight: FontWeight.bold,
          ),
        ),
        Text(
          label,
          style: const TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 11,
            color: JahatColors.mutedForeground,
          ),
        ),
      ],
    );
  }
}

class _ActionItem {
  final String title;
  final String subtitle;
  final IconData icon;
  final Color color;
  final String route;

  _ActionItem({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.color,
    required this.route,
  });
}
