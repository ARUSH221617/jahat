import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

class JahatDivider extends StatelessWidget {
  final double? indent;
  final double? endIndent;
  final Color? color;

  const JahatDivider({
    super.key,
    this.indent,
    this.endIndent,
    this.color,
  });

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final effectiveColor = color ??
        moodTheme?.outline ??
        (isDark ? JahatColors.borderDark : JahatColors.border);

    return Divider(
      height: AppDimensions.strokeHairline,
      thickness: AppDimensions.strokeHairline,
      color: effectiveColor,
      indent: indent,
      endIndent: endIndent,
    );
  }
}
