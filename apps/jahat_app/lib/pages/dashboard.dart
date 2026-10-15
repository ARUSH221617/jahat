import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/provider/dashboard_provider.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/pet_provider.dart';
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
      child: Scaffold(
        backgroundColor: isDark
            ? JahatColors.backgroundDark
            : JahatColors.background,
        body: dashboardState.isLoading && dashboardState.stats == null
            ? const LoadingState.dashboard()
            : SingleChildScrollView(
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
                    _buildQuickResumeCard(context, isDark),
                    const SizedBox(height: 20),

                    // Pet Companion Banner
                    _buildPetCompanionCard(context, pet, isDark),
                    const SizedBox(height: 24),

                    // Quick Action Grid (Roadmap, Chat, Skill Tree, Leaderboard)
                    _buildQuickActions(context, isDark),
                    const SizedBox(height: 24),

                    // Daily Study Summary Stats
                    _buildOverviewStats(isDark),
                    const SizedBox(height: 80),
                  ],
                ),
              ),
      ),
    );
  }

  Widget _buildGamificationBar(dynamic gamification, bool isDark) {
    final streak = gamification.streakDays > 0 ? gamification.streakDays : 14;
    final xp = gamification.totalXp > 0 ? gamification.totalXp : 1420;
    final level = gamification.currentLevel > 0 ? gamification.currentLevel : 4;
    final gems = gamification.gems > 0 ? gamification.gems : 32;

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
                    Text(
                      'سطح $level',
                      style: const TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '$xp XP',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11,
                        color: JahatColors.mutedForeground,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: 0.65,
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
                    Text(
                      '$streak روز',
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
                    Text(
                      '$gems',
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

  Widget _buildQuickResumeCard(BuildContext context, bool isDark) {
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
                child: const Text(
                  'آخرین گره فعال در مسیر',
                  style: TextStyle(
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
          const Text(
            'مسیر آموزش ریاضی دهم',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'مرحله ۳: آزمونک تسلط مبحث معادلات و اتحادها',
            style: TextStyle(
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
              label: const Text(
                'ادامه یادگیری در نقشه راه',
                style: TextStyle(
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
    dynamic pet,
    bool isDark,
  ) {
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
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: JahatColors.primary.withValues(alpha: 0.15),
                ),
                child: const Center(
                  child: Icon(
                    Icons.pets_rounded,
                    color: JahatColors.primary,
                    size: 28,
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: const [
                    Text(
                      'جهت‌یار: «آماده‌ای برای شکستن رکورد امروز؟»',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'برای پرورش، تغذیه و دریافت چالش‌های جدید ضربه بزنید.',
                      style: TextStyle(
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

  Widget _buildOverviewStats(bool isDark) {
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
              _buildMetric('زمان مطالعه', '۸.۵ ساعت', Icons.timer_rounded),
              _buildMetric(
                'تست‌های حل‌شده',
                '۱۲۴ تست',
                Icons.check_circle_outline_rounded,
              ),
              _buildMetric(
                'دقت پاسخ‌ها',
                '۸۶٪',
                Icons.pie_chart_outline_rounded,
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
