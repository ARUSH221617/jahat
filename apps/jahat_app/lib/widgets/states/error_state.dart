import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/utils/error_messages.dart';
import 'package:jahat/widgets/atoms/jahat_button.dart';

class ErrorState extends StatelessWidget {
  final dynamic error;
  final VoidCallback? onRetry;
  final bool isInline;

  const ErrorState({
    super.key,
    required this.error,
    this.onRetry,
    this.isInline = false,
  });

  @override
  Widget build(BuildContext context) {
    final message = ErrorMessages.humanize(error);
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    if (isInline) {
      return Container(
        padding: const EdgeInsets.all(AppDimensions.space12),
        margin: const EdgeInsets.all(AppDimensions.space8),
        decoration: BoxDecoration(
          color:
              (isDark ? JahatColors.destructiveDark : JahatColors.destructive)
                  .withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
          border: Border.all(
            color:
                (isDark ? JahatColors.destructiveDark : JahatColors.destructive)
                    .withValues(alpha: 0.3),
          ),
        ),
        child: Row(
          children: [
            Icon(
              Icons.warning_amber_rounded,
              color: isDark
                  ? JahatColors.destructiveDark
                  : JahatColors.destructive,
              size: 20,
            ),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: Text(
                message,
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 13,
                  color: isDark
                      ? JahatColors.foregroundDark
                      : JahatColors.foreground,
                ),
              ),
            ),
            if (onRetry != null) ...[
              const SizedBox(width: AppDimensions.space8),
              JahatButton(
                label: 'تلاش دوباره',
                onPressed: onRetry,
                variant: JahatButtonVariant.ghost,
                size: JahatButtonSize.sm,
              ),
            ],
          ],
        ),
      );
    }

    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: AppDimensions.space24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                color:
                    (isDark
                            ? JahatColors.destructiveDark
                            : JahatColors.destructive)
                        .withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.wifi_off_rounded,
                size: 40,
                color: isDark
                    ? JahatColors.destructiveDark
                    : JahatColors.destructive,
              ),
            ),
            const SizedBox(height: AppDimensions.space20),
            Text(
              message,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontWeight: FontWeight.bold,
                fontSize: 16,
                color:
                    moodTheme?.onSurface ??
                    (isDark
                        ? JahatColors.foregroundDark
                        : JahatColors.foreground),
              ),
            ),
            if (onRetry != null) ...[
              const SizedBox(height: AppDimensions.space20),
              JahatButton(
                label: 'تلاش مجدد',
                onPressed: onRetry,
                variant: JahatButtonVariant.primary,
                size: JahatButtonSize.md,
                icon: const Icon(Icons.refresh_rounded, size: 18),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
