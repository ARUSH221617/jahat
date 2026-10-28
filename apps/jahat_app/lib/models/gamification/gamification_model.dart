import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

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

/// Skill tree topic node representation for educational curriculum graphs.
@immutable
class SkillTreeTopic {
  final String id;
  final String title;
  final String category;
  final String? description;
  final bool isUnlocked;
  final bool isCompleted;
  final List<String> dependencies;
  final double x;
  final double y;
  final int xpReward;
  final int completedLessons;
  final int totalLessons;
  final String? icon;

  const SkillTreeTopic({
    required this.id,
    required this.title,
    required this.category,
    this.description,
    this.isUnlocked = false,
    this.isCompleted = false,
    this.dependencies = const [],
    this.x = 0.0,
    this.y = 0.0,
    this.xpReward = 100,
    this.completedLessons = 0,
    this.totalLessons = 1,
    this.icon,
  });

  /// 2D position for CustomPainter canvas rendering.
  Offset get position => Offset(x, y);

  /// Topic lesson progress ratio (0.0 to 1.0).
  double get progressPercent {
    if (isCompleted) return 1.0;
    if (totalLessons <= 0) return 0.0;
    return (completedLessons / totalLessons).clamp(0.0, 1.0);
  }

  /// Checks whether all dependencies are satisfied by completed topic IDs.
  bool canUnlock(Iterable<String> completedTopicIds) {
    if (dependencies.isEmpty) return true;
    final set = completedTopicIds.toSet();
    return dependencies.every((dep) => set.contains(dep));
  }

  factory SkillTreeTopic.fromJson(Map<String, dynamic> json) {
    final rawDeps = json['dependencies'] ?? json['prerequisiteTopicIds'];
    final deps = (rawDeps is List)
        ? rawDeps.map((e) => e.toString()).toList()
        : const <String>[];

    return SkillTreeTopic(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      category: json['category']?.toString() ?? '',
      description: json['description']?.toString(),
      isUnlocked: json['isUnlocked'] == true,
      isCompleted: json['isCompleted'] == true,
      dependencies: deps,
      x: (json['x'] is num) ? (json['x'] as num).toDouble() : 0.0,
      y: (json['y'] is num) ? (json['y'] as num).toDouble() : 0.0,
      xpReward: (json['xpReward'] is num)
          ? (json['xpReward'] as num).toInt()
          : 100,
      completedLessons: (json['completedLessons'] is num)
          ? (json['completedLessons'] as num).toInt()
          : 0,
      totalLessons: (json['totalLessons'] is num)
          ? (json['totalLessons'] as num).toInt()
          : 1,
      icon: json['icon']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'category': category,
      if (description != null) 'description': description,
      'isUnlocked': isUnlocked,
      'isCompleted': isCompleted,
      'dependencies': dependencies,
      'x': x,
      'y': y,
      'xpReward': xpReward,
      'completedLessons': completedLessons,
      'totalLessons': totalLessons,
      if (icon != null) 'icon': icon,
    };
  }

  SkillTreeTopic copyWith({
    String? id,
    String? title,
    String? category,
    String? description,
    bool? isUnlocked,
    bool? isCompleted,
    List<String>? dependencies,
    double? x,
    double? y,
    int? xpReward,
    int? completedLessons,
    int? totalLessons,
    String? icon,
  }) {
    return SkillTreeTopic(
      id: id ?? this.id,
      title: title ?? this.title,
      category: category ?? this.category,
      description: description ?? this.description,
      isUnlocked: isUnlocked ?? this.isUnlocked,
      isCompleted: isCompleted ?? this.isCompleted,
      dependencies: dependencies ?? this.dependencies,
      x: x ?? this.x,
      y: y ?? this.y,
      xpReward: xpReward ?? this.xpReward,
      completedLessons: completedLessons ?? this.completedLessons,
      totalLessons: totalLessons ?? this.totalLessons,
      icon: icon ?? this.icon,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SkillTreeTopic &&
          runtimeType == other.runtimeType &&
          id == other.id &&
          title == other.title &&
          category == other.category &&
          description == other.description &&
          isUnlocked == other.isUnlocked &&
          isCompleted == other.isCompleted &&
          listEquals(dependencies, other.dependencies) &&
          x == other.x &&
          y == other.y &&
          xpReward == other.xpReward &&
          completedLessons == other.completedLessons &&
          totalLessons == other.totalLessons &&
          icon == other.icon;

  @override
  int get hashCode =>
      id.hashCode ^
      title.hashCode ^
      category.hashCode ^
      description.hashCode ^
      isUnlocked.hashCode ^
      isCompleted.hashCode ^
      dependencies.hashCode ^
      x.hashCode ^
      y.hashCode ^
      xpReward.hashCode ^
      completedLessons.hashCode ^
      totalLessons.hashCode ^
      icon.hashCode;
}
