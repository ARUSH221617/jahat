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

  const GamificationSummary({
    this.totalXp = 0,
    this.currentLevel = 1,
    this.levelMinXp = 0,
    this.levelMaxXp = 100,
    this.streakDays = 0,
    this.isStreakActiveToday = false,
    this.gems = 0,
    this.coins = 0,
    this.totalCompletedLessons = 0,
    this.totalDefeatedBosses = 0,
  });

  double get levelProgressPercent {
    if (levelMaxXp <= levelMinXp) return 1.0;
    final progress = (totalXp - levelMinXp) / (levelMaxXp - levelMinXp);
    return progress.clamp(0.0, 1.0);
  }

  factory GamificationSummary.fromJson(Map<String, dynamic> json) {
    return GamificationSummary(
      totalXp: (json['totalXp'] is num) ? (json['totalXp'] as num).toInt() : 0,
      currentLevel: (json['currentLevel'] is num)
          ? (json['currentLevel'] as num).toInt()
          : 1,
      levelMinXp:
          (json['levelMinXp'] is num) ? (json['levelMinXp'] as num).toInt() : 0,
      levelMaxXp: (json['levelMaxXp'] is num)
          ? (json['levelMaxXp'] as num).toInt()
          : 100,
      streakDays:
          (json['streakDays'] is num) ? (json['streakDays'] as num).toInt() : 0,
      isStreakActiveToday: json['isStreakActiveToday'] ?? false,
      gems: (json['gems'] is num) ? (json['gems'] as num).toInt() : 0,
      coins: (json['coins'] is num) ? (json['coins'] as num).toInt() : 0,
      totalCompletedLessons: (json['totalCompletedLessons'] is num)
          ? (json['totalCompletedLessons'] as num).toInt()
          : 0,
      totalDefeatedBosses: (json['totalDefeatedBosses'] is num)
          ? (json['totalDefeatedBosses'] as num).toInt()
          : 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'totalXp': totalXp,
      'currentLevel': currentLevel,
      'levelMinXp': levelMinXp,
      'levelMaxXp': levelMaxXp,
      'streakDays': streakDays,
      'isStreakActiveToday': isStreakActiveToday,
      'gems': gems,
      'coins': coins,
      'totalCompletedLessons': totalCompletedLessons,
      'totalDefeatedBosses': totalDefeatedBosses,
    };
  }

  GamificationSummary copyWith({
    int? totalXp,
    int? currentLevel,
    int? levelMinXp,
    int? levelMaxXp,
    int? streakDays,
    bool? isStreakActiveToday,
    int? gems,
    int? coins,
    int? totalCompletedLessons,
    int? totalDefeatedBosses,
  }) {
    return GamificationSummary(
      totalXp: totalXp ?? this.totalXp,
      currentLevel: currentLevel ?? this.currentLevel,
      levelMinXp: levelMinXp ?? this.levelMinXp,
      levelMaxXp: levelMaxXp ?? this.levelMaxXp,
      streakDays: streakDays ?? this.streakDays,
      isStreakActiveToday: isStreakActiveToday ?? this.isStreakActiveToday,
      gems: gems ?? this.gems,
      coins: coins ?? this.coins,
      totalCompletedLessons:
          totalCompletedLessons ?? this.totalCompletedLessons,
      totalDefeatedBosses: totalDefeatedBosses ?? this.totalDefeatedBosses,
    );
  }
}
