import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

class JahatBar extends StatelessWidget {
  final double value; // 0.0 to 1.0
  final double height;
  final Color fillColor;
  final Color? trackColor;
  final Gradient? fillGradient;
  final bool hasGlow;
  final Color? glowColor;
  final BorderRadius? borderRadius;
  final Duration duration;

  const JahatBar({
    super.key,
    required this.value,
    this.height = 8.0,
    required this.fillColor,
    this.trackColor,
    this.fillGradient,
    this.hasGlow = false,
    this.glowColor,
    this.borderRadius,
    this.duration = JahatMotion.durationModerate,
  });

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final effectiveTrack =
        trackColor ?? moodTheme?.surfaceSunken ?? Colors.black12;

    final effectiveRadius =
        borderRadius ?? BorderRadius.circular(AppDimensions.radiusPill);
    final clampedValue = value.clamp(0.0, 1.0);
    final isRtl = Directionality.of(context) == TextDirection.rtl;

    return Container(
      height: height,
      decoration: BoxDecoration(
        color: effectiveTrack,
        borderRadius: effectiveRadius,
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final barWidth = constraints.maxWidth * clampedValue;

          return Stack(
            children: [
              AnimatedPositioned(
                duration: duration,
                curve: JahatMotion.settle,
                right: isRtl ? 0 : null,
                left: isRtl ? null : 0,
                top: 0,
                bottom: 0,
                width: barWidth,
                child: Container(
                  decoration: BoxDecoration(
                    color: fillGradient == null ? fillColor : null,
                    gradient: fillGradient,
                    borderRadius: effectiveRadius,
                    boxShadow: hasGlow
                        ? [
                            BoxShadow(
                              color:
                                  glowColor ?? fillColor.withValues(alpha: 0.4),
                              blurRadius: 6,
                              spreadRadius: 1,
                            ),
                          ]
                        : null,
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
