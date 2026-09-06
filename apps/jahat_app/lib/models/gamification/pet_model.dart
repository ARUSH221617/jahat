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
  });

  double get evolutionProgress =>
      (currentXp / requiredXpForNextStage).clamp(0.0, 1.0);

  factory PetModel.fromJson(Map<String, dynamic> json) {
    return PetModel(
      id: json['id']?.toString() ?? 'pet_default',
      name: json['name'] ?? 'جهت‌یار',
      stage: PetEvolutionStage.fromString(json['stage']?.toString()),
      mood: PetMood.fromString(json['mood']?.toString()),
      level: (json['level'] is num) ? (json['level'] as num).toInt() : 1,
      currentXp:
          (json['currentXp'] is num) ? (json['currentXp'] as num).toInt() : 50,
      requiredXpForNextStage: (json['requiredXpForNextStage'] is num)
          ? (json['requiredXpForNextStage'] as num).toInt()
          : 500,
      activeSkin: json['activeSkin']?.toString() ?? 'default',
      activeHat: json['activeHat']?.toString(),
      lastInteractedAt: json['lastInteractedAt'] != null
          ? (DateTime.tryParse(json['lastInteractedAt']) ?? DateTime.now())
          : DateTime.now(),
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
    );
  }
}
