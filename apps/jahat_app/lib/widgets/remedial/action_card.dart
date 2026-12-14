import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/widgets/atoms/jahat_button.dart';

class ActionCard extends StatelessWidget {
  final String title;
  final String subtitle;
  final String durationText;
  final IconData icon;
  final String ctaLabel;
  final VoidCallback onCtaPressed;

  const ActionCard({
    super.key,
    required this.title,
    required this.subtitle,
    required this.durationText,
    required this.icon,
    required this.ctaLabel,
    required this.onCtaPressed,
  });

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final bgColor =
        moodTheme?.surfaceElevated ??
        (isDark ? JahatColors.cardDark : JahatColors.card);
    final borderColor =
        moodTheme?.outline ??
        (isDark ? JahatColors.borderDark : JahatColors.border);

    return Container(
      margin: const EdgeInsets.only(bottom: AppDimensions.space12),
      padding: const EdgeInsets.all(AppDimensions.space16),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(AppDimensions.radiusXl),
        border: Border.all(
          color: borderColor,
          width: AppDimensions.strokeHairline,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.04),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: JahatColors.primary.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            ),
            child: Icon(icon, color: JahatColors.primary, size: 24),
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 12,
                    color: isDark
                        ? JahatColors.mutedForegroundDark
                        : JahatColors.mutedForeground,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Icon(
                      Icons.schedule_rounded,
                      size: 13,
                      color: isDark
                          ? JahatColors.mutedForegroundDark
                          : JahatColors.mutedForeground,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      durationText,
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11,
                        color: isDark
                            ? JahatColors.mutedForegroundDark
                            : JahatColors.mutedForeground,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space8),
          JahatButton(
            label: ctaLabel,
            onPressed: onCtaPressed,
            variant: JahatButtonVariant.primary,
            size: JahatButtonSize.sm,
          ),
        ],
      ),
    );
  }
}
