import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/widgets/template.dart';

class LeaderboardUser {
  final int rank;
  final String name;
  final String avatarUrl;
  final int xp;
  final int streak;
  final bool isMe;

  const LeaderboardUser({
    required this.rank,
    required this.name,
    required this.avatarUrl,
    required this.xp,
    required this.streak,
    this.isMe = false,
  });
}

/// Student Leaderboard Page with podium and rankings.
class LeaderboardPage extends StatefulWidget {
  const LeaderboardPage({super.key});

  @override
  State<LeaderboardPage> createState() => _LeaderboardPageState();
}

class _LeaderboardPageState extends State<LeaderboardPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  final List<LeaderboardUser> _mockUsers = const [
    LeaderboardUser(
      rank: 1,
      name: 'آرمان نوری',
      avatarUrl: '',
      xp: 2840,
      streak: 24,
    ),
    LeaderboardUser(
      rank: 2,
      name: 'سارا رضایی',
      avatarUrl: '',
      xp: 2610,
      streak: 18,
    ),
    LeaderboardUser(
      rank: 3,
      name: 'شما (علی محمدی)',
      avatarUrl: '',
      xp: 2450,
      streak: 14,
      isMe: true,
    ),
    LeaderboardUser(
      rank: 4,
      name: 'محمد مرادی',
      avatarUrl: '',
      xp: 2190,
      streak: 9,
    ),
    LeaderboardUser(
      rank: 5,
      name: 'فاطمه احمدی',
      avatarUrl: '',
      xp: 1980,
      streak: 12,
    ),
    LeaderboardUser(
      rank: 6,
      name: 'سینا پاشایی',
      avatarUrl: '',
      xp: 1850,
      streak: 7,
    ),
  ];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Template(
      pageTitle: 'جدول برترین‌ها',
      showBackButton: false,
      child: Scaffold(
        backgroundColor:
            isDark ? JahatColors.backgroundDark : JahatColors.background,
        appBar: PreferredSize(
          preferredSize: const Size.fromHeight(48),
          child: Container(
            color: isDark ? JahatColors.cardDark : JahatColors.card,
            child: TabBar(
              controller: _tabController,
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
        ),
        body: ListView(
          physics: const BouncingScrollPhysics(),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
          children: [
            // Top 3 Podium
            _buildPodium(isDark),
            const SizedBox(height: 24),

            // Ranking List
            for (final user in _mockUsers) ...[
              _buildRankingRow(user, isDark),
              const SizedBox(height: 8),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildPodium(bool isDark) {
    final first = _mockUsers[0];
    final second = _mockUsers[1];
    final third = _mockUsers[2];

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
      LeaderboardUser user, int rank, Color crownColor, double height) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(Icons.emoji_events_rounded, color: crownColor, size: 28),
        const SizedBox(height: 6),
        CircleAvatar(
          radius: 22,
          backgroundColor: crownColor.withValues(alpha: 0.2),
          child: Text(
            '$rank',
            style: TextStyle(
              fontWeight: FontWeight.bold,
              color: crownColor,
            ),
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
        Text(
          '${user.xp} XP',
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
            child: Text(
              '$rank',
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

  Widget _buildRankingRow(LeaderboardUser user, bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: user.isMe
            ? JahatColors.primary.withValues(alpha: 0.12)
            : (isDark ? JahatColors.cardDark : JahatColors.card),
        borderRadius: BorderRadius.circular(JahatColors.radiusMd),
        border: Border.all(
          color: user.isMe
              ? JahatColors.primary
              : (isDark ? JahatColors.borderDark : JahatColors.border),
          width: user.isMe ? 1.5 : 1.0,
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 28,
            alignment: Alignment.center,
            child: Text(
              '${user.rank}',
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
            backgroundColor: JahatColors.primary.withValues(alpha: 0.1),
            child: const Icon(Icons.person_rounded,
                size: 20, color: JahatColors.primary),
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
                    fontWeight: user.isMe ? FontWeight.bold : FontWeight.w500,
                  ),
                ),
                Row(
                  children: [
                    const Icon(Icons.local_fire_department_rounded,
                        color: JahatColors.streakFlame, size: 14),
                    const SizedBox(width: 2),
                    Text(
                      '${user.streak} روز استمرار',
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
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: JahatColors.accent.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(JahatColors.radiusPill),
            ),
            child: Text(
              '${user.xp} XP',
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
    );
  }
}
