import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:jahat/models/world/biome.dart';
import 'package:jahat/widgets/roadmap/world_map_canvas.dart';

/// Vertical zigzag stepping stone roadmap view for mobile learning journey.
class VerticalRoadmapCanvas extends StatelessWidget {
  final List<RoadmapNodeModel> nodes;
  final List<NodeProgressStatus>? nodeStatuses;
  final Function(RoadmapNodeModel) onNodeTapped;
  final Biome biome;
  final double scrollOffset;
  final Offset bgOffset;

  const VerticalRoadmapCanvas({
    super.key,
    required this.nodes,
    required this.onNodeTapped,
    this.nodeStatuses,
    this.biome = Biome.valley,
    this.scrollOffset = 0.0,
    this.bgOffset = Offset.zero,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final screenWidth = MediaQuery.of(context).size.width;
    final centerX = screenWidth / 2;
    const double stepY = 120.0;
    const double amplitude = 70.0;

    // Calculate zigzag offsets
    final positions = List<Offset>.generate(nodes.length, (i) {
      final x = centerX + amplitude * math.sin(i * 0.9);
      final y = 60.0 + i * stepY;
      return Offset(x, y);
    });

    final statuses =
        nodeStatuses ??
        List.generate(
          nodes.length,
          (i) =>
              i == 0 ? NodeProgressStatus.available : NodeProgressStatus.locked,
        );
    final totalHeight = 120.0 + nodes.length * stepY;

    return SingleChildScrollView(
      child: SizedBox(
        height: totalHeight,
        width: screenWidth,
        child: Stack(
          children: [
            Positioned.fill(
              child: WorldMapCanvas(
                nodePositions: positions,
                nodeStatuses: statuses,
                biome: biome,
                isDark: isDark,
                moodTheme: moodTheme,
                scrollOffset: scrollOffset,
                bgOffset: bgOffset,
              ),
            ),
            ...List.generate(nodes.length, (i) {
              final node = nodes[i];
              final pos = positions[i];
              return Positioned(
                left: pos.dx - 32,
                top: pos.dy - 32,
                child: _SteppingStoneNode(
                  node: node,
                  status: statuses[i],
                  onTap: () => onNodeTapped(node),
                ),
              );
            }),
          ],
        ),
      ),
    );
  }
}

class _SteppingStoneNode extends StatelessWidget {
  final RoadmapNodeModel node;
  final NodeProgressStatus status;
  final VoidCallback onTap;

  const _SteppingStoneNode({
    required this.node,
    required this.status,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isCompleted = status == NodeProgressStatus.completed;
    final isCurrent =
        status == NodeProgressStatus.inProgress ||
        status == NodeProgressStatus.available;
    final isBoss = node.type == RoadmapNodeType.bossBattle;

    Color stoneColor = JahatColors.muted;

    if (isCompleted) {
      stoneColor = const Color(0xFF10B981); // Emerald
    } else if (isBoss) {
      stoneColor = const Color(0xFF8B5CF6); // Purple Boss Arena
    } else if (isCurrent) {
      stoneColor = JahatColors.primary;
    }

    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 250),
        width: isBoss ? 72 : 64,
        height: isBoss ? 72 : 64,
        decoration: BoxDecoration(
          color: stoneColor,
          shape: BoxShape.circle,
          boxShadow: isCurrent || isBoss
              ? [
                  BoxShadow(
                    color: stoneColor.withValues(alpha: 0.4),
                    blurRadius: 16,
                    spreadRadius: 2,
                  ),
                ]
              : [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.08),
                    blurRadius: 6,
                    offset: const Offset(0, 2),
                  ),
                ],
          border: Border.all(
            color: isCurrent
                ? JahatColors.accent
                : Colors.white.withValues(alpha: 0.3),
            width: isCurrent ? 3 : 1.5,
          ),
        ),
        child: Center(
          child: isCompleted
              ? const Icon(Icons.check_rounded, color: Colors.white, size: 28)
              : isBoss
              ? const Icon(
                  Icons.flash_on_rounded,
                  color: Colors.amber,
                  size: 30,
                )
              : isCurrent
              ? const Icon(
                  Icons.play_arrow_rounded,
                  color: Colors.white,
                  size: 30,
                )
              : const Icon(Icons.lock_rounded, color: Colors.black38, size: 22),
        ),
      ),
    );
  }
}
