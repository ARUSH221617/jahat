import 'package:flutter/foundation.dart';

/// Predefined boss characters for gamified assessments.
enum PredefinedBossType {
  mathGolem('MATH_GOLEM', 'غول ریاضی سنگین', 'assets/images/bosses/golem.png'),
  shadowAlgebra(
      'SHADOW_ALGEBRA', 'شبح جبر تاریک', 'assets/images/bosses/shadow.png'),
  vectorDragon(
      'VECTOR_DRAGON', 'اژدهای بردارها', 'assets/images/bosses/dragon.png'),
  chronoTitan(
      'CHRONO_TITAN', 'تایتان زمان و شتاب', 'assets/images/bosses/titan.png'),
  logicBeast(
      'LOGIC_BEAST', 'هیولای منطق و مدار', 'assets/images/bosses/beast.png');

  final String value;
  final String titleFa;
  final String assetPath;
  const PredefinedBossType(this.value, this.titleFa, this.assetPath);

  static PredefinedBossType fromString(String? val) {
    return PredefinedBossType.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => PredefinedBossType.mathGolem,
    );
  }
}

/// Represents the real-time RPG battle state during an exam boss battle.
@immutable
class BossBattleState {
  final PredefinedBossType bossType;
  final int bossMaxHp;
  final int bossCurrentHp;
  final int studentMaxHp;
  final int studentCurrentHp;
  final int currentTurn;
  final bool isVictory;
  final bool isDefeat;
  final int earnedXp;
  final int earnedGems;
  final String? lastAttackLog;

  const BossBattleState({
    required this.bossType,
    required this.bossMaxHp,
    required this.bossCurrentHp,
    this.studentMaxHp = 100,
    this.studentCurrentHp = 100,
    this.currentTurn = 1,
    this.isVictory = false,
    this.isDefeat = false,
    this.earnedXp = 0,
    this.earnedGems = 0,
    this.lastAttackLog,
  });

  double get bossHpPercent => (bossCurrentHp / bossMaxHp).clamp(0.0, 1.0);
  double get studentHpPercent =>
      (studentCurrentHp / studentMaxHp).clamp(0.0, 1.0);

  BossBattleState copyWith({
    PredefinedBossType? bossType,
    int? bossMaxHp,
    int? bossCurrentHp,
    int? studentMaxHp,
    int? studentCurrentHp,
    int? currentTurn,
    bool? isVictory,
    bool? isDefeat,
    int? earnedXp,
    int? earnedGems,
    String? lastAttackLog,
  }) {
    return BossBattleState(
      bossType: bossType ?? this.bossType,
      bossMaxHp: bossMaxHp ?? this.bossMaxHp,
      bossCurrentHp: bossCurrentHp ?? this.bossCurrentHp,
      studentMaxHp: studentMaxHp ?? this.studentMaxHp,
      studentCurrentHp: studentCurrentHp ?? this.studentCurrentHp,
      currentTurn: currentTurn ?? this.currentTurn,
      isVictory: isVictory ?? this.isVictory,
      isDefeat: isDefeat ?? this.isDefeat,
      earnedXp: earnedXp ?? this.earnedXp,
      earnedGems: earnedGems ?? this.earnedGems,
      lastAttackLog: lastAttackLog ?? this.lastAttackLog,
    );
  }
}
