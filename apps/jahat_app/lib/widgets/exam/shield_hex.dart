import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/widgets/atoms/jahat_numeral.dart';

class ShieldHex extends StatelessWidget {
  final int shieldPoints;
  final int maxShield;
  final bool isBlocking;

  const ShieldHex({
    super.key,
    required this.shieldPoints,
    this.maxShield = 100,
    this.isBlocking = false,
  });

  @override
  Widget build(BuildContext context) {
    final double percent = maxShield > 0 ? (shieldPoints / maxShield).clamp(0.0, 1.0) : 0.0;

    return AnimatedRotation(
      duration: const Duration(milliseconds: 300),
      turns: isBlocking ? 15 / 360 : 0,
      curve: Curves.easeOutBack,
      child: Container(
        width: 48,
        height: 48,
        decoration: BoxDecoration(
          color: const Color(0xFF101D28),
          shape: BoxShape.circle,
          border: Border.all(
            color: JahatWorldColors.playerShield.withValues(alpha: 0.5),
            width: AppDimensions.strokeHud,
          ),
          boxShadow: [
            BoxShadow(
              color: JahatWorldColors.playerShield.withValues(alpha: 0.3),
              blurRadius: 8,
              spreadRadius: 1,
            ),
          ],
        ),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.shield_rounded,
                size: 16,
                color: JahatWorldColors.playerShield,
              ),
              JahatNumeral.persian(
                shieldPoints,
                style: const TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  color: JahatWorldColors.playerShield,
                  height: 1.0,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
