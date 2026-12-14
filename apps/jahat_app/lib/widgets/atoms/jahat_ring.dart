import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_motion.dart';

class JahatRing extends StatelessWidget {
  final double progress; // 0.0 to 1.0
  final double size;
  final double strokeWidth;
  final Color color;
  final Color? trackColor;
  final Widget? child;
  final bool hasGlow;

  const JahatRing({
    super.key,
    required this.progress,
    this.size = 64.0,
    this.strokeWidth = AppDimensions.strokeHud,
    required this.color,
    this.trackColor,
    this.child,
    this.hasGlow = false,
  });

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: 0.0, end: progress.clamp(0.0, 1.0)),
      duration: JahatMotion.durationModerate,
      curve: JahatMotion.settle,
      builder: (context, animatedProgress, _) {
        return CustomPaint(
          size: Size(size, size),
          painter: _RingPainter(
            progress: animatedProgress,
            strokeWidth: strokeWidth,
            color: color,
            trackColor: trackColor ?? Colors.black12,
            hasGlow: hasGlow,
          ),
          child: SizedBox(
            width: size,
            height: size,
            child: child != null ? Center(child: child) : null,
          ),
        );
      },
    );
  }
}

class _RingPainter extends CustomPainter {
  final double progress;
  final double strokeWidth;
  final Color color;
  final Color trackColor;
  final bool hasGlow;

  _RingPainter({
    required this.progress,
    required this.strokeWidth,
    required this.color,
    required this.trackColor,
    required this.hasGlow,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width - strokeWidth) / 2;

    // Track
    final trackPaint = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    canvas.drawCircle(center, radius, trackPaint);

    if (progress <= 0) return;

    // Glow
    if (hasGlow) {
      final glowPaint = Paint()
        ..color = color.withValues(alpha: 0.35)
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth + 4
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4);
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        -math.pi / 2,
        2 * math.pi * progress,
        false,
        glowPaint,
      );
    }

    // Arc
    final arcPaint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = strokeWidth;

    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius),
      -math.pi / 2,
      2 * math.pi * progress,
      false,
      arcPaint,
    );
  }

  @override
  bool shouldRepaint(covariant _RingPainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.color != color ||
        oldDelegate.trackColor != trackColor ||
        oldDelegate.hasGlow != hasGlow;
  }
}
