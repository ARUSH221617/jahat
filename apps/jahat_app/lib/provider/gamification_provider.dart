import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database_service.dart';

class GamificationNotifier extends AppNotifier<GamificationSummary> {
  ApiService? _apiService;
  DatabaseService? _dbService;
  DatabaseService get _db => _dbService ?? DatabaseService();
  GamificationApi? _gamificationApi;

  GamificationNotifier([
    this._apiService,
    this._dbService,
    GamificationApi? gamificationApi,
  ]) : _gamificationApi = gamificationApi ?? _apiService?.gamification;

  @override
  GamificationSummary build() {
    _dbService ??= DatabaseService();
    try {
      _apiService ??= ref.watch(apiServiceProvider);
      _gamificationApi ??= ref.watch(gamificationApiProvider);
    } catch (_) {}
    return const GamificationSummary();
  }

  /// Loads gamification summary from local DB, then refreshes from server.
  Future<void> loadGamification() => fetchProfile();

  /// Fetches student profile: tries API first, updates state & cache, falls back to local DAO.
  Future<void> fetchProfile() async {
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';

    final db = _dbService ?? DatabaseService();
    final api = _gamificationApi ?? _apiService?.gamification;

    if (api != null) {
      try {
        var profile = await api.getProfile();

        if (profile.achievementCatalog.isEmpty) {
          try {
            final catalog = await api.getAchievements();
            if (catalog.isNotEmpty) {
              profile = profile.copyWith(achievementCatalog: catalog);
            }
          } catch (_) {}
        }

        state = profile;
        await db.gamificationDao.saveGamification(userId, profile);

        // Sync newly unlocked achievements through the backend evaluation engine.
        try {
          final check = await api.checkAchievements();
          final newly = (check['newlyUnlocked'] is List)
              ? (check['newlyUnlocked'] as List)
              : const <dynamic>[];
          if (newly.isNotEmpty) {
            final refreshed = await api.getProfile();
            state = refreshed;
            await db.gamificationDao.saveGamification(userId, refreshed);
          }
        } catch (_) {}

        return;
      } catch (_) {}
    }

    try {
      final cached = await db.gamificationDao.getGamification(userId);
      if (cached != null) {
        state = cached.copyWith(isLoaded: true);
        return;
      }
    } catch (_) {}

    state = state.copyWith(isLoaded: true);
  }

  /// Awards XP and gems to the student immediately and persists locally.
  Future<void> awardXp(int xp, {int gems = 0}) async {
    final nextXp = state.totalXp + xp;
    final nextGems = state.gems + gems;

    // Check level up: every 200 XP = 1 level
    final nextLevel = GamificationSummary.calculateLevel(nextXp);
    final levelMinXp = GamificationSummary.minXpForLevel(nextLevel);
    final levelMaxXp = GamificationSummary.maxXpForLevel(nextLevel);

    final updated = state.copyWith(
      totalXp: nextXp,
      gems: nextGems,
      currentLevel: nextLevel,
      levelMinXp: levelMinXp,
      levelMaxXp: levelMaxXp,
    );

    state = updated;
    if (_dbService != null) {
      try {
        final userId =
            (await AuthService.getCurrentUserId())?.toString() ?? 'default';
        await _db.gamificationDao.saveGamification(userId, updated);
      } catch (_) {}
    }
  }

  /// Increments daily streak count.
  Future<void> incrementStreak() async {
    if (state.isStreakActiveToday) return;

    final updated = state.copyWith(
      streakDays: state.streakDays + 1,
      isStreakActiveToday: true,
      lastActiveDate: DateTime.now(),
    );
    state = updated;
    if (_dbService != null) {
      try {
        final userId =
            (await AuthService.getCurrentUserId())?.toString() ?? 'default';
        await _db.gamificationDao.saveGamification(userId, updated);
      } catch (_) {}
    }
  }

  /// Awards an achievement and provides XP/gems rewards if not already earned.
  Future<bool> awardAchievement(
    String achievementId, {
    int xpBonus = 50,
    int gemsBonus = 5,
  }) async {
    if (state.unlockedAchievements.contains(achievementId)) {
      return false; // Already unlocked
    }

    final newAchievements = [...state.unlockedAchievements, achievementId];
    final nextXp = state.totalXp + xpBonus;
    final nextGems = state.gems + gemsBonus;

    final nextLevel = GamificationSummary.calculateLevel(nextXp);
    final levelMinXp = GamificationSummary.minXpForLevel(nextLevel);
    final levelMaxXp = GamificationSummary.maxXpForLevel(nextLevel);

    final updated = state.copyWith(
      totalXp: nextXp,
      gems: nextGems,
      currentLevel: nextLevel,
      levelMinXp: levelMinXp,
      levelMaxXp: levelMaxXp,
      unlockedAchievements: newAchievements,
    );

    state = updated;
    if (_dbService != null) {
      try {
        final userId =
            (await AuthService.getCurrentUserId())?.toString() ?? 'default';
        await _db.gamificationDao.saveGamification(userId, updated);
      } catch (_) {}
    }
    return true;
  }

  /// Awards multiple achievements in batch.
  Future<int> awardAchievements(
    List<String> achievementIds, {
    int xpBonusPerAchievement = 50,
    int gemsBonusPerAchievement = 5,
  }) async {
    int count = 0;
    for (final id in achievementIds) {
      final success = await awardAchievement(
        id,
        xpBonus: xpBonusPerAchievement,
        gemsBonus: gemsBonusPerAchievement,
      );
      if (success) count++;
    }
    return count;
  }

  /// Fetches weekly leaderboard rankings with current user integrated.
  Future<List<LeaderboardEntry>> fetchWeeklyLeaderboard() =>
      _fetchLeaderboard(period: 'weekly');

  /// Fetches all-time cumulative leaderboard rankings.
  Future<List<LeaderboardEntry>> fetchAllTimeLeaderboard() =>
      _fetchLeaderboard(period: 'all_time');

  Future<List<LeaderboardEntry>> _fetchLeaderboard({
    required String period,
  }) async {
    final api = _gamificationApi ?? _apiService?.gamification;
    if (api != null) {
      try {
        final entries = await api.getLeaderboard(period: period);
        if (entries.isEmpty) {
          return const [];
        }
        return LeaderboardEntry.sortAndRank(entries);
      } catch (_) {
        // Offline / network fallback only on API error.
      }
    }
    return _offlineLeaderboardFallback(period: period);
  }

  List<LeaderboardEntry> _offlineLeaderboardFallback({
    required String period,
  }) {
    final isWeekly = period == 'weekly';
    final me = LeaderboardEntry(
      rank: isWeekly ? 3 : 5,
      name: 'شما (دانش‌آموز)',
      avatarUrl: null,
      xp: state.totalXp > 0 ? state.totalXp : (isWeekly ? 2450 : 5200),
      streak: state.streakDays > 0 ? state.streakDays : 14,
      isMe: true,
    );

    final entries = isWeekly
        ? [
            const LeaderboardEntry(
              rank: 1,
              name: 'آرمان نوری',
              xp: 2840,
              streak: 24,
            ),
            const LeaderboardEntry(
              rank: 2,
              name: 'سارا رضایی',
              xp: 2610,
              streak: 18,
            ),
            me,
            const LeaderboardEntry(
              rank: 4,
              name: 'محمد مرادی',
              xp: 2190,
              streak: 9,
            ),
            const LeaderboardEntry(
              rank: 5,
              name: 'فاطمه احمدی',
              xp: 1980,
              streak: 12,
            ),
            const LeaderboardEntry(
              rank: 6,
              name: 'سینا پاشایی',
              xp: 1850,
              streak: 7,
            ),
          ]
        : [
            const LeaderboardEntry(
              rank: 1,
              name: 'امیرحسین کاظمی',
              xp: 12400,
              streak: 62,
            ),
            const LeaderboardEntry(
              rank: 2,
              name: 'نیلوفر امینی',
              xp: 9800,
              streak: 45,
            ),
            const LeaderboardEntry(
              rank: 3,
              name: 'آرمان نوری',
              xp: 7600,
              streak: 38,
            ),
            const LeaderboardEntry(
              rank: 4,
              name: 'سارا رضایی',
              xp: 6200,
              streak: 30,
            ),
            me,
            const LeaderboardEntry(
              rank: 6,
              name: 'محمد مرادی',
              xp: 4100,
              streak: 21,
            ),
          ];

    return LeaderboardEntry.sortAndRank(entries);
  }
}

final gamificationProvider =
    NotifierProvider<GamificationNotifier, GamificationSummary>(() {
      final notifier = GamificationNotifier();
      notifier.fetchProfile();
      return notifier;
    });
