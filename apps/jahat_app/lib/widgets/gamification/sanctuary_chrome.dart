import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/utils/numeral_formatter.dart';

/// Persian numeral shortcut for sanctuary chrome.
String fa(num value) =>
    NumeralFormatter.format(value, script: NumeralScript.persian);

Color moodColorOf(PetMood mood) => switch (mood) {
  PetMood.happy => JahatColors.nodeCompleted,
  PetMood.sleepy => const Color(0xFF6366F1),
  PetMood.hungry => JahatColors.masteryNeedsPractice,
  PetMood.studying => JahatColors.primary,
};

IconData moodIconOf(PetMood mood) => switch (mood) {
  PetMood.happy => Icons.sentiment_very_satisfied_rounded,
  PetMood.sleepy => Icons.bedtime_rounded,
  PetMood.hungry => Icons.restaurant_rounded,
  PetMood.studying => Icons.menu_book_rounded,
};

/// Compact HUD pill (§5.1) for level / streak / gems.
class SanctuaryHudPill extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String label;
  final int value;
  final bool isDark;

  const SanctuaryHudPill({
    super.key,
    required this.icon,
    required this.color,
    required this.label,
    required this.value,
    required this.isDark,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 40,
      padding: const EdgeInsets.symmetric(horizontal: AppDimensions.space8),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
        border: Border.all(color: color.withValues(alpha: 0.45), width: 1.5),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 16, color: color),
          const SizedBox(width: AppDimensions.space4),
          Text(
            fa(value),
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontSize: 13.5,
              fontWeight: FontWeight.w900,
              color: isDark
                  ? JahatColors.foregroundDark
                  : JahatColors.foreground,
            ),
          ),
          const SizedBox(width: AppDimensions.space4),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: 'IRANSans',
                fontSize: 10.5,
                color: isDark
                    ? JahatColors.mutedForegroundDark
                    : JahatColors.mutedForeground,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Tier-2 tactile card: 2px border + 3px bottom lip.
class SanctuaryTactileCard extends StatelessWidget {
  final Widget child;
  final bool isDark;
  final EdgeInsetsGeometry padding;

  const SanctuaryTactileCard({
    super.key,
    required this.child,
    required this.isDark,
    this.padding = const EdgeInsets.all(AppDimensions.space16),
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.only(bottom: 3),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF081115) : const Color(0xFFC5D6DF),
        borderRadius: BorderRadius.circular(18),
      ),
      child: Container(
        width: double.infinity,
        padding: padding,
        decoration: BoxDecoration(
          color: isDark ? JahatColors.cardDark : JahatColors.card,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: isDark ? const Color(0xFF1E323B) : const Color(0xFFD7E4E9),
            width: 2,
          ),
        ),
        child: child,
      ),
    );
  }
}

/// Glossy "glass tube" progress bar (§6.1).
class SanctuaryGlossyBar extends StatelessWidget {
  final String label;
  final double value;
  final Color fill;
  final bool isDark;
  final String? trailing;

  const SanctuaryGlossyBar({
    super.key,
    required this.label,
    required this.value,
    required this.fill,
    required this.isDark,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    final clamped = value.clamp(0.0, 1.0);
    final textColor = isDark
        ? JahatColors.foregroundDark
        : JahatColors.foreground;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Text(
              label,
              style: TextStyle(
                fontFamily: 'IRANSans',
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
                color: isDark
                    ? JahatColors.mutedForegroundDark
                    : JahatColors.mutedForeground,
              ),
            ),
            const Spacer(),
            if (trailing != null)
              Text(
                trailing!,
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                  color: textColor,
                ),
              ),
          ],
        ),
        const SizedBox(height: AppDimensions.space4),
        Container(
          height: 14,
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF071318) : const Color(0xFFE2EEF4),
            borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
          ),
          child: LayoutBuilder(
            builder: (context, constraints) {
              final isRtl = Directionality.of(context) == TextDirection.rtl;
              return Stack(
                children: [
                  AnimatedPositioned(
                    duration: JahatMotion.durationModerate,
                    curve: JahatMotion.settle,
                    right: isRtl ? 0 : null,
                    left: isRtl ? null : 0,
                    top: 0,
                    bottom: 0,
                    width: constraints.maxWidth * clamped,
                    child: Container(
                      decoration: BoxDecoration(
                        color: fill,
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusPill,
                        ),
                      ),
                      child: Align(
                        alignment: Alignment.topCenter,
                        child: Container(
                          height: 5,
                          margin: const EdgeInsets.symmetric(horizontal: 4),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.28),
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusPill,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ],
    );
  }
}
