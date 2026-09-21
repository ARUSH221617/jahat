import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/exam/boss_battle_state.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';

/// State notifier managing real-time RPG Boss Battle mechanics for assessments.
class BossBattleNotifier extends StateNotifier<BossBattleState> {
  final String examId;
  final ExamsApi? _examsApi;
  final DatabaseService _dbService;

  BossBattleNotifier({
    required this.examId,
    ExamsApi? examsApi,
    DatabaseService? dbService,
  })  : _examsApi = examsApi,
        _dbService = dbService ?? DatabaseService(),
        super(const BossBattleState(
          bossType: PredefinedBossType.mathGolem,
          bossMaxHp: 120,
          bossCurrentHp: 120,
        ));

  /// Executes student attack against the boss.
  void attack(int damage, {String? spellName}) {
    state = state.applyPlayerAttack(damage, spellName: spellName);
    if (state.isVictory) {
      completeBattle();
    }
  }

  /// Alias for attack against the boss.
  void attackBoss(int damage, {String? spellName}) =>
      attack(damage, spellName: spellName);

  /// Deals counter-attack damage from the boss to the student.
  void takeDamage(int incomingDamage) {
    state = state.applyBossAttack(incomingDamage);
  }

  /// Alias for boss retaliation against student.
  void bossAttack(int incomingDamage) => takeDamage(incomingDamage);

  /// Records or submits boss battle completion to backend or queues offline.
  Future<void> completeBattle() async {
    if (_examsApi != null) {
      try {
        await _examsApi.submitExam(
          examId,
          answers: [],
          timeSpentSeconds: 60,
        );
        return;
      } catch (_) {}
    }

    try {
      await _dbService.examDao.enqueuePendingSubmission(
        null,
        examId: examId,
        answers: [],
        submissionToken: 'boss_$examId',
      );
    } catch (_) {}
  }

  /// Sets boss configuration.
  void initBoss({
    required PredefinedBossType bossType,
    required int maxHp,
  }) {
    state = BossBattleState(
      bossType: bossType,
      bossMaxHp: maxHp,
      bossCurrentHp: maxHp,
    );
  }

  /// Resets battle back to starting HP.
  void reset() {
    state = BossBattleState(
      bossType: state.bossType,
      bossMaxHp: state.bossMaxHp,
      bossCurrentHp: state.bossMaxHp,
    );
  }
}

final bossBattleProvider = StateNotifierProvider.family<BossBattleNotifier,
    BossBattleState, String>((ref, examId) {
  final examsApi = ref.watch(examsApiProvider);
  final dbService = DatabaseService();
  return BossBattleNotifier(
    examId: examId,
    examsApi: examsApi,
    dbService: dbService,
  );
});
