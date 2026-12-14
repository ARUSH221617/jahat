import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/widgets/atoms/jahat_button.dart';

class EmptyState extends StatelessWidget {
  final String title;
  final String? subtitle;
  final Widget? illustration;
  final IconData? icon;
  final String? ctaLabel;
  final VoidCallback? onCtaPressed;

  const EmptyState({
    super.key,
    required this.title,
    this.subtitle,
    this.illustration,
    this.icon,
    this.ctaLabel,
    this.onCtaPressed,
  });

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final effectiveFg =
        moodTheme?.onSurface ??
        (isDark ? JahatColors.foregroundDark : JahatColors.foreground);
    final effectiveMuted =
        moodTheme?.onSurfaceMuted ??
        (isDark
            ? JahatColors.mutedForegroundDark
            : JahatColors.mutedForeground);

    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: AppDimensions.space24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (illustration != null)
              illustration!
            else
              // ponytail: static raster asset; swap to .svg loader when multi-theme vector SVGs ready
              Image.asset(
                'assets/images/empty_state.png',
                width: 120,
                height: 120,
                fit: BoxFit.contain,
                errorBuilder: (_, _, _) => Container(
                  width: 96,
                  height: 96,
                  decoration: BoxDecoration(
                    color:
                        (moodTheme?.glowSoft ??
                        JahatColors.primary.withValues(alpha: 0.1)),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    icon ?? Icons.inbox_outlined,
                    size: 48,
                    color: moodTheme?.glow ?? JahatColors.primary,
                  ),
                ),
              ),
            const SizedBox(height: AppDimensions.space24),
            Text(
              title,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontWeight: FontWeight.bold,
                fontSize: 18,
                color: effectiveFg,
              ),
            ),
            if (subtitle != null) ...[
              const SizedBox(height: AppDimensions.space8),
              Text(
                subtitle!,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 14,
                  color: effectiveMuted,
                  height: 1.4,
                ),
              ),
            ],
            if (ctaLabel != null && onCtaPressed != null) ...[
              const SizedBox(height: AppDimensions.space24),
              JahatButton(
                label: ctaLabel!,
                onPressed: onCtaPressed!,
                variant: JahatButtonVariant.primary,
                size: JahatButtonSize.md,
              ),
            ],
          ],
        ),
      ),
    );
  }
}
