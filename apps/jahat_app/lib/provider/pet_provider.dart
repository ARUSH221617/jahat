import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database_service.dart';

class PetNotifier extends StateNotifier<PetModel> {
  final DatabaseService _dbService;
  final GamificationApi? _gamificationApi;

  PetNotifier([DatabaseService? dbService, this._gamificationApi])
      : _dbService = dbService ?? DatabaseService(),
        super(PetModel(lastInteractedAt: DateTime.now()));

  Future<void> fetchPet() async {
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';

    if (_gamificationApi != null) {
      try {
        final remotePet = await _gamificationApi.getPet();
        state = remotePet;
        await _dbService.gamificationDao.savePet(userId, remotePet);
        return;
      } catch (_) {}
    }

    try {
      final cached = await _dbService.gamificationDao.getPet(userId);
      if (cached != null) {
        state = cached;
      }
    } catch (_) {}
  }

  Future<void> loadPet() => fetchPet();

  /// Interacts with the pet, boosting mood and adding companion XP.
  Future<void> interact({
    PetMood? newMood,
    int bonusXp = 10,
    String action = 'interact',
  }) async {
    final nextXp = state.currentXp + bonusXp;

    final stage = PetEvolutionStage.stageForXp(nextXp);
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
      await _dbService.gamificationDao.savePet(userId, updated);
    } catch (_) {}

    if (_gamificationApi != null) {
      try {
        await _gamificationApi.interactWithPet(
          action: action,
          intensity: bonusXp > 0 ? (bonusXp ~/ 10).clamp(1, 5) : 1,
        );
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
      await _dbService.gamificationDao.savePet(userId, updated);
    } catch (_) {}

    if (_gamificationApi != null) {
      try {
        await _gamificationApi.interactWithPet(action: 'customize');
      } catch (_) {}
    }
  }
}

final petProvider = StateNotifierProvider<PetNotifier, PetModel>((ref) {
  final gamificationApi = ref.watch(gamificationApiProvider);
  final dbService = DatabaseService();
  final notifier = PetNotifier(dbService, gamificationApi);
  notifier.fetchPet();
  return notifier;
});
