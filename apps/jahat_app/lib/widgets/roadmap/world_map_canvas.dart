import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:jahat/models/world/biome.dart';
import 'package:jahat/services/world/terrain_cache.dart';
import 'package:jahat/widgets/roadmap/world_map_painter.dart';

/// Performance-isolated RepaintBoundary container for the World Map Canvas (§6 & §10).
class WorldMapCanvas extends StatefulWidget {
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

  const WorldMapCanvas({
    super.key,
    required this.nodePositions,
    required this.nodeStatuses,
    required this.biome,
    this.previousBiome,
    this.customTerrainImage,
    this.previousCustomTerrainImage,
    this.customTintColor,
    this.customTintOpacity,
    this.transitionProgress = 1.0,
    this.scrollOffset = 0.0,
    this.viewportSize,
    this.bgOffset = Offset.zero,
    required this.isDark,
    this.isRtl = true,
    this.moodTheme,
    double? pulseValue,
  });

  @override
  State<WorldMapCanvas> createState() => _WorldMapCanvasState();
}

class _WorldMapCanvasState extends State<WorldMapCanvas> {
  late final AppLifecycleListener _lifecycleListener;

  @override
  void initState() {
    super.initState();
    _lifecycleListener = AppLifecycleListener(
      onDetach: () {
        TerrainCache.dispose();
      },
    );
  }

  @override
  void dispose() {
    _lifecycleListener.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: CustomPaint(
        painter: WorldMapPainter(
          nodePositions: widget.nodePositions,
          nodeStatuses: widget.nodeStatuses,
          biome: widget.biome,
          previousBiome: widget.previousBiome,
          customTerrainImage: widget.customTerrainImage,
          previousCustomTerrainImage: widget.previousCustomTerrainImage,
          customTintColor: widget.customTintColor,
          customTintOpacity: widget.customTintOpacity,
          transitionProgress: widget.transitionProgress,
          scrollOffset: widget.scrollOffset,
          viewportSize: widget.viewportSize,
          bgOffset: widget.bgOffset,
          isDark: widget.isDark,
          isRtl: widget.isRtl,
          moodTheme: widget.moodTheme,
        ),
      ),
    );
  }
}
