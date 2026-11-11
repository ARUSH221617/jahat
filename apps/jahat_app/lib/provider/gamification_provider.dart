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
  List<SkillTreeTopic> _skillTreeTopics = const [];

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

  List<SkillTreeTopic> get skillTreeTopics => _skillTreeTopics;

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
        final profile = await api.getProfile();
        state = profile;
        await db.gamificationDao.saveGamification(userId, profile);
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

  /// Fetches skill tree for a course: tries API first, caches to local DAO, falls back to local cache.
  Future<List<SkillTreeTopic>> fetchSkillTree(String courseId) async {
    final api = _gamificationApi ?? _apiService?.gamification;
    final db = _dbService ?? DatabaseService();

    if (api != null) {
      try {
        final fresh = await api.getSkillTree(courseId);
        if (fresh.isNotEmpty) {
          _skillTreeTopics = fresh;
          await db.gamificationDao.saveSkillTree(courseId, fresh);
          return fresh;
        }
      } catch (_) {}
    }

    try {
      final cached = await db.gamificationDao.getSkillTree(courseId);
      if (cached != null && cached.isNotEmpty) {
        _skillTreeTopics = cached;
        return cached;
      }
    } catch (_) {}

    return _skillTreeTopics;
  }

  /// Unlocks a skill node via GamificationApi.
  Future<void> unlockNode({
    required String courseId,
    required String nodeId,
  }) async {
    final api = _gamificationApi ?? _apiService?.gamification;
    if (api != null) {
      try {
        await api.unlockSkillNode(courseId: courseId, nodeId: nodeId);
      } catch (_) {}
    }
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
  Future<List<LeaderboardEntry>> fetchWeeklyLeaderboard() async {
    final me = LeaderboardEntry(
      rank: 3,
      name: 'شما (دانش‌آموز)',
      avatarUrl: null,
      xp: state.totalXp > 0 ? state.totalXp : 2450,
      streak: state.streakDays > 0 ? state.streakDays : 14,
      isMe: true,
    );

    final entries = [
      const LeaderboardEntry(rank: 1, name: 'آرمان نوری', xp: 2840, streak: 24),
      const LeaderboardEntry(rank: 2, name: 'سارا رضایی', xp: 2610, streak: 18),
      me,
      const LeaderboardEntry(rank: 4, name: 'محمد مرادی', xp: 2190, streak: 9),
      const LeaderboardEntry(
        rank: 5,
        name: 'فاطمه احمدی',
        xp: 1980,
        streak: 12,
      ),
      const LeaderboardEntry(rank: 6, name: 'سینا پاشایی', xp: 1850, streak: 7),
    ];

    return LeaderboardEntry.sortAndRank(entries);
  }

  /// Fetches all-time cumulative leaderboard rankings.
  Future<List<LeaderboardEntry>> fetchAllTimeLeaderboard() async {
    final me = LeaderboardEntry(
      rank: 5,
      name: 'شما (دانش‌آموز)',
      avatarUrl: null,
      xp: state.totalXp > 0 ? state.totalXp : 5200,
      streak: state.streakDays > 0 ? state.streakDays : 14,
      isMe: true,
    );

    final entries = [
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
      const LeaderboardEntry(rank: 3, name: 'آرمان نوری', xp: 7600, streak: 38),
      const LeaderboardEntry(rank: 4, name: 'سارا رضایی', xp: 6200, streak: 30),
      me,
      const LeaderboardEntry(rank: 6, name: 'محمد مرادی', xp: 4100, streak: 21),
    ];

    return LeaderboardEntry.sortAndRank(entries);
  }

  /// Synchronizes skill tree progress and resolves unlock states based on dependencies.
  Future<List<SkillTreeTopic>> syncSkillTreeProgress(
    List<SkillTreeTopic> topics, {
    Iterable<String>? completedTopicIds,
  }) async {
    final completedIds = completedTopicIds != null
        ? completedTopicIds.toSet()
        : topics.where((t) => t.isCompleted).map((t) => t.id).toSet();

    final updated = topics.map((topic) {
      if (topic.isCompleted) {
        return topic.copyWith(isUnlocked: true);
      }
      final canUnlock = topic.canUnlock(completedIds);
      return topic.copyWith(isUnlocked: canUnlock);
    }).toList();

    _skillTreeTopics = updated;
    return updated;
  }
}

/// Manages skill tree curriculum topics and node progression.
class SkillTreeNotifier extends AppNotifier<List<SkillTreeTopic>> {
  GamificationNotifier? _gamificationNotifier;
  GamificationApi? _gamificationApi;
  DatabaseService? _dbService;
  final String courseId;
  final List<SkillTreeTopic>? _initialTopics;
  bool _isLoading = false;

  SkillTreeNotifier([
    this._gamificationNotifier,
    this._gamificationApi,
    this._dbService,
    this.courseId = '',
    List<SkillTreeTopic>? initialTopics,
  ]) : _initialTopics = initialTopics;

  bool get isLoading => _isLoading;

  @override
  List<SkillTreeTopic> build() {
    _dbService ??= DatabaseService();
    try {
      _gamificationNotifier ??= ref.watch(gamificationProvider.notifier);
      _gamificationApi ??= ref.watch(gamificationApiProvider);
    } catch (_) {}
    if (courseId.isNotEmpty) {
      _isLoading = true;
      fetchSkillTree(courseId);
      return _initialTopics ?? const [];
    }
    return _initialTopics ?? defaultSkillTreeTopics;
  }

  Future<void> fetchSkillTree([String? cId]) async {
    final targetCourseId = (cId != null && cId.isNotEmpty) ? cId : courseId;
    if (targetCourseId.isEmpty) return;

    _isLoading = true;
    final api = _gamificationApi;
    final db = _dbService ?? DatabaseService();

    // 1. Try local cache first for fast offline loading
    try {
      final cached = await db.gamificationDao.getSkillTree(targetCourseId);
      if (cached != null && cached.isNotEmpty) {
        setTopics(cached);
        _isLoading = false;
      }
    } catch (_) {}

    // 2. Fetch from remote API
    if (api != null) {
      try {
        final nodes = await api.getSkillTree(targetCourseId);
        _isLoading = false;
        if (nodes.isNotEmpty) {
          setTopics(nodes);
          await db.gamificationDao.saveSkillTree(targetCourseId, nodes);
        } else if (state.isEmpty) {
          state = const [];
        }
        return;
      } catch (_) {
        _isLoading = false;
      }
    } else {
      _isLoading = false;
    }
  }

  Future<void> unlockNode(String nodeId) async {
    unlockTopic(nodeId);
    final api = _gamificationApi;
    if (api != null) {
      try {
        await api.unlockSkillNode(courseId: courseId, nodeId: nodeId);
      } catch (_) {}
    }
  }

  static const List<SkillTreeTopic> defaultSkillTreeTopics = [
    SkillTreeTopic(
      id: 's1',
      title: 'مجموعه‌ها و الگوها',
      category: 'ریاضی پایه',
      description:
          'آشنایی با مجموعه‌های عددی، زیرمجموعه‌ها، دنباله‌های حسابی و هندسی',
      isUnlocked: true,
      isCompleted: true,
      dependencies: [],
      x: 180,
      y: 80,
      totalLessons: 4,
      completedLessons: 4,
      xpReward: 100,
    ),
    SkillTreeTopic(
      id: 's2',
      title: 'اتحادهای جبری',
      category: 'جبر',
      description:
          'اتحاد مربع دوجمله‌ای، مزدوج، مکعب و کاربرد در ساده‌سازی عبارات',
      isUnlocked: true,
      isCompleted: true,
      dependencies: ['s1'],
      x: 100,
      y: 220,
      totalLessons: 5,
      completedLessons: 5,
      xpReward: 120,
    ),
    SkillTreeTopic(
      id: 's3',
      title: 'توان و ریشه‌گیری',
      category: 'محاسبات',
      description: 'قوانین توان‌های گویا، ریشه‌گیری، گویا کردن مخرج کسرها',
      isUnlocked: true,
      isCompleted: true,
      dependencies: ['s1'],
      x: 260,
      y: 220,
      totalLessons: 3,
      completedLessons: 3,
      xpReward: 90,
    ),
    SkillTreeTopic(
      id: 's4',
      title: 'معادلات درجه دوم',
      category: 'جبر پیشرفته',
      description: 'روش دلتا، ریشه‌یابی سریع، رابطه بین ضرایب و ریشه‌ها',
      isUnlocked: true,
      isCompleted: false,
      dependencies: ['s2'],
      x: 100,
      y: 380,
      totalLessons: 6,
      completedLessons: 2,
      xpReward: 150,
    ),
    SkillTreeTopic(
      id: 's5',
      title: 'مثلثات و دایره مثلثاتی',
      category: 'مثلثات',
      description: 'نسبت‌های مثلثاتی، دایره مثلثاتی، روابط پایه و نمودارها',
      isUnlocked: false,
      isCompleted: false,
      dependencies: ['s3'],
      x: 260,
      y: 380,
      totalLessons: 5,
      completedLessons: 0,
      xpReward: 140,
    ),
    SkillTreeTopic(
      id: 's6',
      title: 'توابع نمایی و لگاریتمی',
      category: 'توابع',
      description:
          'نمودار توابع نمایی، ویژگی‌های لگاریتم و حل معادلات لگاریتمی',
      isUnlocked: false,
      isCompleted: false,
      dependencies: ['s4', 's5'],
      x: 180,
      y: 520,
      totalLessons: 7,
      completedLessons: 0,
      xpReward: 200,
    ),
  ];

  /// Marks a topic as completed and unlocks reachable dependent nodes.
  void completeTopic(String topicId) {
    final completedIds = state
        .where((t) => t.isCompleted || t.id == topicId)
        .map((t) => t.id)
        .toSet();

    state = state.map((topic) {
      if (topic.id == topicId) {
        return topic.copyWith(
          isCompleted: true,
          isUnlocked: true,
          completedLessons: topic.totalLessons,
        );
      }
      if (topic.isCompleted) {
        return topic.copyWith(isUnlocked: true);
      }
      return topic.copyWith(isUnlocked: topic.canUnlock(completedIds));
    }).toList();

    _gamificationNotifier?.awardXp(100, gems: 5);
  }

  /// Manually unlocks a topic node.
  void unlockTopic(String topicId) {
    state = state.map((topic) {
      if (topic.id == topicId) {
        return topic.copyWith(isUnlocked: true);
      }
      return topic;
    }).toList();
  }

  /// Sets topics and recalculates unlock states.
  void setTopics(List<SkillTreeTopic> topics) {
    final completedIds = topics
        .where((t) => t.isCompleted)
        .map((t) => t.id)
        .toSet();
    state = topics.map((topic) {
      if (topic.isCompleted) {
        return topic.copyWith(isUnlocked: true);
      }
      return topic.copyWith(isUnlocked: topic.canUnlock(completedIds));
    }).toList();
  }
}

final skillTreeProvider =
    NotifierProvider.family<SkillTreeNotifier, List<SkillTreeTopic>, String>(
      (courseId) => SkillTreeNotifier(null, null, null, courseId),
    );

final gamificationProvider =
    NotifierProvider<GamificationNotifier, GamificationSummary>(() {
      final notifier = GamificationNotifier();
      notifier.fetchProfile();
      return notifier;
    });
