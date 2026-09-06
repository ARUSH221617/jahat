import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database_service.dart';

class PetNotifier extends StateNotifier<PetModel> {
  final DatabaseService _dbService;

  PetNotifier([DatabaseService? dbService])
      : _dbService = dbService ?? DatabaseService(),
        super(PetModel(lastInteractedAt: DateTime.now()));

  Future<void> loadPet() async {
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';
    try {
      final cached = await _dbService.gamificationDao.getPet(userId);
      if (cached != null) {
        state = cached;
      }
    } catch (_) {}
  }

  /// Interacts with the pet, boosting mood and adding companion XP.
  Future<void> interact({PetMood? newMood, int bonusXp = 10}) async {
    final nextXp = state.currentXp + bonusXp;

    // Check evolution
    PetEvolutionStage stage = state.stage;
    int nextReq = state.requiredXpForNextStage;

    if (nextXp >= 1500) {
      stage = PetEvolutionStage.master;
      nextReq = 5000;
    } else if (nextXp >= 600) {
      stage = PetEvolutionStage.teen;
      nextReq = 1500;
    } else if (nextXp >= 150) {
      stage = PetEvolutionStage.infant;
      nextReq = 600;
    }

    final updated = state.copyWith(
      currentXp: nextXp,
      stage: stage,
      requiredXpForNextStage: nextReq,
      mood: newMood ?? PetMood.happy,
      lastInteractedAt: DateTime.now(),
    );

    state = updated;
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';
    await _dbService.gamificationDao.savePet(userId, updated);
  }

  /// Feeds the pet companion to boost mood and happiness.
  Future<void> feed() => interact(newMood: PetMood.happy, bonusXp: 15);

  /// Initiates quick practice training with the companion.
  Future<void> train() => interact(newMood: PetMood.studying, bonusXp: 30);

  /// Changes pet skin or accessory won from Boss Battles.
  Future<void> customize({String? skin, String? hat}) async {
    final updated = state.copyWith(
      activeSkin: skin ?? state.activeSkin,
      activeHat: hat ?? state.activeHat,
    );
    state = updated;
    final userId =
        (await AuthService.getCurrentUserId())?.toString() ?? 'default';
    await _dbService.gamificationDao.savePet(userId, updated);
  }
}

final petProvider = StateNotifierProvider<PetNotifier, PetModel>((ref) {
  final notifier = PetNotifier();
  notifier.loadPet();
  return notifier;
});
