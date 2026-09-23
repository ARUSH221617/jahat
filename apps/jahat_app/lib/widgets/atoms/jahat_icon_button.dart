import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

class JahatIconButton extends StatelessWidget {
  final Widget icon;
  final VoidCallback? onPressed;
  final String? tooltip;
  final Color? color;
  final Color? backgroundColor;
  final double iconSize;

  const JahatIconButton({
    super.key,
    required this.icon,
    required this.onPressed,
    this.tooltip,
    this.color,
    this.backgroundColor,
    this.iconSize = 24.0,
  });

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final effectiveColor = color ?? moodTheme?.onSurface ?? Theme.of(context).colorScheme.onSurface;

    Widget button = InkResponse(
      onTap: onPressed,
      radius: 24,
      child: Center(
        child: IconTheme(
          data: IconThemeData(
            size: iconSize,
            color: effectiveColor,
          ),
          child: icon,
        ),
      ),
    );

    if (backgroundColor != null) {
      button = Container(
        decoration: BoxDecoration(
          color: backgroundColor,
          shape: BoxShape.circle,
        ),
        child: button,
      );
    }

    if (tooltip != null) {
      button = Tooltip(message: tooltip!, child: button);
    }

    // Hard floor 48dp touch target (§3.3)
    return ConstrainedBox(
      constraints: const BoxConstraints(
        minWidth: AppDimensions.touchMin,
        minHeight: AppDimensions.touchMin,
      ),
      child: button,
    );
  }
}
