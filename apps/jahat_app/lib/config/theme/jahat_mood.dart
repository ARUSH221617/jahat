import 'package:material_ui/material_ui.dart';

enum JahatMood { study, arena, world }

enum JahatElevation {
  /// Flat: borders carry hierarchy. Used by `study`.
  hairline,

  /// Emissive: glow + soft ambient shadow. Used by `arena`.
  emissive,

  /// Tactile: chunky 2-layer shadow, toy-like. Used by `world`.
  tactile,
}

@immutable
class JahatMoodTheme extends ThemeExtension<JahatMoodTheme> {
  final JahatMood mood;

  /// Base surface for this mood.
  final Color surface;
  final Color surfaceElevated;
  final Color surfaceSunken;

  /// Text on surface.
  final Color onSurface;
  final Color onSurfaceMuted;

  /// The single "emitting light" color for this mood.
  final Color glow;
  final Color glowSoft;

  /// Hairline / border.
  final Color outline;

  /// Ambient tint applied to the world layer (biome).
  final Color ambient;
  final double ambientOpacity; // 0.0 – 0.14, never higher

  /// Elevation strategy for this mood.
  final JahatElevation elevation;

  /// Motion budget multiplier. 1.0 = full, 0.4 = restrained.
  final double motionScale;

  const JahatMoodTheme({
    required this.mood,
    required this.surface,
    required this.surfaceElevated,
    required this.surfaceSunken,
    required this.onSurface,
    required this.onSurfaceMuted,
    required this.glow,
    required this.glowSoft,
    required this.outline,
    required this.ambient,
    required this.ambientOpacity,
    required this.elevation,
    required this.motionScale,
  });

  @override
  JahatMoodTheme copyWith({
    JahatMood? mood,
    Color? surface,
    Color? surfaceElevated,
    Color? surfaceSunken,
    Color? onSurface,
    Color? onSurfaceMuted,
    Color? glow,
    Color? glowSoft,
    Color? outline,
    Color? ambient,
    double? ambientOpacity,
    JahatElevation? elevation,
    double? motionScale,
  }) {
    return JahatMoodTheme(
      mood: mood ?? this.mood,
      surface: surface ?? this.surface,
      surfaceElevated: surfaceElevated ?? this.surfaceElevated,
      surfaceSunken: surfaceSunken ?? this.surfaceSunken,
      onSurface: onSurface ?? this.onSurface,
      onSurfaceMuted: onSurfaceMuted ?? this.onSurfaceMuted,
      glow: glow ?? this.glow,
      glowSoft: glowSoft ?? this.glowSoft,
      outline: outline ?? this.outline,
      ambient: ambient ?? this.ambient,
      ambientOpacity: ambientOpacity ?? this.ambientOpacity,
      elevation: elevation ?? this.elevation,
      motionScale: motionScale ?? this.motionScale,
    );
  }

  @override
  JahatMoodTheme lerp(ThemeExtension<JahatMoodTheme>? other, double t) {
    if (other is! JahatMoodTheme) return this;

    return JahatMoodTheme(
      mood: t < 0.5 ? mood : other.mood,
      surface: Color.lerp(surface, other.surface, t) ?? surface,
      surfaceElevated:
          Color.lerp(surfaceElevated, other.surfaceElevated, t) ??
          surfaceElevated,
      surfaceSunken:
          Color.lerp(surfaceSunken, other.surfaceSunken, t) ?? surfaceSunken,
      onSurface: Color.lerp(onSurface, other.onSurface, t) ?? onSurface,
      onSurfaceMuted:
          Color.lerp(onSurfaceMuted, other.onSurfaceMuted, t) ?? onSurfaceMuted,
      glow: Color.lerp(glow, other.glow, t) ?? glow,
      glowSoft: Color.lerp(glowSoft, other.glowSoft, t) ?? glowSoft,
      outline: Color.lerp(outline, other.outline, t) ?? outline,
      ambient: Color.lerp(ambient, other.ambient, t) ?? ambient,
      ambientOpacity:
          (ambientOpacity + (other.ambientOpacity - ambientOpacity) * t).clamp(
            0.0,
            0.14,
          ),
      elevation: t < 0.5 ? elevation : other.elevation,
      motionScale: motionScale + (other.motionScale - motionScale) * t,
    );
  }
}
