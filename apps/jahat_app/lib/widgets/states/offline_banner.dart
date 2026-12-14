import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/utils/bidi.dart';

class OfflineBanner extends StatelessWidget {
  final String? lastUpdatedTime;
  final VoidCallback? onRetry;

  const OfflineBanner({super.key, this.lastUpdatedTime, this.onRetry});

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final bannerBg =
        moodTheme?.surfaceSunken ??
        (isDark ? JahatColors.cardDark : JahatColors.muted);
    final textMuted =
        moodTheme?.onSurfaceMuted ??
        (isDark
            ? JahatColors.mutedForegroundDark
            : JahatColors.mutedForeground);

    final timeString = lastUpdatedTime != null
        ? ' — آخرین به‌روزرسانی: ${JahatBidi.wrapLatin(lastUpdatedTime!)}'
        : '';

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space16,
        vertical: AppDimensions.space8,
      ),
      color: bannerBg,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.cloud_off_rounded, size: 16, color: textMuted),
          const SizedBox(width: AppDimensions.space8),
          Text(
            'حالت آفلاین$timeString',
            style: TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 12,
              color: textMuted,
            ),
          ),
          if (onRetry != null) ...[
            const SizedBox(width: AppDimensions.space8),
            GestureDetector(
              onTap: onRetry,
              child: const Text(
                'تلاش دوباره',
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: JahatColors.primary,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
