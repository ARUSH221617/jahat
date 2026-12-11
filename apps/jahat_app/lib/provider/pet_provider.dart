import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database_service.dart';

class PetNotifier extends AppNotifier<PetModel> {
  DatabaseService? _dbService;
  GamificationApi? _gamificationApi;

  PetNotifier([this._dbService, this._gamificationApi]);

  @override
  PetModel build() {
    try {
      _gamificationApi ??= ref.watch(gamificationApiProvider);
    } catch (_) {}
    _dbService ??= DatabaseService();
    return PetModel(lastInteractedAt: DateTime.now());
  }

  Future<void> fetchPet() async {
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';

    if (_gamificationApi != null) {
      try {
        final remotePet = await _gamificationApi!.getPet();
        state = remotePet;
        await (_dbService ?? DatabaseService()).gamificationDao.savePet(
          userId,
          remotePet,
        );
        return;
      } catch (_) {}
    }

    try {
      final cached = await (_dbService ?? DatabaseService()).gamificationDao
          .getPet(userId);
      if (cached != null) {
        state = cached.copyWith(isLoaded: true);
        return;
      }
    } catch (_) {}

    state = state.copyWith(isLoaded: true);
  }

  Future<void> loadPet() => fetchPet();

  /// Interacts with the pet, boosting mood and adding companion XP.
  Future<void> interact({
    PetMood? newMood,
    int bonusXp = 10,
    String action = 'interact',
  }) async {
    final nextXp = state.currentXp + bonusXp;

    final computedStage = PetEvolutionStage.stageForXp(nextXp);
    final stage = computedStage.index < state.stage.index
        ? state.stage
        : computedStage;
    final nextReq = PetEvolutionStage.requiredXpForStage(stage);
    final nextLevel = (nextXp ~/ 150) + 1;

    final updated = state.copyWith(
      currentXp: nextXp,
      stage: stage,
      level: nextLevel > state.level ? nextLevel : state.level,
      requiredXpForNextStage: nextReq,
      mood: newMood ?? state.mood,
      lastInteractedAt: DateTime.now(),
    );

    state = updated;
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';
    try {
      await (_dbService ?? DatabaseService()).gamificationDao.savePet(
        userId,
        updated,
      );
    } catch (_) {}

    if (_gamificationApi != null) {
      try {
        final response = await _gamificationApi!.interactWithPet(
          action: action,
          intensity: bonusXp > 0 ? (bonusXp ~/ 10).clamp(1, 5) : 1,
        );
        final petRaw = response['pet'];
        if (petRaw is Map) {
          final serverPet = PetModel.fromJson(
            petRaw is Map<String, dynamic>
                ? petRaw
                : Map<String, dynamic>.from(petRaw),
          );
          final safeStage = serverPet.stage.index < state.stage.index
              ? state.stage
              : serverPet.stage;
          final safeXp = serverPet.currentXp < state.currentXp
              ? state.currentXp
              : serverPet.currentXp;
          final safeReq = safeStage != serverPet.stage
              ? PetEvolutionStage.requiredXpForStage(safeStage)
              : serverPet.requiredXpForNextStage;
          final reconciled = serverPet.copyWith(
            stage: safeStage,
            currentXp: safeXp,
            requiredXpForNextStage: safeReq,
            level: serverPet.level > state.level
                ? serverPet.level
                : state.level,
            mood: newMood ?? serverPet.mood,
            activeSkin: state.activeSkin,
            activeHat: state.activeHat,
            isLoaded: true,
          );
          state = reconciled;
          await (_dbService ?? DatabaseService()).gamificationDao.savePet(
            userId,
            reconciled,
          );
        }
      } catch (_) {}
    }
  }

  /// Feeds the pet companion to boost mood and happiness.
  Future<void> feed() =>
      interact(newMood: PetMood.happy, bonusXp: 15, action: 'feed');

  /// Initiates quick practice training with the companion.
  Future<void> train() =>
      interact(newMood: PetMood.studying, bonusXp: 30, action: 'train');

  /// Puts the pet to sleep for recovery.
  Future<void> sleep() =>
      interact(newMood: PetMood.sleepy, bonusXp: 5, action: 'sleep');

  /// Explicitly changes pet mood state.
  Future<void> setMood(PetMood mood) =>
      interact(newMood: mood, bonusXp: 0, action: 'mood');

  /// Changes pet skin or accessory won from Boss Battles.
  Future<void> customize({
    String? skin,
    String? hat,
    String? equippedSkin,
    String? equippedHat,
  }) async {
    final updated = state.copyWith(
      activeSkin: equippedSkin ?? skin ?? state.activeSkin,
      activeHat: equippedHat ?? hat ?? state.activeHat,
    );
    state = updated;
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';
    try {
      await (_dbService ?? DatabaseService()).gamificationDao.savePet(
        userId,
        updated,
      );
    } catch (_) {}

    if (_gamificationApi != null) {
      try {
        await _gamificationApi!.interactWithPet(action: 'customize');
      } catch (_) {}
    }
  }
}

final petProvider = NotifierProvider<PetNotifier, PetModel>(() {
  final notifier = PetNotifier();
  notifier.fetchPet();
  return notifier;
});
