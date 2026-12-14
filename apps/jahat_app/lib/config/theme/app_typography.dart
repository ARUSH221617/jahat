import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';

/// Cross-platform emoji font fallbacks so CanvasKit on Web does not render missing-glyph boxes.
const List<String> jahatEmojiFontFallback = [
  'Segoe UI Emoji',
  'Noto Color Emoji',
  'Apple Color Emoji',
  'sans-serif',
];

/// Design system typography tokens with Persian IRANSans / IRANYekan font pairings.
class AppTypography {
  static const TextStyle headlineLarge = TextStyle(
    fontFamily: 'IRANYekan',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 28,
    fontWeight: FontWeight.bold,
    color: JahatColors.foreground,
  );

  static const TextStyle headlineMedium = TextStyle(
    fontFamily: 'IRANYekan',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 24,
    fontWeight: FontWeight.w600,
    color: JahatColors.foreground,
    height: 1.25,
  );

  static const TextStyle titleLarge = TextStyle(
    fontFamily: 'IRANYekan',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 20,
    fontWeight: FontWeight.w600,
    color: JahatColors.foreground,
  );

  static const TextStyle titleMedium = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 16,
    fontWeight: FontWeight.w600,
    color: JahatColors.foreground,
  );

  static const TextStyle h3 = TextStyle(
    fontFamily: 'IRANYekan',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 16,
    fontWeight: FontWeight.bold,
    color: JahatColors.foreground,
  );

  static const TextStyle bodyLarge = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 15,
    fontWeight: FontWeight.w400,
    color: JahatColors.foreground,
    height: 1.5,
  );

  static const TextStyle bodyMedium = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 13.5,
    fontWeight: FontWeight.w400,
    color: JahatColors.mutedForeground,
    height: 1.45,
  );

  static const TextStyle bodySmall = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 12,
    fontWeight: FontWeight.w400,
    color: JahatColors.mutedForeground,
  );

  static const TextStyle labelLarge = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 13,
    fontWeight: FontWeight.w600,
    color: JahatColors.foreground,
  );

  static const TextStyle labelMedium = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 12,
    fontWeight: FontWeight.w500,
    color: JahatColors.foreground,
  );

  static const TextStyle labelSmall = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 11,
    fontWeight: FontWeight.w500,
    color: JahatColors.mutedForeground,
  );

  // World-Mood & Arena Typography Extensions
  static const TextStyle xpNumeral = TextStyle(
    fontFamily: 'IRANYekan',
    fontSize: 20,
    fontWeight: FontWeight.bold,
    height: 1.2,
    color: JahatColors.foreground,
  );

  static const TextStyle hudNumeral = TextStyle(
    fontFamily: 'IRANYekan',
    fontSize: 36,
    fontWeight: FontWeight.w900,
    height: 1.0,
    color: JahatColors.foreground,
  );

  static const TextStyle biomeTitle = TextStyle(
    fontFamily: 'IRANYekan',
    fontSize: 24,
    fontWeight: FontWeight.bold,
    height: 1.4,
    color: JahatColors.foreground,
  );

  static const TextStyle nodeLabel = TextStyle(
    fontFamily: 'IRANSans',
    fontSize: 12,
    fontWeight: FontWeight.w500,
    height: 1.5,
    color: JahatColors.foreground,
  );

  static const TextStyle petStatLabel = TextStyle(
    fontFamily: 'IRANSans',
    fontSize: 11,
    fontWeight: FontWeight.w400,
    height: 1.6,
    color: JahatColors.mutedForeground,
  );

  static const TextStyle codeMono = TextStyle(
    fontFamily: 'monospace',
    fontSize: 13,
    fontWeight: FontWeight.w400,
    height: 1.5,
    color: JahatColors.foreground,
  );
}
