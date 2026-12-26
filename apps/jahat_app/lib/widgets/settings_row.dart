import 'package:flutter/services.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:material_ui/material_ui.dart';

class SettingsRow extends StatelessWidget {
  const SettingsRow({
    super.key,
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.isDark,
    this.subtitle,
    this.trailing,
    this.onTap,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final bool isDark;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final onTap = this.onTap;
    final mutedColor = isDark
        ? JahatColors.mutedForegroundDark
        : JahatColors.mutedForeground;
    final navigationArrow = onTap == null
        ? null
        : Icon(Icons.arrow_forward_ios_rounded, size: 15, color: mutedColor);

    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap == null
          ? null
          : () {
              HapticFeedback.lightImpact();
              onTap();
            },
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: iconColor.withValues(alpha: 0.13),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: iconColor.withValues(alpha: 0.3),
                  width: 1.5,
                ),
              ),
              child: Icon(icon, color: iconColor, size: 20),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 13.5,
                      fontWeight: FontWeight.w800,
                      color: isDark
                          ? JahatColors.foregroundDark
                          : JahatColors.foreground,
                    ),
                  ),
                  if (subtitle case final text?) ...[
                    const SizedBox(height: 2),
                    Text(
                      text,
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11.5,
                        color: mutedColor,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            if (trailing ?? navigationArrow case final control?) ...[
              const SizedBox(width: 8),
              control,
            ],
          ],
        ),
      ),
    );
  }
}
