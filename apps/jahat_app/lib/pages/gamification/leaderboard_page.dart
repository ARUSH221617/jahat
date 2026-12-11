import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/widgets/atoms/jahat_numeral.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';

/// Legacy alias for backward compatibility.
typedef LeaderboardUser = LeaderboardEntry;

/// Student Leaderboard Page (§5.9) with podium and rankings.
class LeaderboardPage extends ConsumerStatefulWidget {
  const LeaderboardPage({super.key});

  @override
  ConsumerState<LeaderboardPage> createState() => _LeaderboardPageState();
}

class _LeaderboardPageState extends ConsumerState<LeaderboardPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  List<LeaderboardEntry> _weeklyUsers = const [];
  List<LeaderboardEntry> _allTimeUsers = const [];
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _tabController.addListener(() {
      if (!_tabController.indexIsChanging) {
        setState(() {});
      }
    });
    _loadLeaderboards();
  }

  Future<void> _loadLeaderboards() async {
    setState(() => _isLoading = true);
    final notifier = ref.read(gamificationProvider.notifier);
    final weekly = await notifier.fetchWeeklyLeaderboard();
    final allTime = await notifier.fetchAllTimeLeaderboard();
    if (mounted) {
      setState(() {
        _weeklyUsers = weekly;
        _allTimeUsers = allTime;
        _isLoading = false;
      });
    }
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return MoodScope(
      mood: JahatMood.world,
      child: Template(
        pageTitle: 'جدول برترین‌ها',
        showBackButton: true,
        child: Scaffold(
          backgroundColor: isDark
              ? JahatColors.backgroundDark
              : JahatColors.background,
          body: Column(
            children: [
              // Tab Bar
              Container(
                color: isDark ? JahatColors.cardDark : JahatColors.card,
                child: TabBar(
                  controller: _tabController,
                  onTap: (_) => setState(() {}),
                  labelStyle: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.bold,
                  ),
                  labelColor: JahatColors.primary,
                  unselectedLabelColor: JahatColors.mutedForeground,
                  indicatorColor: JahatColors.primary,
                  tabs: const [
                    Tab(text: 'هفتگی'),
                    Tab(text: 'کل دوره'),
                  ],
                ),
              ),

              // Leaderboard content
              Expanded(
                child: _isLoading
                    ? const LoadingState.leaderboard()
                    : TabBarView(
                        controller: _tabController,
                        children: [
                          _buildLeaderboardList(_weeklyUsers, isDark),
                          _buildLeaderboardList(_allTimeUsers, isDark),
                        ],
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLeaderboardList(List<LeaderboardEntry> users, bool isDark) {
    if (users.isEmpty) {
      return const EmptyState(
        title: 'هنوز کسی امتیاز نگرفته. تو اول باش!',
        icon: Icons.emoji_events_outlined,
      );
    }

    return ListView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
      children: [
        // Top 3 Podium
        if (users.length >= 3) _buildPodium(users, isDark),
        const SizedBox(height: 24),

        // Ranking List
        for (final user in users) ...[
          _buildRankingRow(user, isDark),
          const SizedBox(height: 8),
        ],
      ],
    );
  }

  Widget _buildPodium(List<LeaderboardEntry> users, bool isDark) {
    final first = users[0];
    final second = users[1];
    final third = users[2];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(JahatColors.radiusXl),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          _buildPodiumPillar(second, 2, const Color(0xFF94A3B8), 90),
          _buildPodiumPillar(first, 1, JahatColors.accent, 120),
          _buildPodiumPillar(third, 3, const Color(0xFFD97706), 75),
        ],
      ),
    );
  }

  Widget _buildPodiumPillar(
    LeaderboardEntry user,
    int rank,
    Color crownColor,
    double height,
  ) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(Icons.emoji_events_rounded, color: crownColor, size: 28),
        const SizedBox(height: 6),
        CircleAvatar(
          radius: 22,
          backgroundColor: crownColor.withValues(alpha: 0.2),
          child: JahatNumeral.persian(
            rank,
            style: TextStyle(fontWeight: FontWeight.bold, color: crownColor),
          ),
        ),
        const SizedBox(height: 4),
        Text(
          user.name.split(' ').first,
          style: const TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 12,
            fontWeight: FontWeight.bold,
          ),
        ),
        JahatNumeral.persian(
          user.xp,
          suffix: ' XP',
          style: const TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 11,
            color: JahatColors.mutedForeground,
          ),
        ),
        const SizedBox(height: 6),
        Container(
          width: 70,
          height: height,
          decoration: BoxDecoration(
            color: crownColor.withValues(alpha: 0.15),
            borderRadius: const BorderRadius.vertical(top: Radius.circular(10)),
            border: Border.all(color: crownColor, width: 1.5),
          ),
          child: Center(
            child: JahatNumeral.persian(
              rank,
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 22,
                fontWeight: FontWeight.bold,
                color: crownColor,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildRankingRow(LeaderboardEntry user, bool isDark) {
    final borderColor = user.isMe
        ? JahatColors.primary.withValues(alpha: 0.35)
        : (isDark ? JahatColors.borderDark : JahatColors.border);

    return ClipRRect(
      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      child: Container(
        decoration: BoxDecoration(
          color: user.isMe
              ? JahatColors.primary.withValues(alpha: 0.08)
              : (isDark ? JahatColors.cardDark : JahatColors.card),
          borderRadius: BorderRadius.circular(JahatColors.radiusMd),
          border: Border.all(color: borderColor, width: 1.0),
        ),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (user.isMe)
                Container(width: 4, color: JahatColors.primary),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 28,
                        alignment: Alignment.center,
                        child: JahatNumeral.persian(
                          user.rank,
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 15,
                            fontWeight: FontWeight.bold,
                            color: user.isMe ? JahatColors.primary : null,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      CircleAvatar(
                        radius: 18,
                        backgroundColor: JahatColors.primary.withValues(
                          alpha: 0.1,
                        ),
                        child: const Icon(
                          Icons.person_rounded,
                          size: 20,
                          color: JahatColors.primary,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              user.name,
                              style: TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 13.5,
                                fontWeight: user.isMe
                                    ? FontWeight.bold
                                    : FontWeight.w500,
                              ),
                            ),
                            Row(
                              children: [
                                const Icon(
                                  Icons.local_fire_department_rounded,
                                  color: JahatColors.streakFlame,
                                  size: 14,
                                ),
                                const SizedBox(width: 2),
                                JahatNumeral.persian(
                                  user.streak,
                                  suffix: ' روز استمرار',
                                  style: const TextStyle(
                                    fontFamily: 'IRANSans',
                                    fontSize: 11,
                                    color: JahatColors.mutedForeground,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: JahatColors.accent.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(
                            JahatColors.radiusPill,
                          ),
                        ),
                        child: JahatNumeral.persian(
                          user.xp,
                          suffix: ' XP',
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                            color: JahatColors.accent,
                          ),
                        ),
                      ),
                    ],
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
