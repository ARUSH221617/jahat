import 'package:material_ui/material_ui.dart';

/// Jahat Design System Color Tokens (aligned 1:1 with OKLCH in globals.css)
class JahatColors {
  // Light Palette
  static const Color background = Color(0xFFF8FDFE);
  static const Color foreground = Color(0xFF02141B);
  static const Color card = Color(0xFFFFFFFF);
  static const Color cardForeground = Color(0xFF02141B);
  static const Color primary = Color(0xFF2D38C8);
  static const Color primaryForeground = Color(0xFFF8FDFE);
  static const Color secondary = Color(0xFFFFFFFF);
  static const Color secondaryForeground = Color(0xFF02141B);
  static const Color muted = Color(0xFFE8F4F9);
  static const Color mutedForeground = Color(0xFF516770);
  static const Color accent = Color(0xFFFFCB00); // Brand Gold
  static const Color accentForeground = Color(0xFF02141B);
  static const Color destructive = Color(0xFFC53637);
  static const Color border = Color(0xFFD7E4E9);

  // Dark Palette
  static const Color backgroundDark = Color(0xFF01070B);
  static const Color foregroundDark = Color(0xFFF5F9FB);
  static const Color cardDark = Color(0xFF101D22);
  static const Color cardForegroundDark = Color(0xFFF5F9FB);
  static const Color primaryDark = Color(0xFF4B64D9);
  static const Color primaryForegroundDark = Color(0xFF01070B);
  static const Color secondaryDark = Color(0xFFFFFFFF);
  static const Color secondaryForegroundDark = Color(0xFF01070B);
  static const Color mutedDark = Color(0xFF071318);
  static const Color mutedForegroundDark = Color(0xFF839298);
  static const Color accentDark = Color(0xFFFFD95A);
  static const Color accentForegroundDark = Color(0xFF01070B);
  static const Color destructiveDark = Color(0xFFA12F2F);
  static const Color borderDark = Color(0xFF101D22);

  // Educational & Gamification semantic tokens
  static const Color nodeCompleted = Color(0xFF10B981); // Emerald
  static const Color nodeCompletedGlow = Color(0x3310B981);
  static const Color nodeActive = Color(0xFF2D38C8);
  static const Color nodeActiveGlow = Color(0x402D38C8);
  static const Color nodeLocked = Color(0xFF94A3B8);
  static const Color bossNode = Color(0xFF8B5CF6);
  static const Color bossNodeGlow = Color(0x558B5CF6);
  static const Color streakFlame = Color(0xFFF97316);
  static const Color gems = Color(0xFF06B6D4);
  static const Color coins = Color(0xFFFFB703);

  // Remedial & Mastery Level semantic tokens
  static const Color masteryMastered = Color(0xFF10B981); // Emerald / تسلط کامل
  static const Color masteryNeedsPractice = Color(
    0xFFF59E0B,
  ); // Amber / نیاز به تمرین
  static const Color masteryCriticalWeakness = Color(
    0xFFEF4444,
  ); // Red / نقطه ضعف بحرانی

  // Surface & Text Aliases
  static const Color surface = card;
  static const Color surfaceDark = cardDark;
  static const Color text = foreground;
  static const Color textDark = foregroundDark;
  static const Color textSecondary = mutedForeground;
  static const Color textSecondaryDark = mutedForegroundDark;

  // Radii Ladder (6/8/10/14px ladder from DESIGN-app.md)
  static const double radiusSm = 6.0;
  static const double radiusMd = 8.0;
  static const double radiusLg = 10.0;
  static const double radiusXl = 14.0;
  static const double radiusPill = 999.0;
}

/// Token extensions for the World & Arena moods (additive)
class JahatWorldColors {
  // Reward & Currency Tokens
  static const Color xp = Color(0xFFFFCB00);
  static const Color xpDark = Color(0xFFFFD95A);
  static const Color xpTrack = Color(0xFFE8F4F9);
  static const Color xpTrackDark = Color(0xFF071318);

  static const Color gem = Color(0xFF2D38C8);
  static const Color gemDark = Color(0xFF4B64D9);
  static const Color gemAlt = Color(0xFF7A5BD9);

  static const Color streak = Color(0xFFFF8A3D);
  static const Color streakCold = Color(0xFF516770);
  static const Color streakColdDark = Color(0xFF839298);

  static const Color starFilled = Color(0xFFFFCB00);
  static const Color starFilledDark = Color(0xFFFFD95A);
  static const Color starEmpty = Color(0xFFD7E4E9);
  static const Color starEmptyDark = Color(0xFF2A3A42);

  static const Color masteryCritical = Color(0xFFC53637);
  static const Color masteryCriticalDark = Color(0xFFA12F2F);
  static const Color masteryPractice = Color(0xFFFF8A3D);
  static const Color masteryCompetent = Color(0xFF2D38C8);
  static const Color masteryCompetentDark = Color(0xFF4B64D9);
  static const Color masteryMastered = Color(
    0xFF1F9D6B,
  ); // Scoped to mastery and pet-health

  // Arena Tokens
  static const Color bossHpStart = Color(0xFFC53637);
  static const Color bossHpEnd = Color(0xFFA12F2F);
  static const Color playerHp = Color(0xFF1F9D6B);
  static const Color playerShield = Color(0xFF4B9DD9);
  static const Color combo = Color(0xFFFFCB00);
  static const Color damageDealt = Color(0xFFFFD95A);
  static const Color damageTaken = Color(0xFFFF6B6B);
  static const Color arenaFloor = Color(0xFF0A1218);
  static const Color arenaVignette = Color(0xFF000000);
  static const Color vulnerable = Color(0xFFFF3D6E);
}

/// Token alias for JahatColors
typedef AppColors = JahatColors;
