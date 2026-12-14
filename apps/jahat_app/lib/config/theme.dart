import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_typography.dart';
import 'package:jahat/config/theme/mood_presets.dart';

export 'package:jahat/config/theme/app_colors.dart';
export 'package:jahat/config/theme/app_dimensions.dart';
export 'package:jahat/config/theme/app_typography.dart';
export 'package:jahat/config/theme/jahat_mood.dart';
export 'package:jahat/config/theme/mood_presets.dart';

/// Legacy & Material 3 helper values, updated to align with JahatColors
class M3Theme {
  // Surface
  static const Color surface = JahatColors.background;
  static const Color surfaceContainerHighest = JahatColors.muted;
  static const Color surfaceContainer = JahatColors.card;

  // Blue / Primary
  static const Color primary = JahatColors.primary;
  static const Color primaryContainer = Color(0xFFE8EEFF);
  static const Color onPrimary = JahatColors.primaryForeground;

  // Error
  static const Color error = JahatColors.destructive;
  static const Color errorContainer = Color(0xFFFFEBEE);

  // Accent / Warning / Success
  static const Color warning = JahatColors.accent;
  static const Color warningContainer = Color(0xFFFFF9C4);
  static const Color success = JahatColors.nodeCompleted;
  static const Color successContainer = Color(0xFFE8F5E9);
  static const Color info = Color(0xFF0288D1);
  static const Color infoContainer = Color(0xFFE1F5FE);

  // Neutral
  static const Color onSurface = JahatColors.foreground;
  static const Color onSurfaceVariant = JahatColors.mutedForeground;
  static const Color outline = JahatColors.border;
  static const Color outlineVariant = Color(0xFFE2EDF2);

  // Elevations
  static final List<BoxShadow> elevation1 = [
    BoxShadow(
      color: Colors.black.withAlpha(10),
      blurRadius: 3,
      offset: const Offset(0, 1),
    ),
  ];

  static final List<BoxShadow> elevation2 = [
    BoxShadow(
      color: Colors.black.withAlpha(16),
      blurRadius: 8,
      offset: const Offset(0, 3),
    ),
  ];

  // Typography using IRANSans and IRANYekan
  static const TextStyle headlineMedium = TextStyle(
    fontFamily: 'IRANYekan',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 24,
    fontWeight: FontWeight.w600,
    color: onSurface,
    height: 1.25,
  );

  static const TextStyle titleLarge = TextStyle(
    fontFamily: 'IRANYekan',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 20,
    fontWeight: FontWeight.w600,
    color: onSurface,
  );

  static const TextStyle titleMedium = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 16,
    fontWeight: FontWeight.w600,
    color: onSurface,
  );

  static const TextStyle bodyLarge = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 15,
    fontWeight: FontWeight.w400,
    color: onSurface,
    height: 1.5,
  );

  static const TextStyle bodyMedium = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 13.5,
    fontWeight: FontWeight.w400,
    color: onSurfaceVariant,
    height: 1.45,
  );

  static const TextStyle labelLarge = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 13,
    fontWeight: FontWeight.w600,
    color: onSurface,
  );

  static const TextStyle labelSmall = TextStyle(
    fontFamily: 'IRANSans',
    fontFamilyFallback: jahatEmojiFontFallback,
    fontSize: 11,
    fontWeight: FontWeight.w500,
    color: onSurfaceVariant,
  );
}

/// The Light Theme for Jahat App (OKLCH light converted to sRGB)
final ThemeData lightTheme = ThemeData(
  useMaterial3: true,
  fontFamily: 'IRANSans',
  fontFamilyFallback: jahatEmojiFontFallback,
  brightness: Brightness.light,
  scaffoldBackgroundColor: JahatColors.background,
  colorScheme: const ColorScheme(
    brightness: Brightness.light,
    primary: JahatColors.primary,
    onPrimary: JahatColors.primaryForeground,
    primaryContainer: Color(0xFFE8EEFF),
    onPrimaryContainer: JahatColors.primary,
    secondary: JahatColors.secondary,
    onSecondary: JahatColors.secondaryForeground,
    secondaryContainer: JahatColors.muted,
    onSecondaryContainer: JahatColors.foreground,
    tertiary: JahatColors.accent,
    onTertiary: JahatColors.accentForeground,
    tertiaryContainer: Color(0xFFFFF7D6),
    onTertiaryContainer: JahatColors.foreground,
    error: JahatColors.destructive,
    onError: Colors.white,
    errorContainer: Color(0xFFFFECEC),
    onErrorContainer: JahatColors.destructive,
    surface: JahatColors.card,
    onSurface: JahatColors.foreground,
    surfaceContainerHighest: JahatColors.muted,
    onSurfaceVariant: JahatColors.mutedForeground,
    outline: JahatColors.border,
    outlineVariant: Color(0xFFEBF2F5),
    shadow: Colors.black12,
  ),
  textTheme: const TextTheme(
    headlineLarge: TextStyle(
      fontFamily: 'IRANYekan',
      fontSize: 28,
      fontWeight: FontWeight.bold,
      color: JahatColors.foreground,
    ),
    headlineMedium: M3Theme.headlineMedium,
    titleLarge: M3Theme.titleLarge,
    titleMedium: M3Theme.titleMedium,
    bodyLarge: M3Theme.bodyLarge,
    bodyMedium: M3Theme.bodyMedium,
    labelLarge: M3Theme.labelLarge,
    labelSmall: M3Theme.labelSmall,
  ),
  appBarTheme: const AppBarTheme(
    backgroundColor: JahatColors.card,
    foregroundColor: JahatColors.foreground,
    elevation: 0,
    centerTitle: true,
    scrolledUnderElevation: 1,
    systemOverlayStyle: SystemUiOverlayStyle(
      statusBarColor: JahatColors.background,
      statusBarIconBrightness: Brightness.dark,
      statusBarBrightness: Brightness.light,
      systemNavigationBarColor: JahatColors.background,
      systemNavigationBarIconBrightness: Brightness.dark,
    ),
    titleTextStyle: TextStyle(
      fontFamily: 'IRANSans',
      fontSize: 17,
      fontWeight: FontWeight.bold,
      color: JahatColors.foreground,
    ),
  ),
  cardTheme: CardThemeData(
    color: JahatColors.card,
    elevation: 1.0,
    shadowColor: Colors.black.withAlpha(12),
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(JahatColors.radiusXl), // 14px
      side: const BorderSide(color: JahatColors.border, width: 0.75),
    ),
  ),
  elevatedButtonTheme: ElevatedButtonThemeData(
    style: ElevatedButton.styleFrom(
      backgroundColor: JahatColors.primary,
      foregroundColor: JahatColors.primaryForeground,
      elevation: 0,
      textStyle: const TextStyle(
        fontFamily: 'IRANSans',
        fontWeight: FontWeight.bold,
        fontSize: 14,
      ),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(JahatColors.radiusMd), // 8px
      ),
    ),
  ),
  outlinedButtonTheme: OutlinedButtonThemeData(
    style: OutlinedButton.styleFrom(
      side: const BorderSide(color: JahatColors.border, width: 1.2),
      foregroundColor: JahatColors.primary,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      ),
    ),
  ),
  inputDecorationTheme: InputDecorationTheme(
    filled: true,
    fillColor: JahatColors.card,
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      borderSide: const BorderSide(color: JahatColors.border),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      borderSide: const BorderSide(color: JahatColors.border),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      borderSide: const BorderSide(color: JahatColors.primary, width: 1.5),
    ),
    labelStyle: M3Theme.bodyMedium,
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
  ),
  floatingActionButtonTheme: const FloatingActionButtonThemeData(
    backgroundColor: JahatColors.primary,
    foregroundColor: JahatColors.primaryForeground,
    elevation: 3,
  ),
  bottomNavigationBarTheme: const BottomNavigationBarThemeData(
    backgroundColor: JahatColors.card,
    selectedItemColor: JahatColors.primary,
    unselectedItemColor: JahatColors.mutedForeground,
    type: BottomNavigationBarType.fixed,
  ),
  extensions: const [moodStudyLight],
);

/// The Dark Theme for Jahat App (OKLCH dark converted to sRGB)
final ThemeData darkTheme = ThemeData(
  useMaterial3: true,
  fontFamily: 'IRANSans',
  fontFamilyFallback: jahatEmojiFontFallback,
  brightness: Brightness.dark,
  scaffoldBackgroundColor: JahatColors.backgroundDark,
  colorScheme: const ColorScheme(
    brightness: Brightness.dark,
    primary: JahatColors.primaryDark,
    onPrimary: JahatColors.primaryForegroundDark,
    primaryContainer: Color(0xFF1E2866),
    onPrimaryContainer: Color(0xFFE2E7FF),
    secondary: JahatColors.secondaryDark,
    onSecondary: JahatColors.secondaryForegroundDark,
    secondaryContainer: JahatColors.mutedDark,
    onSecondaryContainer: JahatColors.foregroundDark,
    tertiary: JahatColors.accentDark,
    onTertiary: JahatColors.accentForegroundDark,
    tertiaryContainer: Color(0xFF423700),
    onTertiaryContainer: JahatColors.foregroundDark,
    error: JahatColors.destructiveDark,
    onError: Colors.white,
    errorContainer: Color(0xFF4A1010),
    onErrorContainer: Color(0xFFFFD1D1),
    surface: JahatColors.cardDark,
    onSurface: JahatColors.foregroundDark,
    surfaceContainerHighest: JahatColors.mutedDark,
    onSurfaceVariant: JahatColors.mutedForegroundDark,
    outline: JahatColors.borderDark,
    outlineVariant: Color(0xFF192A32),
    shadow: Colors.black54,
  ),
  textTheme: const TextTheme(
    headlineLarge: TextStyle(
      fontFamily: 'IRANYekan',
      fontSize: 28,
      fontWeight: FontWeight.bold,
      color: JahatColors.foregroundDark,
    ),
    headlineMedium: TextStyle(
      fontFamily: 'IRANYekan',
      fontSize: 24,
      fontWeight: FontWeight.w600,
      color: JahatColors.foregroundDark,
    ),
    titleLarge: TextStyle(
      fontFamily: 'IRANYekan',
      fontSize: 20,
      fontWeight: FontWeight.w600,
      color: JahatColors.foregroundDark,
    ),
    titleMedium: TextStyle(
      fontFamily: 'IRANSans',
      fontSize: 16,
      fontWeight: FontWeight.w600,
      color: JahatColors.foregroundDark,
    ),
    bodyLarge: TextStyle(
      fontFamily: 'IRANSans',
      fontSize: 15,
      fontWeight: FontWeight.w400,
      color: JahatColors.foregroundDark,
      height: 1.5,
    ),
    bodyMedium: TextStyle(
      fontFamily: 'IRANSans',
      fontSize: 13.5,
      fontWeight: FontWeight.w400,
      color: JahatColors.mutedForegroundDark,
      height: 1.45,
    ),
    labelLarge: TextStyle(
      fontFamily: 'IRANSans',
      fontSize: 13,
      fontWeight: FontWeight.w600,
      color: JahatColors.foregroundDark,
    ),
    labelSmall: TextStyle(
      fontFamily: 'IRANSans',
      fontSize: 11,
      fontWeight: FontWeight.w500,
      color: JahatColors.mutedForegroundDark,
    ),
  ),
  appBarTheme: const AppBarTheme(
    backgroundColor: JahatColors.cardDark,
    foregroundColor: JahatColors.foregroundDark,
    elevation: 0,
    centerTitle: true,
    scrolledUnderElevation: 1,
    systemOverlayStyle: SystemUiOverlayStyle(
      statusBarColor: JahatColors.backgroundDark,
      statusBarIconBrightness: Brightness.light,
      statusBarBrightness: Brightness.dark,
      systemNavigationBarColor: JahatColors.backgroundDark,
      systemNavigationBarIconBrightness: Brightness.light,
    ),
    titleTextStyle: TextStyle(
      fontFamily: 'IRANSans',
      fontSize: 17,
      fontWeight: FontWeight.bold,
      color: JahatColors.foregroundDark,
    ),
  ),
  cardTheme: CardThemeData(
    color: JahatColors.cardDark,
    elevation: 1.0,
    shadowColor: Colors.black.withAlpha(40),
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(JahatColors.radiusXl),
      side: const BorderSide(color: JahatColors.borderDark, width: 0.75),
    ),
  ),
  elevatedButtonTheme: ElevatedButtonThemeData(
    style: ElevatedButton.styleFrom(
      backgroundColor: JahatColors.primaryDark,
      foregroundColor: JahatColors.primaryForegroundDark,
      elevation: 0,
      textStyle: const TextStyle(
        fontFamily: 'IRANSans',
        fontWeight: FontWeight.bold,
        fontSize: 14,
      ),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      ),
    ),
  ),
  outlinedButtonTheme: OutlinedButtonThemeData(
    style: OutlinedButton.styleFrom(
      side: const BorderSide(color: JahatColors.borderDark, width: 1.2),
      foregroundColor: JahatColors.primaryDark,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      ),
    ),
  ),
  inputDecorationTheme: InputDecorationTheme(
    filled: true,
    fillColor: JahatColors.cardDark,
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      borderSide: const BorderSide(color: JahatColors.borderDark),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      borderSide: const BorderSide(color: JahatColors.borderDark),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      borderSide: const BorderSide(color: JahatColors.primaryDark, width: 1.5),
    ),
    labelStyle: TextStyle(
      fontFamily: 'IRANSans',
      fontSize: 13.5,
      color: JahatColors.mutedForegroundDark,
    ),
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
  ),
  floatingActionButtonTheme: const FloatingActionButtonThemeData(
    backgroundColor: JahatColors.primaryDark,
    foregroundColor: JahatColors.primaryForegroundDark,
    elevation: 3,
  ),
  bottomNavigationBarTheme: const BottomNavigationBarThemeData(
    backgroundColor: JahatColors.cardDark,
    selectedItemColor: JahatColors.primaryDark,
    unselectedItemColor: JahatColors.mutedForegroundDark,
    type: BottomNavigationBarType.fixed,
  ),
  extensions: const [moodStudyDark],
);
