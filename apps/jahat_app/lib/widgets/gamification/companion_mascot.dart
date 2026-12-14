// Re-export and wrapper for docked companion mascot
export 'package:jahat/widgets/mascot/mascot_dock.dart';
export 'package:jahat/widgets/mascot/mascot_view.dart';
export 'package:jahat/widgets/mascot/mascot_bubble.dart';

import 'package:material_ui/material_ui.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';

/// Convenience widget for embedding companion mascot in student views.
class CompanionMascot extends StatelessWidget {
  final VoidCallback? onTap;
  final double? bottom;
  final double? left;
  final bool startsVoiceChat;

  const CompanionMascot({
    super.key,
    this.onTap,
    this.bottom,
    this.left,
    this.startsVoiceChat = false,
  });

  @override
  Widget build(BuildContext context) {
    return MascotDock(
      onTap: onTap,
      bottom: bottom,
      left: left,
      startsVoiceChat: startsVoiceChat,
    );
  }
}
