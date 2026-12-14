export 'package:jahat/pages/exam/boss_battle_screen.dart';

import 'package:material_ui/material_ui.dart';
import 'package:jahat/pages/exam/boss_battle_screen.dart';

/// Alias and wrapper for Boss Battle Arena page under gamification module.
class BossBattleArenaPage extends StatelessWidget {
  final String examId;

  const BossBattleArenaPage({super.key, required this.examId});

  @override
  Widget build(BuildContext context) {
    return BossBattleScreen(examId: examId);
  }
}
