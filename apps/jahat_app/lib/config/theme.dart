import 'package:flutter/material.dart';

/// A class that defines the color scheme, typography, and elevation styles
/// for the Material 3 theme of the application.
class M3Theme {
  // Primary Colors (Blue, Red, Yellow)
  /// The main surface color for backgrounds.
  static const Color surface = Color(0xFFFEFBFF);

  /// A variant of the surface color, used for elements that need to stand out.
  static const Color surfaceContainerHighest = Color(0xFFE7E0EC);

  /// A container color that sits on top of the surface.
  static const Color surfaceContainer = Color(0xFFF5F5F5);

  // Blue (Primary)
  /// The primary color of the application, used for major UI elements.
  static const Color primary = Color(0xFF1976D2);

  /// A container color for primary-colored elements.
  static const Color primaryContainer = Color(0xFFE3F2FD);

  /// A color for text and icons that appear on top of the primary color.
  static const Color onPrimary = Colors.white;

  // Red (Error/Important)
  /// The color used to indicate errors.
  static const Color error = Color(0xFFD32F2F);

  /// A container color for error messages.
  static const Color errorContainer = Color(0xFFFFEBEE);

  // Yellow (Warning/Highlight)
  /// The color used for warnings or to highlight important information.
  static const Color warning = Color(0xFFF9A825);

  /// A container color for warning messages.
  static const Color warningContainer = Color(0xFFFFF9C4);

  // Green (Success)
  /// The color used to indicate a successful operation.
  static const Color success = Color(0xFF2E7D32);

  /// A container color for success messages.
  static const Color successContainer = Color(0xFFE8F5E9);

  // Info (Blue variant - using primary colors as info)
  /// The color used for informational messages.
  static const Color info = Color(0xFF0288D1);

  /// A container color for informational messages.
  static const Color infoContainer = Color(0xFFE1F5FE);

  // Neutral
  /// A color for text and icons that appear on top of the surface color.
  static const Color onSurface = Color(0xFF1C1B1F);

  /// A variant color for text and icons on the surface.
  static const Color onSurfaceVariant = Color(0xFF49454F);

  /// The color for outlines and dividers.
  static const Color outline = Color(0xFF79747E);

  /// A variant color for outlines.
  static const Color outlineVariant = Color(0xFFCAC4D0);

  // Elevation (Material 3)
  /// A list of box shadows representing the first level of elevation.
  static final List<BoxShadow> elevation1 = [
    BoxShadow(
      color: Colors.black.withAlpha(13),
      blurRadius: 2,
      offset: const Offset(0, 1),
    ),
  ];

  /// A list of box shadows representing the second level of elevation.
  static final List<BoxShadow> elevation2 = [
    BoxShadow(
      color: Colors.black.withAlpha(20),
      blurRadius: 4,
      offset: const Offset(0, 2),
    ),
  ];

  // Typography
  /// The text style for medium headlines.
  static const TextStyle headlineMedium = TextStyle(
    fontSize: 28,
    fontWeight: FontWeight.w400,
    color: onSurface,
    height: 1.2,
  );

  /// The text style for large titles.
  static const TextStyle titleLarge = TextStyle(
    fontSize: 22,
    fontWeight: FontWeight.w400,
    color: onSurface,
  );

  /// The text style for medium titles.
  static const TextStyle titleMedium = TextStyle(
    fontSize: 16,
    fontWeight: FontWeight.w500,
    color: onSurface,
    letterSpacing: 0.15,
  );

  /// The text style for large body text.
  static const TextStyle bodyLarge = TextStyle(
    fontSize: 16,
    fontWeight: FontWeight.w400,
    color: onSurface,
  );

  /// The text style for medium body text.
  static const TextStyle bodyMedium = TextStyle(
    fontSize: 14,
    fontWeight: FontWeight.w400,
    color: onSurfaceVariant,
  );

  /// The text style for large labels.
  static const TextStyle labelLarge = TextStyle(
    fontSize: 14,
    fontWeight: FontWeight.w500,
    color: onSurface,
    letterSpacing: 0.1,
  );

  /// The text style for small labels.
  static const TextStyle labelSmall = TextStyle(
    fontSize: 11,
    fontWeight: FontWeight.w500,
    color: onSurfaceVariant,
    letterSpacing: 0.5,
  );
}

/// The main theme data for the application, configured with Material 3 styles.
final ThemeData lightTheme = ThemeData(
  // Color Scheme
  colorScheme: ColorScheme(
    brightness: Brightness.light, // Assuming light theme
    primary: M3Theme.primary,
    onPrimary: M3Theme.onPrimary,
    primaryContainer: M3Theme.primaryContainer,
    onPrimaryContainer:
        M3Theme.onSurface, // Assuming onSurface for onPrimaryContainer
    secondary: M3Theme.onSurfaceVariant, // This is a guess, needs verification
    onSecondary: M3Theme.onSurface, // This is a guess, needs verification
    secondaryContainer:
        M3Theme.surfaceContainerHighest, // This is a guess, needs verification
    onSecondaryContainer:
        M3Theme.onSurfaceVariant, // This is a guess, needs verification
    tertiary: M3Theme.outline, // This is a guess, needs verification
    onTertiary: M3Theme.onSurface, // This is a guess, needs verification
    tertiaryContainer:
        M3Theme.surfaceContainer, // This is a guess, needs verification
    onTertiaryContainer:
        M3Theme.onSurfaceVariant, // This is a guess, needs verification
    error: M3Theme.error,
    onError: M3Theme.onPrimary, // Assuming onPrimary for onError
    errorContainer: M3Theme.errorContainer,
    onErrorContainer: M3Theme.onSurface,
    surface: M3Theme.surface,
    onSurface: M3Theme.onSurface,
    surfaceContainerHighest: M3Theme.surfaceContainerHighest,
    onSurfaceVariant: M3Theme.onSurfaceVariant,
    outline: M3Theme.outline,
    outlineVariant: M3Theme.outlineVariant,
    shadow: Colors.black.withAlpha(26), // Default shadow color
    // Custom properties for warning are not directly part of ColorScheme.
    // If M3Theme.warning is used directly, it will be handled in widget refactoring.
  ),

  // Text Theme
  textTheme: const TextTheme(
    headlineMedium: M3Theme.headlineMedium,
    titleLarge: M3Theme.titleLarge,
    titleMedium: M3Theme.titleMedium,
    bodyLarge: M3Theme.bodyLarge,
    bodyMedium: M3Theme.bodyMedium,
    labelLarge: M3Theme.labelLarge,
    labelSmall: M3Theme.labelSmall,
  ),

  // AppBar Theme
  appBarTheme: AppBarTheme(
    backgroundColor: M3Theme.primary,
    foregroundColor: M3Theme.onPrimary,
    elevation: 2.0, // Corresponds to elevation2
    shadowColor: Colors.black.withAlpha(20), // Derived from elevation2
  ),

  // Card Theme
  cardTheme: CardThemeData(
    elevation: 2.0, // Corresponds to elevation2
    shadowColor: Colors.black.withAlpha(20), // Derived from elevation2
    surfaceTintColor: M3Theme.surface,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(
        12.0,
      ), // Default border radius for cards
    ),
  ),

  // ElevatedButton Theme
  elevatedButtonTheme: ElevatedButtonThemeData(
    style: ElevatedButton.styleFrom(
      backgroundColor: M3Theme.primary,
      foregroundColor: M3Theme.onPrimary,
      elevation: 2.0, // Corresponds to elevation2
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(
          8.0,
        ), // Default border radius for buttons
      ),
    ),
  ),

  // OutlinedButton Theme
  outlinedButtonTheme: OutlinedButtonThemeData(
    style: OutlinedButton.styleFrom(
      side: const BorderSide(color: M3Theme.outline),
      foregroundColor: M3Theme.primary,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(
          8.0,
        ), // Default border radius for buttons
      ),
    ),
  ),

  // Input Decoration Theme
  inputDecorationTheme: InputDecorationTheme(
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(8.0),
      borderSide: BorderSide(color: M3Theme.outlineVariant),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(8.0),
      borderSide: BorderSide(color: M3Theme.outline),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(8.0),
      borderSide: BorderSide(color: M3Theme.primary, width: 2.0),
    ),
    labelStyle: M3Theme.bodyMedium,
    hintStyle: M3Theme.bodyMedium.copyWith(color: M3Theme.onSurfaceVariant),
    contentPadding: EdgeInsets.symmetric(
      horizontal: 12.0,
      vertical: 12.0,
    ),
  ),

  // FloatingActionButton Theme
  floatingActionButtonTheme: FloatingActionButtonThemeData(
    backgroundColor: M3Theme.primary,
    foregroundColor: M3Theme.onPrimary,
  ),

  // BottomNavigationBar Theme
  bottomNavigationBarTheme: BottomNavigationBarThemeData(
    backgroundColor: M3Theme.surface,
    selectedItemColor: M3Theme.primary,
    unselectedItemColor: M3Theme.onSurfaceVariant,
  ),

  // Dialog Theme
  dialogTheme: DialogThemeData(
    backgroundColor: M3Theme.surface,
    elevation: 2.0, // Corresponds to elevation2
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12.0)),
  ),

  // ScaffoldBackgroundColor
  scaffoldBackgroundColor: M3Theme.surface,

  // Use Material 3
  useMaterial3: true,
);

final ThemeData darkTheme = ThemeData(
  brightness: Brightness.dark,
  // Color Scheme
  colorScheme: ColorScheme(
    brightness: Brightness.dark,
    primary: Color(0xFF90CAF9), // Light Blue for dark mode
    onPrimary: Color(0xFF00325B), // Dark text on light primary
    primaryContainer: Color(0xFF004881), // Dark Blue container
    onPrimaryContainer: Color(0xFFD1E4FF), // Light text on container
    secondary: Color(0xFFCCC2DC),
    onSecondary: Color(0xFF332D41),
    secondaryContainer: Color(0xFF4A4458),
    onSecondaryContainer: Color(0xFFE8DEF8),
    tertiary: Color(0xFFEFB8C8),
    onTertiary: Color(0xFF492532),
    tertiaryContainer: Color(0xFF633B48),
    onTertiaryContainer: Color(0xFFFFD8E4),
    error: Color(0xFFF2B8B5),
    onError: Color(0xFF601410),
    errorContainer: Color(0xFF8C1D18),
    onErrorContainer: Color(0xFFF9DEDC),
    surface: const Color(0xFF1C1B1F),
    onSurface: const Color(0xFFE6E1E5),
    surfaceContainerHighest: const Color(0xFF49454F),
    onSurfaceVariant: const Color(0xFFCAC4D0),
    outline: const Color(0xFF938F99),
    outlineVariant: const Color(0xFF49454F),
    shadow: Colors.black.withAlpha(26),
  ),

  // Text Theme
  textTheme: TextTheme(
    headlineMedium: M3Theme.headlineMedium.copyWith(color: Color(0xFFE6E1E5)),
    titleLarge: M3Theme.titleLarge.copyWith(color: Color(0xFFE6E1E5)),
    titleMedium: M3Theme.titleMedium.copyWith(color: Color(0xFFE6E1E5)),
    bodyLarge: M3Theme.bodyLarge.copyWith(color: Color(0xFFE6E1E5)),
    bodyMedium: M3Theme.bodyMedium.copyWith(color: Color(0xFFCAC4D0)),
    labelLarge: M3Theme.labelLarge.copyWith(color: Color(0xFFE6E1E5)),
    labelSmall: M3Theme.labelSmall.copyWith(color: Color(0xFFCAC4D0)),
  ),

  // AppBar Theme
  appBarTheme: AppBarTheme(
    backgroundColor: const Color(0xFF1C1B1F),
    foregroundColor: const Color(0xFFE6E1E5),
    elevation: 2.0,
    shadowColor: Colors.black.withAlpha(20),
  ),

  // Card Theme
  cardTheme: CardThemeData(
    elevation: 2.0,
    shadowColor: Colors.black.withAlpha(20),
    surfaceTintColor: const Color(0xFF1C1B1F),
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(12.0),
    ),
  ),

  // ElevatedButton Theme
  elevatedButtonTheme: ElevatedButtonThemeData(
    style: ElevatedButton.styleFrom(
      backgroundColor: M3Theme.primary,
      foregroundColor: M3Theme.onPrimary,
      elevation: 2.0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8.0),
      ),
    ),
  ),

  // OutlinedButton Theme
  outlinedButtonTheme: OutlinedButtonThemeData(
    style: OutlinedButton.styleFrom(
      side: const BorderSide(color: Color(0xFF938F99)),
      foregroundColor: M3Theme.primary,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8.0),
      ),
    ),
  ),

  // Input Decoration Theme
  inputDecorationTheme: InputDecorationTheme(
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(8.0),
      borderSide: BorderSide(color: const Color(0xFF49454F)),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(8.0),
      borderSide: BorderSide(color: const Color(0xFF938F99)),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(8.0),
      borderSide: BorderSide(color: M3Theme.primary, width: 2.0),
    ),
    labelStyle: M3Theme.bodyMedium.copyWith(color: const Color(0xFFCAC4D0)),
    hintStyle: M3Theme.bodyMedium.copyWith(color: const Color(0xFFCAC4D0)),
    contentPadding: EdgeInsets.symmetric(
      horizontal: 12.0,
      vertical: 12.0,
    ),
  ),

  // FloatingActionButton Theme
  floatingActionButtonTheme: FloatingActionButtonThemeData(
    backgroundColor: M3Theme.primary,
    foregroundColor: M3Theme.onPrimary,
  ),

  // BottomNavigationBar Theme
  bottomNavigationBarTheme: BottomNavigationBarThemeData(
    backgroundColor: const Color(0xFF1C1B1F),
    selectedItemColor: M3Theme.primary,
    unselectedItemColor: const Color(0xFFCAC4D0),
  ),

  // Dialog Theme
  dialogTheme: DialogThemeData(
    backgroundColor: const Color(0xFF1C1B1F),
    elevation: 2.0,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12.0)),
  ),

  // ScaffoldBackgroundColor
  scaffoldBackgroundColor: const Color(0xFF1C1B1F),

  // Use Material 3
  useMaterial3: true,
);
