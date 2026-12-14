import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/models/user_stats.dart';
import 'package:jahat/provider/dashboard_provider.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/pet_provider.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/atoms/jahat_numeral.dart';
import 'package:jahat/widgets/duo_3d_action_button.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

/// Modern Dashboard Page styled as a Tactile Living-World Arcade
/// (`docs/gamification-ui-design.md`): MoodScope(world), atmospheric dot-grid
/// backdrop, tactile HUD pills, emissive 3D hero quest card, interactive Hodhod
/// companion stage, tactile quick-action tiles, and sunken KPI wells.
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

    return MoodScope(
      mood: JahatMood.world,
      child: Template(
        pageTitle: 'داشبورد',
        showBackButton: false,
        backgroundColor: isDark
            ? const Color(0xFF040E16)
            : const Color(0xFFEEF6FF),
        child: Stack(
          children: [
            // Layer 0–2: Atmospheric Living-World Backdrop (§2)
            Positioned.fill(
              child: _WorldBackdrop(isDark: isDark),
            ),

            // Layer 3: Foreground Tactile Content
            SingleChildScrollView(
              controller: _scrollController,
              physics: const BouncingScrollPhysics(),
              padding: EdgeInsets.symmetric(
                horizontal: isDesktop ? 32 : 16,
                vertical: 16,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Tactile Gamification HUD Bar (§5.1)
                  _buildGamificationBar(gamification, isDark),
                  const SizedBox(height: 18),

                  // Tier-3 Emissive Hero Quick Resume Card (§3.3 & §4.2)
                  _buildQuickResumeCard(context, dashboardState, isDark),
                  const SizedBox(height: 18),

                  // Interactive Hodhod Companion Card (§7)
                  _buildPetCompanionCard(context, pet, isDark),
                  const SizedBox(height: 22),

                  // Tactile 3D Quick Action Grid (§4 & §5.1)
                  _buildQuickActions(context, isDark),
                  const SizedBox(height: 22),

                  // Daily Study Summary Stats with Sunken Wells (§3.3)
                  _buildOverviewStats(
                    dashboardState.stats,
                    dashboardState.isLoading,
                    isDark,
                  ),
                  const SizedBox(height: 96),
                ],
              ),
            ),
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
    final levelProgress = xp > 0 ? ((xp % 500) / 500.0).clamp(0.06, 1.0) : 0.0;

    return SanctuaryTactileCard(
      isDark: isDark,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Column(
        children: [
          Row(
            children: [
              // Level badge squircle
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: JahatColors.primary.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: JahatColors.primary.withValues(alpha: 0.45),
                    width: 1.5,
                  ),
                ),
                child: Center(
                  child: JahatNumeral.persian(
                    level,
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: isDark
                          ? JahatColors.primaryDark
                          : JahatColors.primary,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: SanctuaryGlossyBar(
                  label: 'سطح ${level.toPersianDigits()}',
                  trailing: '${xp.toPersianDigits()} XP',
                  value: levelProgress,
                  fill: JahatColors.accent,
                  isDark: isDark,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _HudActionPill(
                  icon: Icons.local_fire_department_rounded,
                  color: JahatColors.streakFlame,
                  lipColor: const Color(0xFFC2410C),
                  label: 'روز پیاپی',
                  value: streak,
                  isDark: isDark,
                  onTap: () => context.push('/gamification/pet'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _HudActionPill(
                  icon: Icons.diamond_rounded,
                  color: JahatColors.gems,
                  lipColor: const Color(0xFF0891B2),
                  label: 'الماس',
                  value: gems,
                  isDark: isDark,
                  onTap: () => context.push('/gamification/leaderboard'),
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

      return _buildHeroQuestCard(
        isDark: isDark,
        badgeText: resume.badgeText,
        title: title,
        subtitle: subtitle,
        isResume: resume.isResume,
        progressPercent: resume.progressPercent,
        ctaLabel: resume.actionLabel,
        ctaIcon: resume.isResume
            ? Icons.play_arrow_rounded
            : Icons.skip_next_rounded,
        onCtaTap: () {
          context.push(
            '/player/${resume.lessonId}',
            extra: {
              'startSeconds': resume.currentTime,
              'courseId': resume.courseId,
              'courseTitle': resume.courseTitle,
            },
          );
        },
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

    return _buildHeroQuestCard(
      isDark: isDark,
      badgeText: badgeText,
      title: title,
      subtitle: subtitle,
      isResume: false,
      progressPercent: 0,
      ctaLabel: hasActiveRoadmap
          ? 'ادامه یادگیری در نقشه راه'
          : 'مشاهده نقشه‌های راه',
      ctaIcon: Icons.play_arrow_rounded,
      onCtaTap: () => context.push('/roadmap'),
    );
  }

  /// Tier-3 Emissive Hero Quest Card with 3D lip, outer glow, glossy progress
  /// tube, and Tactile 3D Gold Reward/Action CTA (§3.3, §4.2, §6.1).
  Widget _buildHeroQuestCard({
    required bool isDark,
    required String badgeText,
    required String title,
    required String subtitle,
    required bool isResume,
    required double progressPercent,
    required String ctaLabel,
    required IconData ctaIcon,
    required VoidCallback onCtaTap,
  }) {
    final lipColor = isDark ? const Color(0xFF0B1136) : const Color(0xFF1E2696);
    final borderColor = isDark
        ? const Color(0xFF4B64D9).withValues(alpha: 0.7)
        : const Color(0xFF5662EB);

    return Container(
      padding: const EdgeInsets.only(bottom: 4.5),
      decoration: BoxDecoration(
        color: lipColor,
        borderRadius: BorderRadius.circular(22),
        boxShadow: [
          BoxShadow(
            color: JahatColors.primary.withValues(alpha: isDark ? 0.35 : 0.28),
            blurRadius: 18,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Container(
        width: double.infinity,
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: isDark
                ? const [Color(0xFF1E268A), Color(0xFF101D36)]
                : const [JahatColors.primary, Color(0xFF3E4CE0)],
            begin: Alignment.topRight,
            end: Alignment.bottomLeft,
          ),
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: borderColor, width: 2),
        ),
        child: Stack(
          children: [
            // Subtle top specular highlight (§4.1)
            Positioned(
              top: 0,
              left: 18,
              right: 18,
              child: Container(
                height: 2,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.22),
                  borderRadius: BorderRadius.circular(JahatColors.radiusPill),
                ),
              ),
            ),
            // Soft corner ambient orb
            Positioned(
              left: -24,
              top: -24,
              child: Container(
                width: 110,
                height: 110,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.white.withValues(alpha: 0.08),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 5,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.18),
                          borderRadius: BorderRadius.circular(
                            JahatColors.radiusPill,
                          ),
                          border: Border.all(
                            color: Colors.white.withValues(alpha: 0.26),
                            width: 1,
                          ),
                        ),
                        child: Text(
                          badgeText,
                          style: const TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: Colors.white,
                          ),
                        ),
                      ),
                      Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.14),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Icon(
                          isResume
                              ? Icons.play_circle_filled_rounded
                              : Icons.trending_up_rounded,
                          color: JahatColors.accent,
                          size: 22,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Text(
                    title,
                    style: const TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 19,
                      fontWeight: FontWeight.w900,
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
                      height: 1.4,
                    ),
                  ),
                  if (progressPercent > 0) ...[
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: _HeroGlossyProgressBar(
                            value: (progressPercent / 100.0).clamp(0.0, 1.0),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Text(
                          '${progressPercent.round().toPersianDigits()}٪',
                          style: const TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 12.5,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                          ),
                        ),
                      ],
                    ),
                  ],
                  const SizedBox(height: 18),
                  // Tactile 3D Gold CTA (§4.2: dark ink #02141B for > 7:1 contrast)
                  Duo3DActionButton(
                    label: ctaLabel,
                    icon: ctaIcon,
                    backgroundColor: JahatColors.accent,
                    lipColor: const Color(0xFFD49B00),
                    borderColor: const Color(0xFFFFDE4D),
                    textColor: JahatColors.foreground,
                    fontSize: 14.5,
                    borderRadius: 16,
                    onTap: onCtaTap,
                  ),
                ],
              ),
            ),
          ],
        ),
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

    final hodhodPose = switch (pet.mood) {
      PetMood.happy => HodhodPose.thumbsup,
      PetMood.sleepy => HodhodPose.reading,
      PetMood.hungry => HodhodPose.curious,
      PetMood.studying => HodhodPose.reading,
    };

    final dialogue = switch (pet.mood) {
      PetMood.happy => '«امروز عالی پیش میریم! آماده چالش بعدی هستی؟»',
      PetMood.sleepy => '«کمی استراحت چطوره؟ انرژی‌مون نیاز به شارژ داره!»',
      PetMood.hungry => '«ذهنم گرسنه یادگیریه! بریم یک درس جدید بخونیم؟»',
      PetMood.studying => '«تمرکز کامل روی مباحث... موفقیت همین نزدیکیه!»',
    };

    final moodColor = moodColorOf(pet.mood);
    final petName = pet.name.isNotEmpty ? pet.name : 'هدهد';
    final stageName = pet.stage.titleFa;
    final energyPercent = (pet.energy / 100.0).clamp(0.0, 1.0);

    return SanctuaryTactileCard(
      isDark: isDark,
      padding: const EdgeInsets.all(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () {
          HapticFeedback.lightImpact();
          context.push('/gamification/pet');
        },
        child: Row(
          children: [
            // Living Hodhod Perch with soft radial biome glow (§7.1)
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    moodColor.withValues(alpha: isDark ? 0.28 : 0.22),
                    moodColor.withValues(alpha: 0.0),
                  ],
                ),
              ),
              child: Center(
                child: HodhodAnimationWidget(
                  pose: hodhodPose,
                  size: 66,
                  showSpeechBubble: false,
                  enableTapToTickle: true,
                  showShadow: true,
                  showGlow: false,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          petName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 13.5,
                            fontWeight: FontWeight.w800,
                            color: isDark
                                ? JahatColors.foregroundDark
                                : JahatColors.foreground,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 7,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: moodColor.withValues(alpha: 0.14),
                          borderRadius: BorderRadius.circular(
                            JahatColors.radiusPill,
                          ),
                        ),
                        child: Text(
                          stageName,
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            color: moodColor,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 5),
                  Text(
                    dialogue,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      height: 1.4,
                      color: isDark
                          ? JahatColors.foregroundDark.withValues(alpha: 0.9)
                          : JahatColors.foreground.withValues(alpha: 0.9),
                    ),
                  ),
                  const SizedBox(height: 8),
                  SanctuaryGlossyBar(
                    label: 'انرژی',
                    trailing: '${pet.energy.toPersianDigits()}٪',
                    value: energyPercent,
                    fill: JahatColors.nodeCompleted,
                    isDark: isDark,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 6),
            Icon(
              Icons.arrow_forward_ios_rounded,
              size: 14,
              color: isDark
                  ? JahatColors.mutedForegroundDark
                  : JahatColors.mutedForeground,
            ),
          ],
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
        lipColor: const Color(0xFF1E2696),
        route: '/roadmap',
      ),
      _ActionItem(
        title: 'پیام‌رسان',
        subtitle: 'گفتگو و پشتیبان',
        icon: Icons.chat_rounded,
        color: const Color(0xFF0D9488),
        lipColor: const Color(0xFF0F766E),
        route: '/chat',
      ),
      _ActionItem(
        title: 'برترین‌ها',
        subtitle: 'جدول رتبه‌ها',
        icon: Icons.emoji_events_rounded,
        color: JahatColors.streakFlame,
        lipColor: const Color(0xFFC2410C),
        route: '/gamification/leaderboard',
      ),
      _ActionItem(
        title: 'آزمون‌ها',
        subtitle: 'ارزیابی و نمره',
        icon: Icons.quiz_rounded,
        color: JahatColors.bossNode,
        lipColor: const Color(0xFF6D28D9),
        route: '/exams',
      ),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'دسترسی سریع به بخش‌ها',
          style: TextStyle(
            fontFamily: 'IRANYekan',
            fontSize: 16,
            fontWeight: FontWeight.w800,
            color: isDark ? JahatColors.foregroundDark : JahatColors.foreground,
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
            childAspectRatio: 2.35,
          ),
          itemCount: actions.length,
          itemBuilder: (context, index) {
            final item = actions[index];
            return _TactileQuickActionTile(
              item: item,
              isDark: isDark,
              onTap: () => context.push(item.route),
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

    return SanctuaryTactileCard(
      isDark: isDark,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  color: JahatColors.primary.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  Icons.insights_rounded,
                  size: 16,
                  color: isDark ? JahatColors.primaryDark : JahatColors.primary,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                'آمار مطالعه هفتگی',
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: isDark
                      ? JahatColors.foregroundDark
                      : JahatColors.foreground,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: _buildMetricWell(
                  label: 'زمان مطالعه',
                  value: studyTimeText,
                  icon: Icons.timer_rounded,
                  accent: JahatColors.primary,
                  isDark: isDark,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _buildMetricWell(
                  label: 'تست‌های حل‌شده',
                  value: testsText,
                  icon: Icons.check_circle_outline_rounded,
                  accent: JahatColors.nodeCompleted,
                  isDark: isDark,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _buildMetricWell(
                  label: 'دقت پاسخ‌ها',
                  value: accuracyText,
                  icon: Icons.pie_chart_outline_rounded,
                  accent: JahatColors.bossNode,
                  isDark: isDark,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  /// Tier-1 sunken well metric tile (§3.3).
  Widget _buildMetricWell({
    required String label,
    required String value,
    required IconData icon,
    required Color accent,
    required bool isDark,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF071318) : const Color(0xFFE2EEF4),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: isDark
              ? const Color(0xFF142730)
              : const Color(0xFFCDE0E9),
          width: 1,
        ),
      ),
      child: Column(
        children: [
          Icon(icon, color: accent, size: 22),
          const SizedBox(height: 6),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontSize: 14,
              fontWeight: FontWeight.w800,
              color: isDark
                  ? JahatColors.foregroundDark
                  : JahatColors.foreground,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 10.5,
              color: isDark
                  ? JahatColors.mutedForegroundDark
                  : JahatColors.mutedForeground,
            ),
          ),
        ],
      ),
    );
  }
}

/// Atmospheric Living-World backdrop with vertical sky gradient, faint dot-grid
/// (`4%` opacity per §2), and soft radial ambient glow.
class _WorldBackdrop extends StatelessWidget {
  final bool isDark;

  const _WorldBackdrop({required this.isDark});

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Stack(
        children: [
          // Layer 0: Vertical atmospheric sky gradient
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: isDark
                    ? const [Color(0xFF040E16), JahatColors.backgroundDark]
                    : const [Color(0xFFEEF6FF), JahatColors.background],
              ),
            ),
            child: const SizedBox.expand(),
          ),
          // Layer 1: Faint 4% dot grid (24px spacing)
          Positioned.fill(
            child: CustomPaint(
              painter: _DotGridPainter(
                dotColor: (isDark ? Colors.white : JahatColors.primary)
                    .withValues(alpha: isDark ? 0.045 : 0.04),
              ),
            ),
          ),
          // Layer 2: Soft radial ambient glow behind hero region
          Positioned(
            top: -80,
            right: -60,
            child: Container(
              width: 260,
              height: 260,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    JahatColors.primary.withValues(
                      alpha: isDark ? 0.14 : 0.08,
                    ),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DotGridPainter extends CustomPainter {
  final Color dotColor;

  _DotGridPainter({required this.dotColor});

  @override
  void paint(Canvas canvas, Size size) {
    const spacing = 24.0;
    final paint = Paint()..color = dotColor;
    for (double y = spacing / 2; y < size.height; y += spacing) {
      for (double x = spacing / 2; x < size.width; x += spacing) {
        canvas.drawCircle(Offset(x, y), 1.3, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DotGridPainter oldDelegate) =>
      oldDelegate.dotColor != dotColor;
}

/// Tactile HUD pill with 3D bottom lip and micro press bounce (§5.1).
class _HudActionPill extends StatefulWidget {
  final IconData icon;
  final Color color;
  final Color lipColor;
  final String label;
  final int value;
  final bool isDark;
  final VoidCallback onTap;

  const _HudActionPill({
    required this.icon,
    required this.color,
    required this.lipColor,
    required this.label,
    required this.value,
    required this.isDark,
    required this.onTap,
  });

  @override
  State<_HudActionPill> createState() => _HudActionPillState();
}

class _HudActionPillState extends State<_HudActionPill> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final bg = widget.color.withValues(alpha: widget.isDark ? 0.16 : 0.10);
    final border = widget.color.withValues(alpha: 0.42);
    final lip = widget.lipColor.withValues(alpha: widget.isDark ? 0.55 : 0.28);

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) {
        setState(() => _pressed = false);
        HapticFeedback.lightImpact();
        widget.onTap();
      },
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedContainer(
        duration: JahatMotion.durationInstant,
        margin: EdgeInsets.only(top: _pressed ? 2.0 : 0.0),
        padding: EdgeInsets.only(bottom: _pressed ? 0.5 : 2.5),
        decoration: BoxDecoration(
          color: lip,
          borderRadius: BorderRadius.circular(JahatColors.radiusPill),
        ),
        child: Container(
          height: 36,
          padding: const EdgeInsets.symmetric(horizontal: 10),
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(JahatColors.radiusPill),
            border: Border.all(color: border, width: 1.5),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(widget.icon, size: 17, color: widget.color),
              const SizedBox(width: 5),
              Text(
                fa(widget.value),
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 13.5,
                  fontWeight: FontWeight.w900,
                  color: widget.color,
                ),
              ),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  widget.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 10.5,
                    fontWeight: FontWeight.w600,
                    color: widget.isDark
                        ? JahatColors.foregroundDark.withValues(alpha: 0.78)
                        : JahatColors.mutedForeground,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Glass-tube glossy progress bar for the dark Hero Quest Card (§6.1).
class _HeroGlossyProgressBar extends StatelessWidget {
  final double value;

  const _HeroGlossyProgressBar({required this.value});

  @override
  Widget build(BuildContext context) {
    final clamped = value.clamp(0.0, 1.0);
    return Container(
      height: 12,
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.26),
        borderRadius: BorderRadius.circular(JahatColors.radiusPill),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final isRtl = Directionality.of(context) == TextDirection.rtl;
          final fillWidth = math.max(
            constraints.maxWidth * clamped,
            clamped > 0 ? 12.0 : 0.0,
          );
          return Stack(
            children: [
              AnimatedPositioned(
                duration: JahatMotion.durationModerate,
                curve: JahatMotion.settle,
                right: isRtl ? 0 : null,
                left: isRtl ? null : 0,
                top: 0,
                bottom: 0,
                width: fillWidth.clamp(0.0, constraints.maxWidth),
                child: Container(
                  decoration: BoxDecoration(
                    color: JahatColors.accent,
                    borderRadius: BorderRadius.circular(JahatColors.radiusPill),
                  ),
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: Container(
                      height: 4,
                      margin: const EdgeInsets.symmetric(
                        horizontal: 4,
                        vertical: 1.5,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.35),
                        borderRadius: BorderRadius.circular(
                          JahatColors.radiusPill,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// Tactile 3D Quick Action tile with 2px border, 3px lip, and press travel (§4).
class _TactileQuickActionTile extends StatefulWidget {
  final _ActionItem item;
  final bool isDark;
  final VoidCallback onTap;

  const _TactileQuickActionTile({
    required this.item,
    required this.isDark,
    required this.onTap,
  });

  @override
  State<_TactileQuickActionTile> createState() =>
      _TactileQuickActionTileState();
}

class _TactileQuickActionTileState extends State<_TactileQuickActionTile> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final item = widget.item;
    final lipColor = widget.isDark
        ? const Color(0xFF081115)
        : const Color(0xFFC5D6DF);
    final borderColor = widget.isDark
        ? const Color(0xFF1E323B)
        : const Color(0xFFD7E4E9);
    final cardBg = widget.isDark ? JahatColors.cardDark : JahatColors.card;

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) {
        setState(() => _pressed = false);
        HapticFeedback.lightImpact();
        widget.onTap();
      },
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedContainer(
        duration: JahatMotion.durationInstant,
        margin: EdgeInsets.only(top: _pressed ? 2.5 : 0.0),
        padding: EdgeInsets.only(bottom: _pressed ? 0.5 : 3.0),
        decoration: BoxDecoration(
          color: lipColor,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            color: cardBg,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: borderColor, width: 2),
          ),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: item.color.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: item.color.withValues(alpha: 0.35),
                    width: 1.5,
                  ),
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
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: widget.isDark
                            ? JahatColors.foregroundDark
                            : JahatColors.foreground,
                      ),
                    ),
                    Text(
                      item.subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 10.5,
                        color: widget.isDark
                            ? JahatColors.mutedForegroundDark
                            : JahatColors.mutedForeground,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ActionItem {
  final String title;
  final String subtitle;
  final IconData icon;
  final Color color;
  final Color lipColor;
  final String route;

  _ActionItem({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.color,
    required this.lipColor,
    required this.route,
  });
}
