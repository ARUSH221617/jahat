import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';

/// Design system typography tokens with Persian IRANSans / IRANYekan font pairings.
class AppTypography {
  static const TextStyle headlineLarge = TextStyle(
    fontFamily: 'IRANYekan',
    fontSize: 28,
    fontWeight: FontWeight.bold,
    color: JahatColors.foreground,
  );

  static const TextStyle headlineMedium = TextStyle(
    fontFamily: 'IRANYekan',
    fontSize: 24,
    fontWeight: FontWeight.w600,
    color: JahatColors.foreground,
    height: 1.25,
  );

  static const TextStyle titleLarge = TextStyle(
    fontFamily: 'IRANYekan',
    fontSize: 20,
    fontWeight: FontWeight.w600,
    color: JahatColors.foreground,
  );

  static const TextStyle titleMedium = TextStyle(
    fontFamily: 'IRANSans',
    fontSize: 16,
    fontWeight: FontWeight.w600,
    color: JahatColors.foreground,
  );

  static const TextStyle h3 = TextStyle(
    fontFamily: 'IRANYekan',
    fontSize: 16,
    fontWeight: FontWeight.bold,
    color: JahatColors.foreground,
  );

  static const TextStyle bodyLarge = TextStyle(
    fontFamily: 'IRANSans',
    fontSize: 15,
    fontWeight: FontWeight.w400,
    color: JahatColors.foreground,
    height: 1.5,
  );

  static const TextStyle bodyMedium = TextStyle(
    fontFamily: 'IRANSans',
    fontSize: 13.5,
    fontWeight: FontWeight.w400,
    color: JahatColors.mutedForeground,
    height: 1.45,
  );

  static const TextStyle bodySmall = TextStyle(
    fontFamily: 'IRANSans',
    fontSize: 12,
    fontWeight: FontWeight.w400,
    color: JahatColors.mutedForeground,
  );

  static const TextStyle labelLarge = TextStyle(
    fontFamily: 'IRANSans',
    fontSize: 13,
    fontWeight: FontWeight.w600,
    color: JahatColors.foreground,
  );

  static const TextStyle labelMedium = TextStyle(
    fontFamily: 'IRANSans',
    fontSize: 12,
    fontWeight: FontWeight.w500,
    color: JahatColors.foreground,
  );

  static const TextStyle labelSmall = TextStyle(
    fontFamily: 'IRANSans',
    fontSize: 11,
    fontWeight: FontWeight.w500,
    color: JahatColors.mutedForeground,
  );
}
