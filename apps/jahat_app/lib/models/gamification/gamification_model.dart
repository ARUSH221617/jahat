import 'package:flutter/foundation.dart';

/// Gamification summary for student profile and header bar.
@immutable
class GamificationSummary {
  final int totalXp;
  final int currentLevel;
  final int levelMinXp;
  final int levelMaxXp;
  final int streakDays;
  final bool isStreakActiveToday;
  final int gems;
  final int coins;
  final int totalCompletedLessons;
  final int totalDefeatedBosses;
  final List<String> unlockedAchievements;
  final List<AchievementItem> achievementCatalog;
  final DateTime? lastActiveDate;
  final int? rank;
  final bool isLoaded;

  int get level => currentLevel;
  List<String> get achievements => unlockedAchievements;
  DateTime? get lastStudyDate => lastActiveDate;

  const GamificationSummary({
    this.totalXp = 0,
    int currentLevel = 1,
    int? level,
    int? levelMinXp,
    int? levelMaxXp,
    this.streakDays = 0,
    this.isStreakActiveToday = false,
    this.gems = 0,
    this.coins = 0,
    this.totalCompletedLessons = 0,
    this.totalDefeatedBosses = 0,
    List<String> unlockedAchievements = const [],
    this.achievementCatalog = const [],
    List<String>? achievements,
    DateTime? lastActiveDate,
    DateTime? lastStudyDate,
    this.rank,
    this.isLoaded = false,
  }) : currentLevel = level ?? currentLevel,
       levelMinXp =
           levelMinXp ??
           ((level ?? currentLevel) > 1
               ? ((level ?? currentLevel) - 1) * 200
               : 0),
       levelMaxXp = levelMaxXp ?? ((level ?? currentLevel) * 200),
       unlockedAchievements = achievements ?? unlockedAchievements,
       lastActiveDate = lastStudyDate ?? lastActiveDate;

  double get levelProgressPercent {
    if (levelMaxXp <= levelMinXp) return 1.0;
    final progress = (totalXp - levelMinXp) / (levelMaxXp - levelMinXp);
    return progress.clamp(0.0, 1.0);
  }

  /// Returns a new summary with added XP and recalculated level boundaries.
  GamificationSummary addXp(int xp) {
    final nextXp = totalXp + xp;
    final nextLevel = calculateLevel(nextXp);
    return copyWith(
      totalXp: nextXp,
      currentLevel: nextLevel,
      levelMinXp: minXpForLevel(nextLevel),
      levelMaxXp: maxXpForLevel(nextLevel),
    );
  }

  /// Records activity today and returns updated streak and timestamp.
  GamificationSummary recordDailyActivity([DateTime? date]) {
    final today = date ?? DateTime.now();
    final newStreak = calculateStreak(streakDays, lastActiveDate, today);
    return copyWith(
      streakDays: newStreak,
      isStreakActiveToday: true,
      lastActiveDate: today,
    );
  }

  /// Calculates level index from total XP.
  static int calculateLevel(int xp, {int xpPerLevel = 200}) {
    if (xp < 0) return 1;
    return (xp ~/ xpPerLevel) + 1;
  }

  /// Calculates minimum XP boundary for a given level.
  static int minXpForLevel(int level, {int xpPerLevel = 200}) {
    if (level <= 1) return 0;
    return (level - 1) * xpPerLevel;
  }

  /// Calculates maximum XP boundary for a given level.
  static int maxXpForLevel(int level, {int xpPerLevel = 200}) {
    if (level < 1) return xpPerLevel;
    return level * xpPerLevel;
  }

  /// Calculates updated daily streak based on calendar day difference.
  static int calculateStreak(
    int currentStreak,
    DateTime? lastActiveDate,
    DateTime currentDate,
  ) {
    if (lastActiveDate == null) {
      return 1;
    }

    final lastDateOnly = DateTime(
      lastActiveDate.year,
      lastActiveDate.month,
      lastActiveDate.day,
    );
    final currentDateOnly = DateTime(
      currentDate.year,
      currentDate.month,
      currentDate.day,
    );

    final diffDays = currentDateOnly.difference(lastDateOnly).inDays;

    if (diffDays == 0) {
      return currentStreak > 0 ? currentStreak : 1;
    } else if (diffDays == 1) {
      return currentStreak + 1;
    } else {
      return 1;
    }
  }

  factory GamificationSummary.fromJson(Map<String, dynamic> json) {
    final lvl = json['level'] ?? json['currentLevel'] ?? 1;
    final lvlInt = (lvl is num) ? lvl.toInt() : 1;
    final minXp = (json['levelMinXp'] is num)
        ? (json['levelMinXp'] as num).toInt()
        : minXpForLevel(lvlInt);
    final maxXp = (json['levelMaxXp'] is num)
        ? (json['levelMaxXp'] as num).toInt()
        : maxXpForLevel(lvlInt);

    return GamificationSummary(
      totalXp: (json['totalXp'] is num) ? (json['totalXp'] as num).toInt() : 0,
      currentLevel: lvlInt,
      levelMinXp: minXp,
      levelMaxXp: maxXp,
      streakDays: (json['streakDays'] is num)
          ? (json['streakDays'] as num).toInt()
          : 0,
      isStreakActiveToday: json['isStreakActiveToday'] is bool
          ? json['isStreakActiveToday'] as bool
          : false,
      gems: (json['gems'] is num) ? (json['gems'] as num).toInt() : 0,
      coins: (json['coins'] is num) ? (json['coins'] as num).toInt() : 0,
      totalCompletedLessons: (json['totalCompletedLessons'] is num)
          ? (json['totalCompletedLessons'] as num).toInt()
          : 0,
      totalDefeatedBosses: (json['totalDefeatedBosses'] is num)
          ? (json['totalDefeatedBosses'] as num).toInt()
          : 0,
      unlockedAchievements: (json['achievements'] is List)
          ? (json['achievements'] as List).map((e) => e.toString()).toList()
          : (json['unlockedAchievements'] is List)
          ? (json['unlockedAchievements'] as List)
                .map((e) => e.toString())
                .toList()
          : const [],
      achievementCatalog: (json['achievementCatalog'] is List)
          ? (json['achievementCatalog'] as List)
                .map(
                  (e) => AchievementItem.fromJson(
                    e is Map<String, dynamic>
                        ? e
                        : Map<String, dynamic>.from(e as Map),
                  ),
                )
                .toList()
          : const [],
      lastActiveDate: json['lastActiveDate'] != null
          ? DateTime.tryParse(json['lastActiveDate'].toString())
          : json['lastStudyDate'] != null
          ? DateTime.tryParse(json['lastStudyDate'].toString())
          : null,
      rank: (json['rank'] is num) ? (json['rank'] as num).toInt() : null,
      isLoaded: true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'totalXp': totalXp,
      'currentLevel': currentLevel,
      'level': currentLevel,
      'levelMinXp': levelMinXp,
      'levelMaxXp': levelMaxXp,
      'streakDays': streakDays,
      'isStreakActiveToday': isStreakActiveToday,
      'gems': gems,
      'coins': coins,
      'totalCompletedLessons': totalCompletedLessons,
      'totalDefeatedBosses': totalDefeatedBosses,
      'unlockedAchievements': unlockedAchievements,
      'achievements': unlockedAchievements,
      'achievementCatalog': achievementCatalog.map((e) => e.toJson()).toList(),
      if (rank != null) 'rank': rank,
      if (lastActiveDate != null)
        'lastActiveDate': lastActiveDate!.toIso8601String(),
    };
  }

  GamificationSummary copyWith({
    int? totalXp,
    int? currentLevel,
    int? level,
    int? levelMinXp,
    int? levelMaxXp,
    int? streakDays,
    bool? isStreakActiveToday,
    int? gems,
    int? coins,
    int? totalCompletedLessons,
    int? totalDefeatedBosses,
    List<String>? unlockedAchievements,
    List<AchievementItem>? achievementCatalog,
    List<String>? achievements,
    DateTime? lastActiveDate,
    DateTime? lastStudyDate,
    int? rank,
    bool? isLoaded,
  }) {
    final effectiveLevel = level ?? currentLevel ?? this.currentLevel;
    return GamificationSummary(
      totalXp: totalXp ?? this.totalXp,
      currentLevel: effectiveLevel,
      levelMinXp: levelMinXp ?? this.levelMinXp,
      levelMaxXp: levelMaxXp ?? this.levelMaxXp,
      streakDays: streakDays ?? this.streakDays,
      isStreakActiveToday: isStreakActiveToday ?? this.isStreakActiveToday,
      gems: gems ?? this.gems,
      coins: coins ?? this.coins,
      totalCompletedLessons:
          totalCompletedLessons ?? this.totalCompletedLessons,
      totalDefeatedBosses: totalDefeatedBosses ?? this.totalDefeatedBosses,
      unlockedAchievements:
          achievements ?? unlockedAchievements ?? this.unlockedAchievements,
      achievementCatalog: achievementCatalog ?? this.achievementCatalog,
      lastActiveDate: lastStudyDate ?? lastActiveDate ?? this.lastActiveDate,
      rank: rank ?? this.rank,
      isLoaded: isLoaded ?? this.isLoaded,
    );
  }
}

/// Student ranking entry for weekly and all-time leaderboards.
@immutable
class LeaderboardEntry implements Comparable<LeaderboardEntry> {
  final int rank;
  final String name;
  final String? avatarUrl;
  final int xp;
  final int streak;
  final bool isMe;

  const LeaderboardEntry({
    required this.rank,
    required this.name,
    this.avatarUrl,
    required this.xp,
    this.streak = 0,
    this.isMe = false,
  });

  factory LeaderboardEntry.fromJson(Map<String, dynamic> json) {
    return LeaderboardEntry(
      rank: (json['rank'] is num) ? (json['rank'] as num).toInt() : 0,
      name: json['name']?.toString() ?? '',
      avatarUrl: json['avatarUrl']?.toString(),
      xp: (json['xp'] is num) ? (json['xp'] as num).toInt() : 0,
      streak: (json['streak'] is num) ? (json['streak'] as num).toInt() : 0,
      isMe: json['isMe'] == true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'rank': rank,
      'name': name,
      if (avatarUrl != null) 'avatarUrl': avatarUrl,
      'xp': xp,
      'streak': streak,
      'isMe': isMe,
    };
  }

  LeaderboardEntry copyWith({
    int? rank,
    String? name,
    String? avatarUrl,
    int? xp,
    int? streak,
    bool? isMe,
  }) {
    return LeaderboardEntry(
      rank: rank ?? this.rank,
      name: name ?? this.name,
      avatarUrl: avatarUrl ?? this.avatarUrl,
      xp: xp ?? this.xp,
      streak: streak ?? this.streak,
      isMe: isMe ?? this.isMe,
    );
  }

  @override
  int compareTo(LeaderboardEntry other) {
    final xpComp = other.xp.compareTo(xp);
    if (xpComp != 0) return xpComp;
    return other.streak.compareTo(streak);
  }

  /// Sorts a list of entries by XP descending, breaks ties with streak, and assigns 1-based ranks.
  static List<LeaderboardEntry> sortAndRank(List<LeaderboardEntry> entries) {
    final sorted = List<LeaderboardEntry>.from(entries)..sort();
    return List.generate(sorted.length, (index) {
      return sorted[index].copyWith(rank: index + 1);
    });
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is LeaderboardEntry &&
          runtimeType == other.runtimeType &&
          rank == other.rank &&
          name == other.name &&
          avatarUrl == other.avatarUrl &&
          xp == other.xp &&
          streak == other.streak &&
          isMe == other.isMe;

  @override
  int get hashCode =>
      rank.hashCode ^
      name.hashCode ^
      avatarUrl.hashCode ^
      xp.hashCode ^
      streak.hashCode ^
      isMe.hashCode;
}

/// Achievement definition returned by the Core API achievements catalog.
@immutable
class AchievementItem {
  final String id;
  final String code;
  final String title;
  final String description;
  final String icon;
  final String color;
  final int xpReward;
  final int gemsReward;
  final bool isUnlocked;
  final DateTime? unlockedAt;

  const AchievementItem({
    required this.id,
    required this.code,
    required this.title,
    required this.description,
    this.icon = 'emoji_events_rounded',
    this.color = '#3B82F6',
    this.xpReward = 50,
    this.gemsReward = 5,
    this.isUnlocked = false,
    this.unlockedAt,
  });

  factory AchievementItem.fromJson(Map<String, dynamic> json) {
    DateTime? unlockedAt;
    final rawUnlockedAt = json['unlockedAt'] ?? json['unlocked_at'];
    if (rawUnlockedAt != null) {
      unlockedAt = DateTime.tryParse(rawUnlockedAt.toString());
    }

    return AchievementItem(
      id: json['id']?.toString() ?? '',
      code: json['code']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      icon: json['icon']?.toString() ?? 'emoji_events_rounded',
      color: json['color']?.toString() ?? '#3B82F6',
      xpReward: (json['xpReward'] is num)
          ? (json['xpReward'] as num).toInt()
          : (json['xp_reward'] is num
                ? (json['xp_reward'] as num).toInt()
                : 50),
      gemsReward: (json['gemsReward'] is num)
          ? (json['gemsReward'] as num).toInt()
          : (json['gems_reward'] is num
                ? (json['gems_reward'] as num).toInt()
                : 5),
      isUnlocked: json['isUnlocked'] == true || json['is_unlocked'] == true,
      unlockedAt: unlockedAt,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'code': code,
      'title': title,
      'description': description,
      'icon': icon,
      'color': color,
      'xpReward': xpReward,
      'gemsReward': gemsReward,
      'isUnlocked': isUnlocked,
      if (unlockedAt != null) 'unlockedAt': unlockedAt!.toIso8601String(),
    };
  }

  AchievementItem copyWith({
    String? id,
    String? code,
    String? title,
    String? description,
    String? icon,
    String? color,
    int? xpReward,
    int? gemsReward,
    bool? isUnlocked,
    DateTime? unlockedAt,
  }) {
    return AchievementItem(
      id: id ?? this.id,
      code: code ?? this.code,
      title: title ?? this.title,
      description: description ?? this.description,
      icon: icon ?? this.icon,
      color: color ?? this.color,
      xpReward: xpReward ?? this.xpReward,
      gemsReward: gemsReward ?? this.gemsReward,
      isUnlocked: isUnlocked ?? this.isUnlocked,
      unlockedAt: unlockedAt ?? this.unlockedAt,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AchievementItem &&
          runtimeType == other.runtimeType &&
          code == other.code &&
          isUnlocked == other.isUnlocked;

  @override
  int get hashCode => code.hashCode ^ isUnlocked.hashCode;
}
