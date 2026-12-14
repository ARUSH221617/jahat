import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

const moodStudyLight = JahatMoodTheme(
  mood: JahatMood.study,
  surface: JahatColors.background, // #F8FDFE
  surfaceElevated: JahatColors.card, // #FFFFFF
  surfaceSunken: JahatColors.muted, // #E8F4F9
  onSurface: JahatColors.foreground, // #02141B
  onSurfaceMuted: JahatColors.mutedForeground, // #516770
  glow: JahatColors.accent, // #FFCB00
  glowSoft: Color(0x1FFFCB00),
  outline: JahatColors.border, // #D7E4E9
  ambient: JahatColors.primary,
  ambientOpacity: 0.00, // study = no ambience
  elevation: JahatElevation.hairline,
  motionScale: 0.55,
);

const moodStudyDark = JahatMoodTheme(
  mood: JahatMood.study,
  surface: JahatColors.backgroundDark,
  surfaceElevated: JahatColors.cardDark,
  surfaceSunken: JahatColors.mutedDark,
  onSurface: JahatColors.foregroundDark,
  onSurfaceMuted: JahatColors.mutedForegroundDark,
  glow: JahatColors.accentDark,
  glowSoft: Color(0x2EFFD95A),
  outline: JahatColors.borderDark,
  ambient: JahatColors.primaryDark,
  ambientOpacity: 0.00,
  elevation: JahatElevation.hairline,
  motionScale: 0.55,
);

const moodArenaLight = JahatMoodTheme(
  mood: JahatMood.arena,
  surface: JahatColors.background,
  surfaceElevated: JahatColors.card,
  surfaceSunken: JahatColors.muted,
  onSurface: JahatColors.foreground,
  onSurfaceMuted: JahatColors.mutedForeground,
  glow: JahatColors.accent,
  glowSoft: Color(0x25FFCB00),
  outline: JahatColors.border,
  ambient: JahatColors.primary,
  ambientOpacity: 0.06,
  elevation: JahatElevation.emissive,
  motionScale: 1.00,
);

const moodArenaDark = JahatMoodTheme(
  mood: JahatMood.arena,
  surface: JahatColors.backgroundDark, // #01070B
  surfaceElevated: JahatColors.cardDark, // #101D22
  surfaceSunken: Color(0xFF000407),
  onSurface: JahatColors.foregroundDark, // #F5F9FB
  onSurfaceMuted: JahatColors.mutedForegroundDark, // #839298
  glow: JahatColors.accentDark, // #FFD95A
  glowSoft: Color(0x2EFFD95A),
  outline: Color(0x1AFFFFFF),
  ambient: Color(0xFF2D38C8),
  ambientOpacity: 0.08,
  elevation: JahatElevation.emissive,
  motionScale: 1.00,
);

const moodWorldLight = JahatMoodTheme(
  mood: JahatMood.world,
  surface: JahatColors.background,
  surfaceElevated: JahatColors.card,
  surfaceSunken: JahatColors.muted,
  onSurface: JahatColors.foreground,
  onSurfaceMuted: JahatColors.mutedForeground,
  glow: JahatColors.accent,
  glowSoft: Color(0x33FFCB00),
  outline: JahatColors.border,
  ambient: JahatColors.primary,
  ambientOpacity: 0.06, // biome tint overrides per unit
  elevation: JahatElevation.tactile,
  motionScale: 1.00,
);

const moodWorldDark = JahatMoodTheme(
  mood: JahatMood.world,
  surface: JahatColors.backgroundDark,
  surfaceElevated: JahatColors.cardDark,
  surfaceSunken: JahatColors.mutedDark,
  onSurface: JahatColors.foregroundDark,
  onSurfaceMuted: JahatColors.mutedForegroundDark,
  glow: JahatColors.accentDark,
  glowSoft: Color(0x33FFD95A),
  outline: JahatColors.borderDark,
  ambient: JahatColors.primaryDark,
  ambientOpacity: 0.08,
  elevation: JahatElevation.tactile,
  motionScale: 1.00,
);
