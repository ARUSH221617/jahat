import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

/// Shared spacing, zoom, and position calculations for the roadmap canvas and
/// chapter auto-scroll (`T047`).
class RoadmapLayoutConstants {
  const RoadmapLayoutConstants._();

  static const double nodeSpacingX = 100.0;
  static const double horizontalPadding = 100.0;
  static const double minTotalWidthPadding = 180.0;
  static const double waveAmplitude = 25.0;

  /// Natural aspect ratio of the biome terrain art (e.g. valley.png 1659x948).
  static const double biomeAspectRatio = 1659 / 948;

  /// Canvas is always as wide as needed for the biome ratio to fill the viewport.
  static double computeCanvasWidth(
    double viewportWidth,
    double viewportHeight,
    int nodeCount, {
    double zoom = 1.0,
  }) {
    return math.max(
      computeTotalWidth(viewportWidth, nodeCount, zoom: zoom),
      viewportHeight * biomeAspectRatio,
    );
  }

  static double computeCanvasHeight(double canvasWidth) =>
      canvasWidth / biomeAspectRatio;

  static double resolveZoom(Map<String, dynamic>? canvasConfig) {
    final raw = canvasConfig?['zoom'];
    final zoom = raw is num ? raw.toDouble() : 1.0;
    return zoom.clamp(0.6, 1.5);
  }

  static double resolvePanX(Map<String, dynamic>? canvasConfig) {
    final raw = canvasConfig?['panX'];
    return raw is num ? raw.toDouble() : 0.0;
  }

  static double computeTotalWidth(
    double viewportWidth,
    int nodeCount, {
    double zoom = 1.0,
  }) {
    return math.max(
      viewportWidth * 1.35,
      (minTotalWidthPadding + nodeCount * nodeSpacingX) * zoom,
    );
  }

  static List<Offset> computeNodePositions({
    required int nodeCount,
    required double totalWidth,
    required double baselineY,
    required bool isRtl,
    double zoom = 1.0,
  }) {
    final step = nodeSpacingX * zoom;
    final positions = <Offset>[];
    for (int i = 0; i < nodeCount; i++) {
      final offset = horizontalPadding + (i * step);
      final x = isRtl ? (totalWidth - offset) : offset;
      final y = baselineY + waveAmplitude * (i % 2 == 0 ? 0.75 : -0.75);
      positions.add(Offset(x, y));
    }
    return positions;
  }

  static double computeChapterScrollTargetX({
    required int targetNodeIndex,
    required double totalWidth,
    required double viewportWidth,
    required bool isRtl,
    double zoom = 1.0,
    double panX = 0.0,
  }) {
    final step = nodeSpacingX * zoom;
    final rawX = isRtl
        ? (totalWidth -
              horizontalPadding -
              (targetNodeIndex * step) -
              (viewportWidth * 0.4))
        : (horizontalPadding +
              (targetNodeIndex * step) -
              (viewportWidth * 0.4));
    return rawX + panX;
  }
}
