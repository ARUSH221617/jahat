import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/world/biome.dart';

class BiomeStrip extends StatelessWidget {
  final int activeBiomeIndex;
  final int totalBiomes;
  final Function(int index) onBiomeSelected;

  const BiomeStrip({
    super.key,
    required this.activeBiomeIndex,
    this.totalBiomes = 6,
    required this.onBiomeSelected,
  });

  @override
  Widget build(BuildContext context) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Container(
      height: 52,
      padding: const EdgeInsets.symmetric(horizontal: AppDimensions.space12),
      decoration: BoxDecoration(
        color:
            (moodTheme?.surfaceElevated ??
                    (isDark ? JahatColors.cardDark : JahatColors.card))
                .withValues(alpha: 0.92),
        border: Border(
          bottom: BorderSide(
            color:
                moodTheme?.outline ??
                (isDark ? JahatColors.borderDark : JahatColors.border),
            width: AppDimensions.strokeHairline,
          ),
        ),
      ),
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: totalBiomes,
          separatorBuilder: (_, _) =>
              const SizedBox(width: AppDimensions.space8),
          itemBuilder: (context, index) {
            final biome = BiomeData.forUnitIndex(index);
            final isActive = index == activeBiomeIndex;
            final isCompleted = index < activeBiomeIndex;
            final isLocked = index > activeBiomeIndex;

            final statusLabel = isActive
                ? '← شما →'
                : (isCompleted ? 'تکمیل' : 'قفل');

            return GestureDetector(
              onTap: isLocked ? null : () => onBiomeSelected(index),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space12,
                  vertical: AppDimensions.space6,
                ),
                decoration: BoxDecoration(
                  color: isActive
                      ? biome.ambientColor.withValues(
                          alpha: isDark ? 0.25 : 0.12,
                        )
                      : Colors.transparent,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
                  border: Border.all(
                    color: isActive
                        ? biome.ambientColor
                        : (isDark ? Colors.white12 : Colors.black12),
                    width: isActive ? 1.5 : 1.0,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      biome.icon,
                      size: 16,
                      color: isActive
                          ? biome.ambientColor
                          : (isDark
                                ? JahatColors.mutedForegroundDark
                                : JahatColors.mutedForeground),
                    ),
                    const SizedBox(width: AppDimensions.space6),
                    Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          biome.titleFa,
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 11,
                            fontWeight: isActive
                                ? FontWeight.bold
                                : FontWeight.w500,
                            color: isLocked
                                ? (isDark
                                      ? JahatColors.mutedForegroundDark
                                      : JahatColors.mutedForeground)
                                : (moodTheme?.onSurface ??
                                      (isDark
                                          ? JahatColors.foregroundDark
                                          : JahatColors.foreground)),
                          ),
                        ),
                        Text(
                          statusLabel,
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 9,
                            fontWeight: isActive
                                ? FontWeight.bold
                                : FontWeight.w400,
                            color: isActive
                                ? biome.ambientColor
                                : (isDark
                                      ? JahatColors.mutedForegroundDark
                                      : JahatColors.mutedForeground),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}
