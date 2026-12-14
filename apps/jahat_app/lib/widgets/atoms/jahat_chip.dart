import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

class JahatChip extends StatelessWidget {
  final String label;
  final Widget? leading;
  final bool isSelected;
  final VoidCallback? onTap;
  final Color? backgroundColor;
  final Color? textColor;

  const JahatChip({
    super.key,
    required this.label,
    this.leading,
    this.isSelected = false,
    this.onTap,
    this.backgroundColor,
    this.textColor,
  });

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final effectiveBg =
        backgroundColor ??
        (isSelected
            ? (isDark ? JahatColors.primaryDark : JahatColors.primary)
            : (moodTheme?.surfaceSunken ??
                  (isDark ? JahatColors.mutedDark : JahatColors.muted)));

    final effectiveFg =
        textColor ??
        (isSelected
            ? Colors.white
            : (moodTheme?.onSurface ??
                  (isDark
                      ? JahatColors.foregroundDark
                      : JahatColors.foreground)));

    return Material(
      color: effectiveBg,
      borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space12,
            vertical: AppDimensions.space6,
          ),
          constraints: const BoxConstraints(minHeight: 32),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (leading != null) ...[
                leading!,
                const SizedBox(width: AppDimensions.space6),
              ],
              Text(
                label,
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 12,
                  fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                  color: effectiveFg,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
