import 'dart:math';

import 'package:flutter/foundation.dart';

/// Predefined boss characters for gamified assessments.
enum PredefinedBossType {
  mathGolem(
    'MATH_GOLEM',
    'غول ریاضی سنگین',
    'assets/images/bosses/golem.png',
    120,
  ),
  shadowAlgebra(
    'SHADOW_ALGEBRA',
    'شبح جبر تاریک',
    'assets/images/bosses/shadow.png',
    100,
  ),
  vectorDragon(
    'VECTOR_DRAGON',
    'اژدهای بردارها',
    'assets/images/bosses/dragon.png',
    150,
  ),
  chronoTitan(
    'CHRONO_TITAN',
    'تایتان زمان و شتاب',
    'assets/images/bosses/titan.png',
    140,
  ),
  logicBeast(
    'LOGIC_BEAST',
    'هیولای منطق و مدار',
    'assets/images/bosses/beast.png',
    110,
  );

  final String value;
  final String titleFa;
  final String assetPath;
  final int defaultHp;
  const PredefinedBossType(
    this.value,
    this.titleFa,
    this.assetPath, [
    this.defaultHp = 100,
  ]);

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
  final int studentMaxShield;
  final int studentCurrentShield;
  final int currentTurn;
  final int comboStreak;
  final int? lastDamageDealt;
  final bool isBossHit;
  final bool isStudentHit;
  final String? activeSpell;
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
    this.studentMaxShield = 50,
    this.studentCurrentShield = 50,
    this.currentTurn = 1,
    this.comboStreak = 0,
    this.lastDamageDealt,
    this.isBossHit = false,
    this.isStudentHit = false,
    this.activeSpell,
    this.isVictory = false,
    this.isDefeat = false,
    this.earnedXp = 0,
    this.earnedGems = 0,
    this.lastAttackLog,
  });

  double get bossHpPercent => (bossCurrentHp / bossMaxHp).clamp(0.0, 1.0);
  double get studentHpPercent =>
      (studentCurrentHp / studentMaxHp).clamp(0.0, 1.0);
  double get studentShieldPercent => studentMaxShield > 0
      ? (studentCurrentShield / studentMaxShield).clamp(0.0, 1.0)
      : 0.0;

  /// Applies student attack on the boss.
  BossBattleState applyPlayerAttack(
    int damagePoints, {
    String? spellName,
    int baseScore = 25,
  }) {
    final nextCombo = comboStreak + 1;
    final comboBonus = (nextCombo > 1) ? (nextCombo * 5) : 0;
    final totalDamage = damagePoints + (nextCombo > 1 ? (nextCombo * 2) : 0);
    final newBossHp = max(0, bossCurrentHp - totalDamage);
    final victory = newBossHp <= 0;
    final xp = earnedXp + baseScore + comboBonus;
    final gems = earnedGems + (victory ? 15 : (nextCombo >= 3 ? 2 : 0));

    return copyWith(
      bossCurrentHp: newBossHp,
      comboStreak: nextCombo,
      lastDamageDealt: totalDamage,
      isBossHit: true,
      isStudentHit: false,
      activeSpell:
          spellName ?? (nextCombo > 2 ? 'رگبار صاعقه‌ای' : 'پرتاب جادو'),
      isVictory: victory,
      earnedXp: xp,
      earnedGems: gems,
      currentTurn: currentTurn + 1,
      lastAttackLog: 'ضربه کاری به غول وارد شد! (-$totalDamage HP)',
    );
  }

  /// Applies boss retaliation on student: shield absorbs damage first!
  BossBattleState applyBossAttack(int incomingDamage) {
    int newShield = studentCurrentShield;
    int newHp = studentCurrentHp;

    if (newShield >= incomingDamage) {
      newShield -= incomingDamage;
    } else {
      final remainder = incomingDamage - newShield;
      newShield = 0;
      newHp = max(0, newHp - remainder);
    }

    final defeat = newHp <= 0;

    return copyWith(
      studentCurrentShield: newShield,
      studentCurrentHp: newHp,
      comboStreak: 0,
      lastDamageDealt: incomingDamage,
      isBossHit: false,
      isStudentHit: true,
      activeSpell: 'ضربه سنگین غول',
      isDefeat: defeat,
      currentTurn: currentTurn + 1,
      lastAttackLog: incomingDamage > studentCurrentShield
          ? 'سپر شکست و به جان شما آسیب رسید! (-$incomingDamage)'
          : 'سپر دفاعی ضربه غول را جذب کرد! (-$incomingDamage)',
    );
  }

  BossBattleState copyWith({
    PredefinedBossType? bossType,
    int? bossMaxHp,
    int? bossCurrentHp,
    int? studentMaxHp,
    int? studentCurrentHp,
    int? studentMaxShield,
    int? studentCurrentShield,
    int? currentTurn,
    int? comboStreak,
    int? lastDamageDealt,
    bool? isBossHit,
    bool? isStudentHit,
    String? activeSpell,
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
      studentMaxShield: studentMaxShield ?? this.studentMaxShield,
      studentCurrentShield: studentCurrentShield ?? this.studentCurrentShield,
      currentTurn: currentTurn ?? this.currentTurn,
      comboStreak: comboStreak ?? this.comboStreak,
      lastDamageDealt: lastDamageDealt ?? this.lastDamageDealt,
      isBossHit: isBossHit ?? this.isBossHit,
      isStudentHit: isStudentHit ?? this.isStudentHit,
      activeSpell: activeSpell ?? this.activeSpell,
      isVictory: isVictory ?? this.isVictory,
      isDefeat: isDefeat ?? this.isDefeat,
      earnedXp: earnedXp ?? this.earnedXp,
      earnedGems: earnedGems ?? this.earnedGems,
      lastAttackLog: lastAttackLog ?? this.lastAttackLog,
    );
  }
}
