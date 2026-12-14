import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/mood_presets.dart';
import 'package:jahat/models/world/biome.dart';

double _relativeLuminance(Color c) {
  double channelLuminance(double value) {
    return value <= 0.04045
        ? value / 12.92
        : math.pow((value + 0.055) / 1.055, 2.4).toDouble();
  }

  final r = channelLuminance(c.r);
  final g = channelLuminance(c.g);
  final b = channelLuminance(c.b);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

double _contrastRatio(Color c1, Color c2) {
  final l1 = _relativeLuminance(c1);
  final l2 = _relativeLuminance(c2);
  final lighter = math.max(l1, l2);
  final darker = math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

void main() {
  group('WCAG 2.2 AA Contrast Assertions (§9.1)', () {
    test('Light mode surface contrast meets WCAG AA standards', () {
      // onSurface on surface (light) >= 4.5:1
      final ratioOnSurface = _contrastRatio(
        moodStudyLight.onSurface,
        moodStudyLight.surface,
      );
      expect(ratioOnSurface, greaterThanOrEqualTo(4.5));

      // onSurfaceMuted on surface (light) >= 4.5:1
      final ratioOnSurfaceMuted = _contrastRatio(
        moodStudyLight.onSurfaceMuted,
        moodStudyLight.surface,
      );
      expect(ratioOnSurfaceMuted, greaterThanOrEqualTo(4.5));

      // primaryForeground on primary >= 4.5:1
      final ratioPrimary = _contrastRatio(
        JahatColors.primaryForeground,
        JahatColors.primary,
      );
      expect(ratioPrimary, greaterThanOrEqualTo(4.5));

      // masteryCritical on surface >= 4.5:1
      final ratioCritical = _contrastRatio(
        JahatWorldColors.masteryCritical,
        moodStudyLight.surface,
      );
      expect(ratioCritical, greaterThanOrEqualTo(4.5));
    });

    test('Dark mode surface contrast meets WCAG AA standards', () {
      // onSurface on surface (dark) >= 4.5:1
      final ratioOnSurfaceDark = _contrastRatio(
        moodArenaDark.onSurface,
        moodArenaDark.surface,
      );
      expect(ratioOnSurfaceDark, greaterThanOrEqualTo(4.5));

      // onSurfaceMuted on surface (dark) >= 4.5:1
      final ratioOnSurfaceMutedDark = _contrastRatio(
        moodArenaDark.onSurfaceMuted,
        moodArenaDark.surface,
      );
      expect(ratioOnSurfaceMutedDark, greaterThanOrEqualTo(4.5));

      // glow on arena surface >= 3.0:1 (large text / HUD)
      final ratioGlow = _contrastRatio(
        moodArenaDark.glow,
        moodArenaDark.surface,
      );
      expect(ratioGlow, greaterThanOrEqualTo(3.0));
    });

    test('All biomes have ambientOpacity <= 0.14 to preserve contrast (§3.2 & §9.1)', () {
      for (final biome in Biome.values) {
        expect(
          biome.tintOpacity,
          lessThanOrEqualTo(0.14),
          reason:
              '${biome.name} ambient opacity exceeds 0.14 contrast safety limit',
        );
      }
    });
  });
}
