import 'package:material_ui/material_ui.dart';

/// Renders a sliced biome tile from the 2x2 biome texture sheet (assets/images/biome.png).
/// Sheet layout (1774 x 887, 2:1 per cell):
/// - Row 0: (0) Valley (green forest/river), (1) Coast (beach/ocean)
/// - Row 1: (0) Desert (sand dunes/pyramid), (1) Highland (snowy peaks/mountain)
class BiomeTile extends StatelessWidget {
  final int biomeIndex;
  final double height;
  final double? width;
  final bool repeat;

  const BiomeTile({
    super.key,
    required this.biomeIndex,
    this.height = 180.0,
    this.width,
    this.repeat = true,
  });

  /// Maps biome index to 2x2 grid coordinate (col, row).
  static (int col, int row) getGridPosition(int index) {
    return switch (index % 4) {
      0 => (0, 0), // Valley
      1 => (1, 0), // Coast
      2 => (0, 1), // Desert
      3 => (1, 1), // Highland (also used as base for Ruins/Citadel)
      _ => (0, 0),
    };
  }

  @override
  Widget build(BuildContext context) {
    final (col, row) = getGridPosition(biomeIndex);
    const int cols = 2;
    const int rows = 2;

    // Biome sheet is 1774 x 887. Each cell is 887 x 443.5 (2:1 aspect ratio).
    final double cellHeight = height;
    final double cellWidth = cellHeight * 2.0;
    final double sheetWidth = cellWidth * cols;
    final double sheetHeight = cellHeight * rows;

    Widget singleCell = SizedBox(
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
                'assets/images/biome.png',
                fit: BoxFit.fill,
                errorBuilder: (_, _, _) => const SizedBox.shrink(),
              ),
            ),
          ],
        ),
      ),
    );

    if (!repeat || width == null) {
      return singleCell;
    }

    final int repeatCount = (width! / cellWidth).ceil() + 1;
    return SizedBox(
      width: width,
      height: height,
      child: ClipRect(
        child: OverflowBox(
          alignment: Alignment.centerLeft,
          minWidth: 0,
          maxWidth: double.infinity,
          minHeight: height,
          maxHeight: height,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: List.generate(repeatCount, (_) => singleCell),
          ),
        ),
      ),
    );
  }
}
