import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

class MascotBubble extends StatelessWidget {
  final String text;
  final VoidCallback? onDismiss;

  const MascotBubble({super.key, required this.text, this.onDismiss});

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final bgColor =
        moodTheme?.surfaceElevated ??
        (isDark ? JahatColors.cardDark : Colors.white);
    final textColor =
        moodTheme?.onSurface ??
        (isDark ? JahatColors.foregroundDark : JahatColors.foreground);
    final borderColor =
        moodTheme?.glowSoft ??
        (isDark
            ? JahatWorldColors.xpDark.withValues(alpha: 0.3)
            : JahatColors.primary.withValues(alpha: 0.2));

    return GestureDetector(
      onTap: onDismiss,
      child: AnimatedContainer(
        duration: JahatMotion.durationFast,
        curve: JahatMotion.enter,
        constraints: const BoxConstraints(maxWidth: 240),
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space12,
          vertical: AppDimensions.space8,
        ),
        decoration: BoxDecoration(
          color: bgColor,
          borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
          border: Border.all(color: borderColor, width: 1.5),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: isDark ? 0.3 : 0.08),
              blurRadius: 8,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Text(
          text,
          maxLines: 3,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
            color: textColor,
            height: 1.4,
          ),
          textDirection: TextDirection.rtl,
        ),
      ),
    );
  }
}
