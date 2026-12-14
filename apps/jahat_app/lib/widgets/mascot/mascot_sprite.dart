import 'package:material_ui/material_ui.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';

/// Renders a sliced pose from the 3x2 mascot sprite sheet (assets/images/mascot_cat.png).
/// Sheet layout:
/// - Row 0: (0) Idle/Greeting, (1) Happy/Excited, (2) Celebrating/Evolving (Crown)
/// - Row 1: (0) Worried/Thinking, (1) Hurt/Defeated (Shield), (2) Sleeping/IdleTired
class MascotSprite extends StatelessWidget {
  final MascotState state;
  final double size;
  final Widget? fallback;

  const MascotSprite({
    super.key,
    required this.state,
    this.size = 64.0,
    this.fallback,
  });

  /// Maps canonical MascotState to 3x2 grid coordinate (col, row).
  static (int col, int row) getGridPosition(MascotState state) {
    return switch (state) {
      MascotState.idle || MascotState.greeting => (0, 0),
      MascotState.happy || MascotState.excited => (1, 0),
      MascotState.celebrating || MascotState.evolving => (2, 0),
      MascotState.worried || MascotState.thinking => (0, 1),
      MascotState.hurt || MascotState.defeated => (1, 1),
      MascotState.sleeping || MascotState.idleTired => (2, 1),
    };
  }

  @override
  Widget build(BuildContext context) {
    final (col, row) = getGridPosition(state);
    const int cols = 3;
    const int rows = 2;

    // Sprite sheet is 1254x1254. Each cell is (1254/3) x (1254/2) = 418 x 627 (2:3 aspect ratio).
    // For a requested height of `size`, the cell width is size * (2/3).
    final double cellHeight = size;
    final double cellWidth = size * (2.0 / 3.0);
    final double sheetWidth = cellWidth * cols;
    final double sheetHeight = cellHeight * rows;

    return SizedBox(
      width: cellWidth,
      height: cellHeight,
      child: ClipRect(
        child: Stack(
          clipBehavior: Clip.hardEdge,
          children: [
            Positioned(
              left: -col * cellWidth,
              top: -row * cellHeight,
              width: sheetWidth,
              height: sheetHeight,
              child: Image.asset(
                'assets/images/mascot_cat.png',
                fit: BoxFit.fill,
                errorBuilder: (_, _, _) => fallback ?? const SizedBox.shrink(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
