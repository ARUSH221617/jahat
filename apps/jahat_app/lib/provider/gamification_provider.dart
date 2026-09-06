import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database_service.dart';

class GamificationNotifier extends StateNotifier<GamificationSummary> {
  final ApiService _apiService;
  final DatabaseService _dbService;

  GamificationNotifier(this._apiService, [DatabaseService? dbService])
      : _dbService = dbService ?? DatabaseService(),
        super(const GamificationSummary());

  /// Loads gamification summary from local DB, then refreshes from server.
  Future<void> loadGamification() async {
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';

    try {
      final cached = await _dbService.gamificationDao.getGamification(userId);
      if (cached != null) {
        state = cached;
      }
    } catch (_) {}

    try {
      final fresh = await _apiService.analytics.getDashboardAnalytics();
      state = fresh;
      await _dbService.gamificationDao.saveGamification(userId, fresh);
    } catch (_) {}
  }

  /// Awards XP and gems to the student immediately and persists locally.
  Future<void> awardXp(int xp, {int gems = 0}) async {
    final nextXp = state.totalXp + xp;
    final nextGems = state.gems + gems;

    // Check level up: every 200 XP = 1 level
    final nextLevel = (nextXp ~/ 200) + 1;
    final levelMinXp = (nextLevel - 1) * 200;
    final levelMaxXp = nextLevel * 200;

    final updated = state.copyWith(
      totalXp: nextXp,
      gems: nextGems,
      currentLevel: nextLevel,
      levelMinXp: levelMinXp,
      levelMaxXp: levelMaxXp,
    );

    state = updated;
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';
    await _dbService.gamificationDao.saveGamification(userId, updated);
  }

  /// Increments daily streak count.
  Future<void> incrementStreak() async {
    if (state.isStreakActiveToday) return;

    final updated = state.copyWith(
      streakDays: state.streakDays + 1,
      isStreakActiveToday: true,
    );
    state = updated;
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';
    await _dbService.gamificationDao.saveGamification(userId, updated);
  }
}

final gamificationProvider =
    StateNotifierProvider<GamificationNotifier, GamificationSummary>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  final notifier = GamificationNotifier(apiService);
  notifier.loadGamification();
  return notifier;
});
