import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';

enum _LoadingStateType {
  defaultLayout,
  list,
  grid,
  dashboard,
  gamificationBar,
  quickResumeCard,
  petCard,
  overviewStats,
  profile,
  reports,
  exam,
  leaderboard,
  remedial,
  skillTree,
  roadmap,
}

/// Standard layout-matched skeleton loading state (§8 Zero-Mock Policy: never a bare spinner).
class LoadingState extends StatelessWidget {
  final int itemCount;
  final double itemHeight;
  final bool showLeading;
  final int crossAxisCount;
  final EdgeInsetsGeometry? padding;
  final _LoadingStateType _type;

  /// Default layout with avatar header and card list (for backward compatibility).
  const LoadingState({
    super.key,
    this.itemCount = 4,
    this.itemHeight = 80.0,
    this.padding,
  }) : showLeading = true,
       crossAxisCount = 2,
       _type = _LoadingStateType.defaultLayout;

  /// List view skeleton (exams, mini-quizzes, notifications, downloads).
  const LoadingState.list({
    super.key,
    this.itemCount = 5,
    this.itemHeight = 76.0,
    this.showLeading = true,
    this.padding,
  }) : crossAxisCount = 1,
       _type = _LoadingStateType.list;

  /// Grid view skeleton (courses catalog, study modules).
  const LoadingState.grid({
    super.key,
    this.itemCount = 4,
    this.itemHeight = 220.0,
    this.crossAxisCount = 2,
    this.padding,
  }) : showLeading = false,
       _type = _LoadingStateType.grid;

  /// Full-page Dashboard skeleton matching gamification bar, hero card, pet companion, and stats.
  const LoadingState.dashboard({super.key, this.padding})
    : itemCount = 4,
      itemHeight = 80.0,
      showLeading = true,
      crossAxisCount = 2,
      _type = _LoadingStateType.dashboard;

  /// Gamification header bar skeleton (Level, XP, streak, gems).
  const LoadingState.gamificationBar({super.key, this.padding})
    : itemCount = 1,
      itemHeight = 56.0,
      showLeading = true,
      crossAxisCount = 1,
      _type = _LoadingStateType.gamificationBar;

  /// Quick resume hero card skeleton with title, progress, and action button.
  const LoadingState.quickResumeCard({super.key, this.padding})
    : itemCount = 1,
      itemHeight = 150.0,
      showLeading = true,
      crossAxisCount = 1,
      _type = _LoadingStateType.quickResumeCard;

  /// Virtual pet companion card skeleton with avatar and mood text.
  const LoadingState.petCard({super.key, this.padding})
    : itemCount = 1,
      itemHeight = 80.0,
      showLeading = true,
      crossAxisCount = 1,
      _type = _LoadingStateType.petCard;

  /// Weekly overview study statistics skeleton with 3 KPI metric tiles.
  const LoadingState.overviewStats({super.key, this.padding})
    : itemCount = 3,
      itemHeight = 80.0,
      showLeading = true,
      crossAxisCount = 3,
      _type = _LoadingStateType.overviewStats;

  /// Profile page skeleton with avatar, stats row, tabs, and activity calendar.
  const LoadingState.profile({super.key, this.padding})
    : itemCount = 3,
      itemHeight = 60.0,
      showLeading = true,
      crossAxisCount = 3,
      _type = _LoadingStateType.profile;

  /// Reports and analytics skeleton with filter pills, trend chart card, and metrics.
  const LoadingState.reports({super.key, this.padding})
    : itemCount = 3,
      itemHeight = 100.0,
      showLeading = false,
      crossAxisCount = 1,
      _type = _LoadingStateType.reports;

  /// Exam and boss battle screen skeleton with timer, question card, and 4 choices.
  const LoadingState.exam({super.key, this.padding})
    : itemCount = 4,
      itemHeight = 56.0,
      showLeading = false,
      crossAxisCount = 1,
      _type = _LoadingStateType.exam;

  /// Gamification Leaderboard skeleton with podium top-3 and ranking rows.
  const LoadingState.leaderboard({super.key, this.padding})
    : itemCount = 6,
      itemHeight = 64.0,
      showLeading = true,
      crossAxisCount = 1,
      _type = _LoadingStateType.leaderboard;

  /// AI Remedial dashboard skeleton with score badge, mastery bars, and action cards.
  const LoadingState.remedial({super.key, this.padding})
    : itemCount = 3,
      itemHeight = 90.0,
      showLeading = true,
      crossAxisCount = 1,
      _type = _LoadingStateType.remedial;

  /// Skill tree canvas skeleton with branching nodes.
  const LoadingState.skillTree({super.key, this.padding})
    : itemCount = 4,
      itemHeight = 80.0,
      showLeading = true,
      crossAxisCount = 1,
      _type = _LoadingStateType.skillTree;

  /// Duolingo-style learning roadmap skeleton with winding milestone nodes.
  const LoadingState.roadmap({super.key, this.padding})
    : itemCount = 5,
      itemHeight = 90.0,
      showLeading = true,
      crossAxisCount = 1,
      _type = _LoadingStateType.roadmap;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    switch (_type) {
      case _LoadingStateType.list:
        return _buildList(context, isDark);
      case _LoadingStateType.grid:
        return _buildGrid(context, isDark);
      case _LoadingStateType.dashboard:
        return _buildDashboard(context, isDark);
      case _LoadingStateType.gamificationBar:
        return _buildGamificationBarSkeleton(context, isDark);
      case _LoadingStateType.quickResumeCard:
        return _buildQuickResumeCardSkeleton(context, isDark);
      case _LoadingStateType.petCard:
        return _buildPetCardSkeleton(context, isDark);
      case _LoadingStateType.overviewStats:
        return _buildOverviewStatsSkeleton(context, isDark);
      case _LoadingStateType.profile:
        return _buildProfile(context, isDark);
      case _LoadingStateType.reports:
        return _buildReports(context, isDark);
      case _LoadingStateType.exam:
        return _buildExam(context, isDark);
      case _LoadingStateType.leaderboard:
        return _buildLeaderboard(context, isDark);
      case _LoadingStateType.remedial:
        return _buildRemedial(context, isDark);
      case _LoadingStateType.skillTree:
        return _buildSkillTree(context, isDark);
      case _LoadingStateType.roadmap:
        return _buildRoadmap(context, isDark);
      case _LoadingStateType.defaultLayout:
        return _buildDefault(context, isDark);
    }
  }

  Widget _buildDefault(BuildContext context, bool isDark) {
    return ListView(
      physics: const NeverScrollableScrollPhysics(),
      padding: padding ?? const EdgeInsets.all(AppDimensions.space16),
      children: [
        Row(
          children: [
            const JahatSkeleton.circle(size: 48),
            const SizedBox(width: AppDimensions.space12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  JahatSkeleton(width: 140, height: 16),
                  SizedBox(height: AppDimensions.space8),
                  JahatSkeleton(width: 90, height: 12),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: AppDimensions.space24),
        const JahatSkeleton(width: double.infinity, height: 28),
        const SizedBox(height: AppDimensions.space16),
        for (int i = 0; i < itemCount; i++) ...[
          JahatSkeleton(
            width: double.infinity,
            height: itemHeight,
            borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
          ),
          if (i < itemCount - 1) const SizedBox(height: AppDimensions.space12),
        ],
      ],
    );
  }

  Widget _buildList(BuildContext context, bool isDark) {
    return ListView(
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      padding: padding ?? const EdgeInsets.all(AppDimensions.space16),
      children: [
        for (int i = 0; i < itemCount; i++) ...[
          Container(
            padding: const EdgeInsets.all(AppDimensions.space16),
            decoration: BoxDecoration(
              color: isDark ? JahatColors.cardDark : JahatColors.card,
              borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
              border: Border.all(
                color: isDark ? JahatColors.borderDark : JahatColors.border,
                width: 0.8,
              ),
            ),
            child: Row(
              children: [
                if (showLeading) ...[
                  JahatSkeleton(
                    width: 44,
                    height: 44,
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  ),
                  const SizedBox(width: AppDimensions.space12),
                ],
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      JahatSkeleton(
                        width: i.isEven ? 160 : 130,
                        height: 15,
                        borderRadius: BorderRadius.circular(4),
                      ),
                      const SizedBox(height: AppDimensions.space8),
                      JahatSkeleton(
                        width: i.isEven ? 100 : 140,
                        height: 11,
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: AppDimensions.space12),
                const JahatSkeleton(
                  width: 50,
                  height: 24,
                  borderRadius: BorderRadius.all(
                    Radius.circular(AppDimensions.radiusPill),
                  ),
                ),
              ],
            ),
          ),
          if (i < itemCount - 1) const SizedBox(height: AppDimensions.space12),
        ],
      ],
    );
  }

  Widget _buildGrid(BuildContext context, bool isDark) {
    return GridView.builder(
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      padding: padding ?? const EdgeInsets.all(AppDimensions.space16),
      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: crossAxisCount,
        crossAxisSpacing: AppDimensions.space12,
        mainAxisSpacing: AppDimensions.space12,
        childAspectRatio: 0.78,
      ),
      itemCount: itemCount,
      itemBuilder: (_, i) => Container(
        decoration: BoxDecoration(
          color: isDark ? JahatColors.cardDark : JahatColors.card,
          borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
          border: Border.all(
            color: isDark ? JahatColors.borderDark : JahatColors.border,
            width: 0.8,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Expanded(
              flex: 3,
              child: JahatSkeleton(
                width: double.infinity,
                height: double.infinity,
                borderRadius: BorderRadius.vertical(
                  top: Radius.circular(AppDimensions.radiusLg),
                ),
              ),
            ),
            Expanded(
              flex: 2,
              child: Padding(
                padding: const EdgeInsets.all(AppDimensions.space12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    JahatSkeleton(
                      width: i.isEven ? 120 : 90,
                      height: 13,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    const JahatSkeleton(
                      width: 70,
                      height: 10,
                      borderRadius: BorderRadius.all(Radius.circular(3)),
                    ),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: const [
                        JahatSkeleton(
                          width: 44,
                          height: 16,
                          borderRadius: BorderRadius.all(
                            Radius.circular(AppDimensions.radiusPill),
                          ),
                        ),
                        JahatSkeleton(
                          width: 36,
                          height: 16,
                          borderRadius: BorderRadius.all(
                            Radius.circular(AppDimensions.radiusPill),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildGamificationBarSkeleton(BuildContext context, bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                JahatSkeleton(width: 80, height: 14),
                SizedBox(height: 8),
                JahatSkeleton(width: double.infinity, height: 6),
              ],
            ),
          ),
          const SizedBox(width: 16),
          const JahatSkeleton.pill(width: 56, height: 26),
          const SizedBox(width: 8),
          const JahatSkeleton.pill(width: 56, height: 26),
        ],
      ),
    );
  }

  Widget _buildQuickResumeCardSkeleton(BuildContext context, bool isDark) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              JahatSkeleton(
                width: 90,
                height: 20,
                borderRadius: BorderRadius.all(Radius.circular(8)),
              ),
              JahatSkeleton.circle(size: 22),
            ],
          ),
          const SizedBox(height: 14),
          const JahatSkeleton(width: 180, height: 20),
          const SizedBox(height: 8),
          const JahatSkeleton(width: 240, height: 14),
          const SizedBox(height: 18),
          const JahatSkeleton(
            width: double.infinity,
            height: 44,
            borderRadius: BorderRadius.all(Radius.circular(10)),
          ),
        ],
      ),
    );
  }

  Widget _buildPetCardSkeleton(BuildContext context, bool isDark) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      child: Row(
        children: [
          const JahatSkeleton.circle(size: 56),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                JahatSkeleton(width: 160, height: 14),
                SizedBox(height: 8),
                JahatSkeleton(width: 210, height: 11),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const JahatSkeleton(width: 14, height: 14),
        ],
      ),
    );
  }

  Widget _buildOverviewStatsSkeleton(BuildContext context, bool isDark) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const JahatSkeleton(width: 120, height: 16),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: List.generate(
              3,
              (_) => const Expanded(
                child: Column(
                  children: [
                    JahatSkeleton.circle(size: 22),
                    SizedBox(height: 6),
                    JahatSkeleton(width: 52, height: 16),
                    SizedBox(height: 4),
                    JahatSkeleton(width: 68, height: 11),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDashboard(BuildContext context, bool isDark) {
    return SingleChildScrollView(
      physics: const NeverScrollableScrollPhysics(),
      padding: padding ?? const EdgeInsets.all(AppDimensions.space16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 1. Gamification Bar Skeleton
          _buildGamificationBarSkeleton(context, isDark),
          const SizedBox(height: 18),

          // 2. Hero Quick Resume Card Skeleton
          _buildQuickResumeCardSkeleton(context, isDark),
          const SizedBox(height: 20),

          // 3. Pet Companion Card Skeleton
          _buildPetCardSkeleton(context, isDark),
          const SizedBox(height: 24),

          // 4. Quick Actions 4-tile Skeleton
          Row(
            children: List.generate(
              4,
              (index) => Expanded(
                child: Padding(
                  padding: EdgeInsets.only(left: index < 3 ? 8.0 : 0.0),
                  child: Container(
                    height: 70,
                    decoration: BoxDecoration(
                      color: isDark ? JahatColors.cardDark : JahatColors.card,
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusLg,
                      ),
                      border: Border.all(
                        color: isDark
                            ? JahatColors.borderDark
                            : JahatColors.border,
                      ),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: const [
                        JahatSkeleton.circle(size: 24),
                        SizedBox(height: 6),
                        JahatSkeleton(width: 40, height: 8),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 24),

          // 5. Daily Overview Stats Skeleton
          _buildOverviewStatsSkeleton(context, isDark),
        ],
      ),
    );
  }

  Widget _buildProfile(BuildContext context, bool isDark) {
    return SingleChildScrollView(
      physics: const NeverScrollableScrollPhysics(),
      padding: padding ?? const EdgeInsets.all(AppDimensions.space16),
      child: Column(
        children: [
          const SizedBox(height: 12),
          const Center(child: JahatSkeleton.circle(size: 88)),
          const SizedBox(height: 14),
          const Center(child: JahatSkeleton(width: 150, height: 18)),
          const SizedBox(height: 8),
          const Center(child: JahatSkeleton.pill(width: 100, height: 22)),
          const SizedBox(height: 24),

          // Stats 3-card Row
          Row(
            children: List.generate(
              3,
              (index) => Expanded(
                child: Padding(
                  padding: EdgeInsets.symmetric(
                    horizontal: index == 1 ? 8.0 : 0.0,
                  ),
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    decoration: BoxDecoration(
                      color: isDark ? JahatColors.cardDark : JahatColors.card,
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusLg,
                      ),
                      border: Border.all(
                        color: isDark
                            ? JahatColors.borderDark
                            : JahatColors.border,
                      ),
                    ),
                    child: Column(
                      children: const [
                        JahatSkeleton(width: 36, height: 18),
                        SizedBox(height: 6),
                        JahatSkeleton(width: 50, height: 10),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 24),

          // Activity / History Card Skeleton
          Container(
            height: 180,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: isDark ? JahatColors.cardDark : JahatColors.card,
              borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
              border: Border.all(
                color: isDark ? JahatColors.borderDark : JahatColors.border,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const JahatSkeleton(width: 120, height: 16),
                const SizedBox(height: 16),
                Expanded(
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: List.generate(
                      7,
                      (i) => JahatSkeleton(
                        width: 24,
                        height: 30.0 + (i * 12.0) % 70.0,
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          for (int i = 0; i < 3; i++) ...[
            Container(
              height: 52,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: isDark ? JahatColors.cardDark : JahatColors.card,
                borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
                border: Border.all(
                  color: isDark ? JahatColors.borderDark : JahatColors.border,
                ),
              ),
              child: Row(
                children: const [
                  JahatSkeleton.circle(size: 26),
                  SizedBox(width: 12),
                  JahatSkeleton(width: 110, height: 14),
                  Spacer(),
                  JahatSkeleton(width: 16, height: 16),
                ],
              ),
            ),
            const SizedBox(height: 10),
          ],
        ],
      ),
    );
  }

  Widget _buildReports(BuildContext context, bool isDark) {
    return SingleChildScrollView(
      physics: const NeverScrollableScrollPhysics(),
      padding: padding ?? const EdgeInsets.all(AppDimensions.space16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Filter Row
          Row(
            children: const [
              JahatSkeleton.pill(width: 72, height: 32),
              SizedBox(width: 8),
              JahatSkeleton.pill(width: 72, height: 32),
              SizedBox(width: 8),
              JahatSkeleton.pill(width: 72, height: 32),
            ],
          ),
          const SizedBox(height: 20),

          // Big Trend Chart Card Skeleton
          Container(
            height: 230,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: isDark ? JahatColors.cardDark : JahatColors.card,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              border: Border.all(
                color: isDark ? JahatColors.borderDark : JahatColors.border,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: const [
                    JahatSkeleton(width: 130, height: 16),
                    JahatSkeleton.pill(width: 50, height: 20),
                  ],
                ),
                const SizedBox(height: 20),
                Expanded(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                    children: List.generate(
                      6,
                      (i) => JahatSkeleton(
                        width: 32,
                        height: 40.0 + ((i + 1) * 20.0) % 110.0,
                        borderRadius: const BorderRadius.vertical(
                          top: Radius.circular(6),
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                const Divider(height: 1),
                const SizedBox(height: 8),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: List.generate(
                    6,
                    (_) => const JahatSkeleton(width: 28, height: 8),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Metric Summary Cards
          for (int i = 0; i < 3; i++) ...[
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: isDark ? JahatColors.cardDark : JahatColors.card,
                borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
                border: Border.all(
                  color: isDark ? JahatColors.borderDark : JahatColors.border,
                ),
              ),
              child: Row(
                children: [
                  const JahatSkeleton.circle(size: 38),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: const [
                        JahatSkeleton(width: 110, height: 14),
                        SizedBox(height: 6),
                        JahatSkeleton(width: 160, height: 10),
                      ],
                    ),
                  ),
                  const JahatSkeleton(width: 44, height: 20),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],
        ],
      ),
    );
  }

  Widget _buildExam(BuildContext context, bool isDark) {
    return SingleChildScrollView(
      physics: const NeverScrollableScrollPhysics(),
      padding: padding ?? const EdgeInsets.all(AppDimensions.space16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Timer & Score header
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              JahatSkeleton.pill(width: 110, height: 32),
              JahatSkeleton.pill(width: 80, height: 32),
            ],
          ),
          const SizedBox(height: 14),
          const JahatSkeleton(width: double.infinity, height: 6),
          const SizedBox(height: 20),

          // Question Card
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: isDark ? JahatColors.cardDark : JahatColors.card,
              borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
              border: Border.all(
                color: isDark ? JahatColors.borderDark : JahatColors.border,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                JahatSkeleton(width: 80, height: 12),
                SizedBox(height: 12),
                JahatSkeleton(width: double.infinity, height: 16),
                SizedBox(height: 8),
                JahatSkeleton(width: 240, height: 16),
              ],
            ),
          ),
          const SizedBox(height: 18),

          // 4 Options
          for (int i = 0; i < 4; i++) ...[
            Container(
              height: 54,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              decoration: BoxDecoration(
                color: isDark ? JahatColors.cardDark : JahatColors.card,
                borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
                border: Border.all(
                  color: isDark ? JahatColors.borderDark : JahatColors.border,
                ),
              ),
              child: Row(
                children: [
                  const JahatSkeleton.circle(size: 26),
                  const SizedBox(width: 12),
                  JahatSkeleton(width: 120.0 + (i * 25.0) % 90.0, height: 14),
                ],
              ),
            ),
            const SizedBox(height: 10),
          ],
          const SizedBox(height: 18),

          // Navigation buttons
          Row(
            children: const [
              Expanded(child: JahatSkeleton.pill(height: 46)),
              SizedBox(width: 12),
              Expanded(child: JahatSkeleton.pill(height: 46)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildLeaderboard(BuildContext context, bool isDark) {
    return SingleChildScrollView(
      physics: const NeverScrollableScrollPhysics(),
      padding:
          padding ?? const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Column(
        children: [
          // Top 3 Podium
          Container(
            padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 16),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                // 2nd Place (Silver)
                Column(
                  children: [
                    const JahatSkeleton.circle(size: 50),
                    const SizedBox(height: 8),
                    const JahatSkeleton(width: 60, height: 12),
                    const SizedBox(height: 6),
                    Container(
                      width: 72,
                      height: 75,
                      decoration: BoxDecoration(
                        color: isDark ? JahatColors.cardDark : JahatColors.card,
                        borderRadius: const BorderRadius.vertical(
                          top: Radius.circular(10),
                        ),
                        border: Border.all(
                          color: isDark
                              ? JahatColors.borderDark
                              : JahatColors.border,
                        ),
                      ),
                    ),
                  ],
                ),
                // 1st Place (Gold)
                Column(
                  children: [
                    const JahatSkeleton.circle(size: 64),
                    const SizedBox(height: 8),
                    const JahatSkeleton(width: 70, height: 14),
                    const SizedBox(height: 6),
                    Container(
                      width: 82,
                      height: 105,
                      decoration: BoxDecoration(
                        color: isDark ? JahatColors.cardDark : JahatColors.card,
                        borderRadius: const BorderRadius.vertical(
                          top: Radius.circular(10),
                        ),
                        border: Border.all(
                          color: isDark
                              ? JahatColors.borderDark
                              : JahatColors.border,
                        ),
                      ),
                    ),
                  ],
                ),
                // 3rd Place (Bronze)
                Column(
                  children: [
                    const JahatSkeleton.circle(size: 46),
                    const SizedBox(height: 8),
                    const JahatSkeleton(width: 55, height: 12),
                    const SizedBox(height: 6),
                    Container(
                      width: 68,
                      height: 55,
                      decoration: BoxDecoration(
                        color: isDark ? JahatColors.cardDark : JahatColors.card,
                        borderRadius: const BorderRadius.vertical(
                          top: Radius.circular(10),
                        ),
                        border: Border.all(
                          color: isDark
                              ? JahatColors.borderDark
                              : JahatColors.border,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Ranking Rows
          for (int i = 0; i < 5; i++) ...[
            Container(
              height: 56,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              decoration: BoxDecoration(
                color: isDark ? JahatColors.cardDark : JahatColors.card,
                borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
                border: Border.all(
                  color: isDark ? JahatColors.borderDark : JahatColors.border,
                ),
              ),
              child: Row(
                children: [
                  const JahatSkeleton(width: 22, height: 14),
                  const SizedBox(width: 12),
                  const JahatSkeleton.circle(size: 34),
                  const SizedBox(width: 12),
                  JahatSkeleton(width: i.isEven ? 130 : 100, height: 14),
                  const Spacer(),
                  const JahatSkeleton.pill(width: 52, height: 22),
                ],
              ),
            ),
            const SizedBox(height: 8),
          ],
        ],
      ),
    );
  }

  Widget _buildRemedial(BuildContext context, bool isDark) {
    return SingleChildScrollView(
      physics: const NeverScrollableScrollPhysics(),
      padding: padding ?? const EdgeInsets.all(AppDimensions.space16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header score card
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: isDark ? JahatColors.cardDark : JahatColors.card,
              borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
              border: Border.all(
                color: isDark ? JahatColors.borderDark : JahatColors.border,
              ),
            ),
            child: Row(
              children: [
                const JahatSkeleton.circle(size: 68),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: const [
                      JahatSkeleton(width: 140, height: 16),
                      SizedBox(height: 8),
                      JahatSkeleton(width: 100, height: 12),
                      SizedBox(height: 12),
                      JahatSkeleton.pill(width: 90, height: 22),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Mastery level bars
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: isDark ? JahatColors.cardDark : JahatColors.card,
              borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
              border: Border.all(
                color: isDark ? JahatColors.borderDark : JahatColors.border,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const JahatSkeleton(width: 120, height: 14),
                const SizedBox(height: 14),
                for (int i = 0; i < 3; i++) ...[
                  Row(
                    children: const [
                      JahatSkeleton(width: 80, height: 12),
                      SizedBox(width: 12),
                      Expanded(
                        child: JahatSkeleton(height: 8, width: double.infinity),
                      ),
                    ],
                  ),
                  if (i < 2) const SizedBox(height: 12),
                ],
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Remedial action cards
          for (int i = 0; i < 3; i++) ...[
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: isDark ? JahatColors.cardDark : JahatColors.card,
                borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
                border: Border.all(
                  color: isDark ? JahatColors.borderDark : JahatColors.border,
                ),
              ),
              child: Row(
                children: [
                  const JahatSkeleton(
                    width: 44,
                    height: 44,
                    borderRadius: BorderRadius.all(Radius.circular(10)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: const [
                        JahatSkeleton(width: 130, height: 14),
                        SizedBox(height: 6),
                        JahatSkeleton(width: 180, height: 11),
                      ],
                    ),
                  ),
                  const JahatSkeleton.pill(width: 54, height: 26),
                ],
              ),
            ),
            const SizedBox(height: 10),
          ],
        ],
      ),
    );
  }

  Widget _buildSkillTree(BuildContext context, bool isDark) {
    return Stack(
      children: [
        // Tree Canvas Skeleton
        Positioned.fill(
          child: Center(
            child: SingleChildScrollView(
              physics: const NeverScrollableScrollPhysics(),
              padding: padding ?? const EdgeInsets.all(AppDimensions.space24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const SizedBox(height: 56),
                  // Root node skeleton
                  const JahatSkeleton.circle(size: 72),
                  const SizedBox(height: 8),
                  const JahatSkeleton.pill(width: 84, height: 14),
                  const SizedBox(height: 12),
                  Container(
                    width: 3,
                    height: 36,
                    color: isDark ? JahatColors.borderDark : JahatColors.border,
                  ),
                  const SizedBox(height: 12),
                  // Middle Tier 2-node branching skeleton
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Column(
                        children: const [
                          JahatSkeleton.circle(size: 56),
                          SizedBox(height: 6),
                          JahatSkeleton.pill(width: 68, height: 12),
                        ],
                      ),
                      const SizedBox(width: 48),
                      Column(
                        children: const [
                          JahatSkeleton.circle(size: 56),
                          SizedBox(height: 6),
                          JahatSkeleton.pill(width: 68, height: 12),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Container(
                    width: 3,
                    height: 36,
                    color: isDark ? JahatColors.borderDark : JahatColors.border,
                  ),
                  const SizedBox(height: 12),
                  // Leaf tier node skeleton
                  const JahatSkeleton.circle(size: 64),
                  const SizedBox(height: 6),
                  const JahatSkeleton.pill(width: 76, height: 12),
                  const SizedBox(height: 20),
                  const JahatSkeleton(width: 140, height: 14),
                ],
              ),
            ),
          ),
        ),

        // Top Header: Course selector pill & Zoom hint pill skeletons (like Roadmap)
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          child: SafeArea(
            bottom: false,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              child: Row(
                children: [
                  // Course switcher dropdown skeleton
                  Expanded(
                    child: Container(
                      height: 38,
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      decoration: BoxDecoration(
                        color: isDark ? JahatColors.cardDark : JahatColors.card,
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusPill,
                        ),
                        border: Border.all(
                          color: isDark
                              ? JahatColors.borderDark.withValues(alpha: 0.6)
                              : JahatColors.border.withValues(alpha: 0.6),
                        ),
                      ),
                      child: Row(
                        children: const [
                          JahatSkeleton.circle(size: 18),
                          SizedBox(width: 10),
                          JahatSkeleton(width: 110, height: 12),
                          Spacer(),
                          JahatSkeleton.circle(size: 14),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  // Zoom hint pill skeleton
                  Container(
                    height: 38,
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    decoration: BoxDecoration(
                      color: isDark ? JahatColors.cardDark : JahatColors.card,
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusPill,
                      ),
                      border: Border.all(
                        color: isDark
                            ? JahatColors.borderDark.withValues(alpha: 0.6)
                            : JahatColors.border.withValues(alpha: 0.6),
                      ),
                    ),
                    child: Row(
                      children: const [
                        JahatSkeleton.circle(size: 16),
                        SizedBox(width: 6),
                        JahatSkeleton(width: 54, height: 10),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildRoadmap(BuildContext context, bool isDark) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final canvasHeight = constraints.maxHeight;
        final baselineY = (canvasHeight * 0.42).clamp(160.0, 320.0);
        const double waveAmplitude = 25.0;
        const double nodeSpacingX = 100.0;
        final isRtl = Directionality.of(context) == TextDirection.rtl;

        // Display 6 skeleton nodes along the horizontal winding line
        const int nodeCount = 6;
        final double totalWidth = math.max(
          constraints.maxWidth * 1.35,
          180.0 + (nodeCount * nodeSpacingX),
        );

        final List<Offset> positions = [];
        for (int i = 0; i < nodeCount; i++) {
          final x = isRtl
              ? (totalWidth - 100.0 - (i * nodeSpacingX))
              : (100.0 + (i * nodeSpacingX));
          final y = baselineY + waveAmplitude * (i % 2 == 0 ? 0.75 : -0.75);
          positions.add(Offset(x, y));
        }

        return Stack(
          children: [
            // Horizontal scrolling canvas skeleton
            Positioned.fill(
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                physics: const NeverScrollableScrollPhysics(),
                child: SizedBox(
                  width: totalWidth,
                  height: canvasHeight,
                  child: Stack(
                    children: [
                      // Node Stepping Stone Skeletons
                      for (int i = 0; i < nodeCount; i++) ...[
                        Positioned(
                          left: positions[i].dx - 40,
                          top: positions[i].dy - 40,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                width: 80,
                                height: 80,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: isDark
                                      ? JahatColors.cardDark
                                      : JahatColors.card,
                                  border: Border.all(
                                    color: isDark
                                        ? JahatColors.borderDark.withValues(
                                            alpha: 0.5,
                                          )
                                        : JahatColors.border.withValues(
                                            alpha: 0.5,
                                          ),
                                    width: 3,
                                  ),
                                ),
                                child: const Center(
                                  child: JahatSkeleton.circle(size: 60),
                                ),
                              ),
                              const SizedBox(height: 8),
                              const JahatSkeleton.pill(width: 72, height: 14),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),

            // Top Header: Course Pill & Session/Chapter Pill Skeletons
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              child: SafeArea(
                bottom: false,
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 8,
                  ),
                  child: Row(
                    children: [
                      // Course switcher pill skeleton (flex: 3)
                      Expanded(
                        flex: 3,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color:
                                (isDark
                                        ? const Color(0xFF101D24)
                                        : Colors.white)
                                    .withValues(alpha: 0.92),
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusPill,
                            ),
                            border: Border.all(
                              color: isDark ? Colors.white12 : Colors.black12,
                            ),
                          ),
                          child: Row(
                            children: const [
                              JahatSkeleton.circle(size: 16),
                              SizedBox(width: 8),
                              Expanded(
                                child: JahatSkeleton(
                                  width: double.infinity,
                                  height: 12,
                                ),
                              ),
                              SizedBox(width: 6),
                              JahatSkeleton.circle(size: 14),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      // Chapter/Session switcher pill skeleton (flex: 2)
                      Expanded(
                        flex: 2,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color:
                                (isDark
                                        ? const Color(0xFF101D24)
                                        : Colors.white)
                                    .withValues(alpha: 0.92),
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusPill,
                            ),
                            border: Border.all(
                              color: isDark ? Colors.white12 : Colors.black12,
                            ),
                          ),
                          child: Row(
                            children: const [
                              JahatSkeleton.circle(size: 16),
                              SizedBox(width: 8),
                              Expanded(
                                child: JahatSkeleton(
                                  width: double.infinity,
                                  height: 12,
                                ),
                              ),
                              SizedBox(width: 6),
                              JahatSkeleton.circle(size: 14),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),

            // Bottom-left Pet Companion Skeleton (جهت‌یار)
            Positioned(
              left: 16,
              bottom: 84,
              child: Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: isDark ? JahatColors.cardDark : JahatColors.card,
                  border: Border.all(
                    color: isDark ? JahatColors.borderDark : JahatColors.border,
                    width: 2,
                  ),
                ),
                child: const Center(child: JahatSkeleton.circle(size: 48)),
              ),
            ),
          ],
        );
      },
    );
  }
}
