import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';

/// CustomPainter that renders organic zigzag curves between stepping stones on the roadmap.
class RoadmapPathPainter extends CustomPainter {
  final List<Offset> nodePositions;
  final List<NodeProgressStatus> nodeStatuses;
  final bool isDark;

  RoadmapPathPainter({
    required this.nodePositions,
    required this.nodeStatuses,
    this.isDark = false,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (nodePositions.length < 2) return;

    for (int i = 0; i < nodePositions.length - 1; i++) {
      final p1 = nodePositions[i];
      final p2 = nodePositions[i + 1];

      final status1 = i < nodeStatuses.length
          ? nodeStatuses[i]
          : NodeProgressStatus.locked;
      final status2 = (i + 1) < nodeStatuses.length
          ? nodeStatuses[i + 1]
          : NodeProgressStatus.locked;

      final isCompleted =
          status1 == NodeProgressStatus.completed &&
          status2 == NodeProgressStatus.completed;
      final isActive =
          status1 == NodeProgressStatus.completed &&
          (status2 == NodeProgressStatus.available ||
              status2 == NodeProgressStatus.inProgress);

      final path = Path();
      path.moveTo(p1.dx, p1.dy);

      // Smooth cubic bezier S-curve connecting sequential nodes vertically
      final controlPoint1 = Offset(p1.dx, p1.dy + (p2.dy - p1.dy) * 0.5);
      final controlPoint2 = Offset(p2.dx, p1.dy + (p2.dy - p1.dy) * 0.5);
      path.cubicTo(
        controlPoint1.dx,
        controlPoint1.dy,
        controlPoint2.dx,
        controlPoint2.dy,
        p2.dx,
        p2.dy,
      );

      // Background thicker track
      final trackPaint = Paint()
        ..color = isDark ? const Color(0xFF1E293B) : const Color(0xFFE2E8F0)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 10.0
        ..strokeCap = StrokeCap.round;

      canvas.drawPath(path, trackPaint);

      // Foreground active/completed colored path
      if (isCompleted || isActive) {
        final progressPaint = Paint()
          ..color = isCompleted
              ? JahatColors.nodeCompleted
              : JahatColors.primary
          ..style = PaintingStyle.stroke
          ..strokeWidth = 6.0
          ..strokeCap = StrokeCap.round;

        canvas.drawPath(path, progressPaint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant RoadmapPathPainter oldDelegate) {
    return !listEquals(oldDelegate.nodePositions, nodePositions) ||
        !listEquals(oldDelegate.nodeStatuses, nodeStatuses) ||
        oldDelegate.isDark != isDark;
  }
}
