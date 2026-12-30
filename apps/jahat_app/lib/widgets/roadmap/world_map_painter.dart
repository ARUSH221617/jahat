import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:jahat/models/world/biome.dart';
import 'package:jahat/services/world/terrain_cache.dart';

class WorldMapPainter extends CustomPainter {
  final List<Offset> nodePositions;
  final List<NodeProgressStatus> nodeStatuses;
  final Biome biome;
  final Biome? previousBiome;
  final ui.Image? customTerrainImage;
  final ui.Image? previousCustomTerrainImage;
  final Color? customTintColor;
  final double? customTintOpacity;
  final double transitionProgress;
  final double scrollOffset;
  final Size? viewportSize;
  final Offset bgOffset;
  final bool isDark;
  final bool isRtl;
  final JahatMoodTheme? moodTheme;

  // Hoisted reusable Paint objects per performance contract (§6)
  static final Paint _skyPaint = Paint();
  static final Paint _terrainPaint = Paint()
    ..filterQuality = FilterQuality.medium;
  static final Paint _fallbackPaint = Paint()..style = PaintingStyle.fill;
  static final Paint _tintPaint = Paint()..style = PaintingStyle.fill;
  static final Paint _trackPaint = Paint()
    ..style = PaintingStyle.stroke
    ..strokeWidth = 6.0
    ..strokeCap = StrokeCap.round;
  static final Paint _pathPaint = Paint()
    ..style = PaintingStyle.stroke
    ..strokeWidth = 4.0
    ..strokeCap = StrokeCap.round;

  WorldMapPainter({
    this.nodePositions = const [],
    this.nodeStatuses = const [],
    this.biome = Biome.valley,
    this.previousBiome,
    this.customTerrainImage,
    this.previousCustomTerrainImage,
    this.customTintColor,
    this.customTintOpacity,
    this.transitionProgress = 1.0,
    this.scrollOffset = 0.0,
    this.viewportSize,
    this.bgOffset = Offset.zero,
    this.isDark = false,
    this.isRtl = true,
    this.moodTheme,
    double? pulseValue,
  });

  @override
  void paint(Canvas canvas, Size size) {
    // 1. Sky Gradient Layer
    _paintSkyGradient(canvas, size);

    // 2. Terrain Biome Texture Layer
    _paintTerrain(canvas, size);

    // 3. Ambient Mood Tint Layer (capped at <= 0.14)
    _paintTint(canvas, size);

    // 4. Bezier Node Path Layer
    _paintPath(canvas, size);
  }

  void _paintSkyGradient(Canvas canvas, Size size) {
    final surfaceColor =
        moodTheme?.surface ??
        (isDark ? JahatColors.backgroundDark : JahatColors.background);
    final sunkenColor =
        moodTheme?.surfaceSunken ??
        (isDark ? JahatColors.mutedDark : JahatColors.muted);

    _skyPaint.shader = ui.Gradient.linear(Offset.zero, Offset(0, size.height), [
      surfaceColor,
      sunkenColor,
    ]);
    canvas.drawRect(Rect.fromLTWH(0, 0, size.width, size.height), _skyPaint);
  }

  void _paintImageTile(
    Canvas canvas,
    Size size,
    ui.Image? image,
    double offsetX, {
    Biome? assetBiome,
  }) {
    if (image == null) {
      // Fallback (§8): paint flat surfaceSunken rect
      _fallbackPaint.color =
          moodTheme?.surfaceSunken ??
          (isDark ? JahatColors.mutedDark : JahatColors.muted);
      canvas.drawRect(
        Rect.fromLTWH(0, 0, size.width, size.height),
        _fallbackPaint,
      );
      return;
    }

    final double srcTrim = image.width > 2 ? 0.5 : 0.0;
    final double sourceWidth = image.width - (srcTrim * 2);
    // The bundled textures have different amounts of padding below the ground.
    final double sourceHeight =
        image.height *
        switch (assetBiome) {
          Biome.valley => 816 / 948,
          Biome.coast => 748 / 948,
          Biome.desert => 787 / 1061,
          Biome.ruins => 806 / 948,
          Biome.citadel => 849 / 1060,
          Biome.highland || null => 1.0,
        };
    final viewport = viewportSize ?? size;
    final bottom = viewport.height + math.max(0.0, bgOffset.dy);
    final double coverScale = math.max(
      viewport.width / sourceWidth,
      viewport.height / sourceHeight,
    );
    const double terrainZoom = 1.15;
    final double scale = math.max(
      coverScale * terrainZoom,
      bottom / sourceHeight,
    );
    final double terrainH = sourceHeight * scale;
    final double tileW = sourceWidth * scale;

    final double dirMult = isRtl ? -1.0 : 1.0;
    final double rawShift = (scrollOffset * dirMult) + offsetX - bgOffset.dx;
    final double shift = tileW > 0 ? ((rawShift % tileW) + tileW) % tileW : 0.0;
    final int tilesNeeded = tileW > 0 ? (size.width / tileW).ceil() + 2 : 1;

    final double dstY = bottom - terrainH;
    final src = Rect.fromLTWH(srcTrim, 0, sourceWidth, sourceHeight);

    for (int i = -1; i < tilesNeeded; i++) {
      final double dx = ((i * tileW) - shift).floorToDouble();
      final double dstW = tileW.ceilToDouble() + 1.0;
      final dst = Rect.fromLTWH(dx, dstY, dstW, terrainH);
      canvas.drawImageRect(image, src, dst, _terrainPaint);
    }
  }

  void _paintTerrain(Canvas canvas, Size size) {
    if (moodTheme?.mood == JahatMood.arena) {
      // Absent in arena mood (§7)
      return;
    }

    final ui.Image? activeImage = customTerrainImage ?? TerrainCache.get(biome);
    final bool hasPrevious =
        previousCustomTerrainImage != null || previousBiome != null;

    if (hasPrevious && transitionProgress < 1.0) {
      final ui.Image? outgoingImage =
          previousCustomTerrainImage ??
          (previousBiome != null ? TerrainCache.get(previousBiome!) : null);

      // Slide incoming biome over 400ms per §5
      final double curvedT = Curves.easeInOutCubic.transform(
        transitionProgress,
      );
      final double slideDistance = size.width * (isRtl ? -1.0 : 1.0);
      final double outgoingOffset = -curvedT * slideDistance;
      final double incomingOffset = (1.0 - curvedT) * slideDistance;

      // Draw outgoing held tile
      _paintImageTile(
        canvas,
        size,
        outgoingImage,
        outgoingOffset,
        assetBiome: previousCustomTerrainImage == null ? previousBiome : null,
      );

      // Draw incoming sliding tile
      canvas.save();
      canvas.clipRect(Rect.fromLTWH(0, 0, size.width, size.height));
      _paintImageTile(
        canvas,
        size,
        activeImage,
        incomingOffset,
        assetBiome: customTerrainImage == null ? biome : null,
      );
      canvas.restore();
    } else {
      _paintImageTile(
        canvas,
        size,
        activeImage,
        0.0,
        assetBiome: customTerrainImage == null ? biome : null,
      );
    }
  }

  void _paintTint(Canvas canvas, Size size) {
    Color effectiveTint = customTintColor ?? biome.tint;
    double effectiveOpacity = customTintOpacity ?? biome.tintOpacity;

    if (previousBiome != null && transitionProgress < 1.0) {
      final double t = transitionProgress.clamp(0.0, 1.0);
      effectiveTint =
          Color.lerp(previousBiome!.tint, effectiveTint, t) ?? effectiveTint;
      effectiveOpacity =
          ui.lerpDouble(previousBiome!.tintOpacity, effectiveOpacity, t) ??
          effectiveOpacity;
    } else if (customTintColor == null &&
        customTintOpacity == null &&
        moodTheme != null &&
        moodTheme!.ambientOpacity > 0) {
      effectiveTint = moodTheme!.ambient;
      effectiveOpacity = moodTheme!.ambientOpacity;
    }

    // Hard rule (§3.2): ambientOpacity must never exceed 0.14
    final double cappedOpacity = effectiveOpacity.clamp(0.0, 0.14);
    if (cappedOpacity <= 0) return;

    _tintPaint.color = effectiveTint.withValues(alpha: cappedOpacity);
    canvas.drawRect(Rect.fromLTWH(0, 0, size.width, size.height), _tintPaint);
  }

  void _paintPath(Canvas canvas, Size size) {
    if (nodePositions.isEmpty) return;

    final path = Path();
    path.moveTo(nodePositions.first.dx, nodePositions.first.dy);

    for (int i = 0; i < nodePositions.length - 1; i++) {
      final p1 = nodePositions[i];
      final p2 = nodePositions[i + 1];

      final controlPoint1 = Offset(p1.dx + (p2.dx - p1.dx) / 2, p1.dy);
      final controlPoint2 = Offset(p1.dx + (p2.dx - p1.dx) / 2, p2.dy);

      path.cubicTo(
        controlPoint1.dx,
        controlPoint1.dy,
        controlPoint2.dx,
        controlPoint2.dy,
        p2.dx,
        p2.dy,
      );
    }

    // Path track using theme border token (no raw Color literals per Step 11)
    _trackPaint.color =
        moodTheme?.outline ??
        (isDark ? JahatColors.borderDark : JahatColors.border);
    canvas.drawPath(path, _trackPaint);

    // Active/Completed Path highlight
    _pathPaint.color = JahatColors.primary.withValues(alpha: 0.6);

    final completedPath = Path();
    bool hasCompleted = false;
    for (int i = 0; i < nodePositions.length; i++) {
      if (nodeStatuses[i] == NodeProgressStatus.completed) {
        if (!hasCompleted) {
          completedPath.moveTo(nodePositions[i].dx, nodePositions[i].dy);
          hasCompleted = true;
        } else {
          final p1 = nodePositions[i - 1];
          final p2 = nodePositions[i];
          completedPath.cubicTo(
            p1.dx + (p2.dx - p1.dx) / 2,
            p1.dy,
            p1.dx + (p2.dx - p1.dx) / 2,
            p2.dy,
            p2.dx,
            p2.dy,
          );
        }
      } else {
        break;
      }
    }

    if (hasCompleted) {
      canvas.drawPath(completedPath, _pathPaint);
    }
  }

  @override
  bool shouldRepaint(covariant WorldMapPainter oldDelegate) {
    return !listEquals(oldDelegate.nodePositions, nodePositions) ||
        !listEquals(oldDelegate.nodeStatuses, nodeStatuses) ||
        oldDelegate.biome != biome ||
        oldDelegate.previousBiome != previousBiome ||
        oldDelegate.customTerrainImage != customTerrainImage ||
        oldDelegate.previousCustomTerrainImage != previousCustomTerrainImage ||
        oldDelegate.customTintColor != customTintColor ||
        oldDelegate.customTintOpacity != customTintOpacity ||
        oldDelegate.transitionProgress != transitionProgress ||
        oldDelegate.scrollOffset != scrollOffset ||
        oldDelegate.viewportSize != viewportSize ||
        oldDelegate.bgOffset != bgOffset ||
        oldDelegate.isDark != isDark ||
        oldDelegate.isRtl != isRtl ||
        oldDelegate.moodTheme != moodTheme;
  }
}
