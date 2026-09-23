import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/models/ai/remedial_model.dart';

class HeatmapBar extends StatelessWidget {
  final double masteryPercent; // 0.0 to 1.0
  final MasteryLevel level;

  const HeatmapBar({
    super.key,
    required this.masteryPercent,
    required this.level,
  });

  @override
  Widget build(BuildContext context) {
    final clamped = masteryPercent.clamp(0.0, 1.0);
    final isRtl = Directionality.of(context) == TextDirection.rtl;

    final barColor = switch (level) {
      MasteryLevel.criticalWeakness => JahatWorldColors.masteryCritical,
      MasteryLevel.needsPractice => JahatWorldColors.masteryPractice,
      MasteryLevel.mastered => JahatWorldColors.masteryMastered,
    };

    return Container(
      height: 12,
      decoration: BoxDecoration(
        color: Colors.black12,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final fillWidth = constraints.maxWidth * clamped;
          return Stack(
            children: [
              Positioned(
                right: isRtl ? 0 : null,
                left: isRtl ? null : 0,
                top: 0,
                bottom: 0,
                width: fillWidth,
                child: Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        barColor.withValues(alpha: 0.8),
                        barColor,
                      ],
                    ),
                    borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
                    boxShadow: [
                      BoxShadow(
                        color: barColor.withValues(alpha: 0.35),
                        blurRadius: 4,
                      ),
                    ],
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
