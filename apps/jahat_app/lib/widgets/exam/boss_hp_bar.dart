import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/widgets/atoms/jahat_numeral.dart';

class BossHpBar extends StatelessWidget {
  final int currentHp;
  final int maxHp;
  final String bossName;
  final bool isVulnerable;

  const BossHpBar({
    super.key,
    required this.currentHp,
    required this.maxHp,
    required this.bossName,
    this.isVulnerable = false,
  });

  @override
  Widget build(BuildContext context) {
    final double percent = maxHp > 0
        ? (currentHp / maxHp).clamp(0.0, 1.0)
        : 0.0;
    final isRtl = Directionality.of(context) == TextDirection.rtl;

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space16,
        vertical: AppDimensions.space8,
      ),
      child: Column(
        children: [
          // Boss Name and Current/Max HP Numerals
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  const Text('🐉 ', style: TextStyle(fontSize: 18)),
                  Text(
                    bossName,
                    style: const TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 15,
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                    ),
                  ),
                ],
              ),
              Row(
                children: [
                  JahatNumeral.persian(
                    currentHp,
                    style: const TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      color: JahatWorldColors.bossHpStart,
                    ),
                  ),
                  const Text(
                    ' / ',
                    style: TextStyle(color: Colors.white54, fontSize: 13),
                  ),
                  JahatNumeral.persian(
                    maxHp,
                    style: const TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      color: Colors.white70,
                    ),
                  ),
                  const Text(
                    ' HP',
                    style: TextStyle(color: Colors.white54, fontSize: 11),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space6),

          // Vulnerable Indicator (§5.3)
          if (isVulnerable) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: const [
                Icon(
                  Icons.arrow_drop_up_rounded,
                  color: JahatWorldColors.vulnerable,
                  size: 20,
                ),
                Text(
                  'نقطه ضعف فعال',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: JahatWorldColors.vulnerable,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 2),
          ],

          // Gradient HP Bar with 1px inner highlight (§5.3)
          Container(
            height: 12,
            decoration: BoxDecoration(
              color: Colors.white10,
              borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
              border: Border.all(color: Colors.white24, width: 1.0),
            ),
            child: LayoutBuilder(
              builder: (context, constraints) {
                final barWidth = constraints.maxWidth * percent;
                return Stack(
                  children: [
                    Positioned(
                      right: isRtl ? 0 : null,
                      left: isRtl ? null : 0,
                      top: 0,
                      bottom: 0,
                      width: barWidth,
                      child: Container(
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [
                              JahatWorldColors.bossHpStart,
                              JahatWorldColors.bossHpEnd,
                            ],
                          ),
                          borderRadius: BorderRadius.circular(
                            AppDimensions.radiusPill,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: JahatWorldColors.bossHpStart.withValues(
                                alpha: 0.5,
                              ),
                              blurRadius: 8,
                              spreadRadius: 1,
                            ),
                          ],
                        ),
                        child: Align(
                          alignment: Alignment.topCenter,
                          child: Container(
                            height: 1.5,
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.4),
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
      ),
    );
  }
}
