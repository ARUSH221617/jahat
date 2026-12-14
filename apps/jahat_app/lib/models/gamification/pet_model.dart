import 'package:flutter/foundation.dart';

/// Stages of pet evolution based on XP milestones.
enum PetEvolutionStage {
  egg('EGG', 'تخم جادویی'),
  infant('INFANT', 'جهت‌یار نوزاد'),
  teen('TEEN', 'جهت‌یار نوجوان'),
  master('MASTER', 'جهت‌یار استاد دانایی');

  final String value;
  final String titleFa;
  const PetEvolutionStage(this.value, this.titleFa);

  static PetEvolutionStage fromString(String? val) {
    return PetEvolutionStage.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => PetEvolutionStage.infant,
    );
  }

  /// Determines evolution stage based on cumulative companion XP.
  static PetEvolutionStage stageForXp(int xp) {
    if (xp >= 1500) return PetEvolutionStage.master;
    if (xp >= 600) return PetEvolutionStage.teen;
    if (xp >= 150) return PetEvolutionStage.infant;
    return PetEvolutionStage.egg;
  }

  /// Target milestone XP required to reach the next stage from current stage.
  static int requiredXpForStage(PetEvolutionStage stage) {
    switch (stage) {
      case PetEvolutionStage.egg:
        return 150;
      case PetEvolutionStage.infant:
        return 600;
      case PetEvolutionStage.teen:
        return 1500;
      case PetEvolutionStage.master:
        return 5000;
    }
  }
}

/// Mood state of the pet companion.
enum PetMood {
  happy('HAPPY', 'خوشحال'),
  sleepy('SLEEPY', 'خواب‌آلود'),
  hungry('HUNGRY', 'گرسنه یادگیری'),
  studying('STUDYING', 'در حال مطالعه');

  final String value;
  final String titleFa;
  const PetMood(this.value, this.titleFa);

  static PetMood fromString(String? val) {
    return PetMood.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => PetMood.happy,
    );
  }
}

/// Model for the student's virtual pet companion (جهت‌یار).
@immutable
class PetModel {
  final String id;
  final String name;
  final PetEvolutionStage stage;
  final PetMood mood;
  final int level;
  final int currentXp;
  final int requiredXpForNextStage;
  final String? activeSkin;
  final String? activeHat;
  final DateTime lastInteractedAt;
  final bool isLoaded;

  /// Companion bond (0..60), raised by interactions. Cached locally until the
  /// server exposes a happiness/bond field.
  final int bond;

  const PetModel({
    this.id = 'pet_default',
    this.name = 'جهت‌یار',
    this.stage = PetEvolutionStage.infant,
    this.mood = PetMood.happy,
    this.level = 1,
    this.currentXp = 50,
    this.requiredXpForNextStage = 500,
    this.activeSkin = 'default',
    this.activeHat,
    required this.lastInteractedAt,
    this.isLoaded = false,
    this.bond = 0,
  });

  double get evolutionProgress =>
      (currentXp / requiredXpForNextStage).clamp(0.0, 1.0);

  int get energy => (evolutionProgress * 100).toInt().clamp(20, 100);
  String? get equippedSkin => activeSkin;
  String? get equippedHat => activeHat;

  factory PetModel.fromJson(Map<String, dynamic> json) {
    return PetModel(
      id: json['id']?.toString() ?? 'pet_default',
      name: json['name']?.toString() ?? 'جهت‌یار',
      stage: PetEvolutionStage.fromString(json['stage']?.toString()),
      mood: PetMood.fromString(json['mood']?.toString()),
      level: (json['level'] is num) ? (json['level'] as num).toInt() : 1,
      currentXp: (json['currentXp'] is num)
          ? (json['currentXp'] as num).toInt()
          : 50,
      requiredXpForNextStage: (json['requiredXpForNextStage'] is num)
          ? (json['requiredXpForNextStage'] as num).toInt()
          : 500,
      activeSkin: json['activeSkin']?.toString() ?? 'default',
      activeHat: json['activeHat']?.toString(),
      lastInteractedAt: json['lastInteractedAt'] != null
          ? (DateTime.tryParse(json['lastInteractedAt'].toString()) ??
                DateTime.now())
          : DateTime.now(),
      isLoaded: true,
      bond: (json['bond'] is num) ? (json['bond'] as num).toInt() : 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'stage': stage.value,
      'mood': mood.value,
      'level': level,
      'currentXp': currentXp,
      'requiredXpForNextStage': requiredXpForNextStage,
      if (activeSkin != null) 'activeSkin': activeSkin,
      if (activeHat != null) 'activeHat': activeHat,
      'lastInteractedAt': lastInteractedAt.toIso8601String(),
      if (bond != 0) 'bond': bond,
    };
  }

  PetModel copyWith({
    String? id,
    String? name,
    PetEvolutionStage? stage,
    PetMood? mood,
    int? level,
    int? currentXp,
    int? requiredXpForNextStage,
    String? activeSkin,
    String? activeHat,
    DateTime? lastInteractedAt,
    bool? isLoaded,
    int? bond,
  }) {
    return PetModel(
      id: id ?? this.id,
      name: name ?? this.name,
      stage: stage ?? this.stage,
      mood: mood ?? this.mood,
      level: level ?? this.level,
      currentXp: currentXp ?? this.currentXp,
      requiredXpForNextStage:
          requiredXpForNextStage ?? this.requiredXpForNextStage,
      activeSkin: activeSkin ?? this.activeSkin,
      activeHat: activeHat ?? this.activeHat,
      lastInteractedAt: lastInteractedAt ?? this.lastInteractedAt,
      isLoaded: isLoaded ?? this.isLoaded,
      bond: bond ?? this.bond,
    );
  }
}
