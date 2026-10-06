import 'package:jahat/services/mascot/mascot_priority.dart';

sealed class MascotEvent {
  const MascotEvent();
}

class MascotAnswerEvaluated extends MascotEvent {
  final bool isCorrect;
  final bool isFirstTime;
  const MascotAnswerEvaluated({
    required this.isCorrect,
    this.isFirstTime = false,
  });
}

class MascotLevelUp extends MascotEvent {
  final int newLevel;
  const MascotLevelUp({required this.newLevel});
}

class MascotBossBattleHit extends MascotEvent {
  final bool
  playerHit; // true if player dealt damage, false if boss dealt damage
  const MascotBossBattleHit({required this.playerHit});
}

class MascotBossBattleEnded extends MascotEvent {
  final bool isVictory;
  const MascotBossBattleEnded({required this.isVictory});
}

class MascotPetEvolving extends MascotEvent {
  const MascotPetEvolving();
}

class MascotSpeechEvent extends MascotEvent {
  final String speechText;
  final Duration duration;
  final MascotState mood;
  const MascotSpeechEvent({
    required this.speechText,
    this.duration = const Duration(seconds: 4),
    this.mood = MascotState.idle,
  });
}
