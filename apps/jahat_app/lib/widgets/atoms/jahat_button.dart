import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

enum JahatButtonVariant { primary, secondary, ghost, danger }

enum JahatButtonSize { sm, md, lg }

class JahatButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final JahatButtonVariant variant;
  final JahatButtonSize size;
  final Widget? icon;
  final bool isLoading;
  final bool isFullWidth;

  const JahatButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = JahatButtonVariant.primary,
    this.size = JahatButtonSize.md,
    this.icon,
    this.isLoading = false,
    this.isFullWidth = false,
  });

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final double height = switch (size) {
      JahatButtonSize.sm => 40.0,
      JahatButtonSize.md => 48.0,
      JahatButtonSize.lg => 56.0,
    };

    final double fontSize = switch (size) {
      JahatButtonSize.sm => 13.0,
      JahatButtonSize.md => 14.5,
      JahatButtonSize.lg => 16.0,
    };

    Color bgColor;
    Color fgColor;
    BorderSide borderSide = BorderSide.none;

    switch (variant) {
      case JahatButtonVariant.primary:
        bgColor = isDark ? JahatColors.primaryDark : JahatColors.primary;
        fgColor = isDark
            ? JahatColors.primaryForegroundDark
            : JahatColors.primaryForeground;
        break;
      case JahatButtonVariant.secondary:
        bgColor =
            moodTheme?.surfaceElevated ??
            (isDark ? JahatColors.cardDark : JahatColors.card);
        fgColor =
            moodTheme?.onSurface ??
            (isDark ? JahatColors.foregroundDark : JahatColors.foreground);
        borderSide = BorderSide(
          color:
              moodTheme?.outline ??
              (isDark ? JahatColors.borderDark : JahatColors.border),
          width: AppDimensions.strokeHairline,
        );
        break;
      case JahatButtonVariant.ghost:
        bgColor = Colors.transparent;
        fgColor =
            moodTheme?.onSurface ??
            (isDark ? JahatColors.foregroundDark : JahatColors.foreground);
        break;
      case JahatButtonVariant.danger:
        bgColor = isDark
            ? JahatColors.destructiveDark
            : JahatColors.destructive;
        fgColor = Colors.white;
        break;
    }

    Widget content = Row(
      mainAxisSize: isFullWidth ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (isLoading)
          SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              valueColor: AlwaysStoppedAnimation<Color>(fgColor),
            ),
          )
        else ...[
          if (icon != null) ...[
            icon!,
            const SizedBox(width: AppDimensions.space8),
          ],
          Text(
            label,
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.bold,
              fontSize: fontSize,
              color: fgColor,
            ),
          ),
        ],
      ],
    );

    final button = Material(
      color: onPressed == null ? bgColor.withValues(alpha: 0.5) : bgColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        side: borderSide,
      ),
      child: InkWell(
        onTap: isLoading ? null : onPressed,
        borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
        child: Container(
          height: height,
          constraints: const BoxConstraints(minWidth: AppDimensions.touchMin),
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space16,
          ),
          alignment: Alignment.center,
          child: content,
        ),
      ),
    );

    // Ensure minimum touch target floor of 48dp as required by §3.3
    if (height < AppDimensions.touchMin) {
      return ConstrainedBox(
        constraints: const BoxConstraints(minHeight: AppDimensions.touchMin),
        child: Center(child: button),
      );
    }

    return isFullWidth
        ? SizedBox(width: double.infinity, child: button)
        : button;
  }
}
