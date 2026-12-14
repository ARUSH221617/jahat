import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme.dart'
    as theme_provider; // Import the central theme

/// A card with a surface color and elevation, following Material 3 guidelines.
class SurfaceCard extends StatelessWidget {
  /// The child widget to display inside the card.
  final Widget child;

  /// The padding to apply to the child.
  final EdgeInsets padding;

  /// Creates a [SurfaceCard].
  const SurfaceCard({
    super.key,
    this.padding = const EdgeInsets.all(20),
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: Theme.of(context).colorScheme.outlineVariant,
          width: 1,
        ),
        boxShadow: theme_provider
            .M3Theme
            .elevation1, // Using central theme for elevation
      ),
      child: child,
    );
  }
}
