import 'dart:math' as math;

import 'package:flutter/material.dart';

/// Dynamic floating watermark overlay injected over video player surface
/// to deter unauthorized screen recording and trace content leak sources (PRD FR-7).
class FloatingVideoWatermark extends StatefulWidget {
  final String userId;
  final String? clientIp;
  final double opacity;

  const FloatingVideoWatermark({
    super.key,
    required this.userId,
    this.clientIp,
    this.opacity = 0.28,
  });

  @override
  State<FloatingVideoWatermark> createState() => _FloatingVideoWatermarkState();
}

class _FloatingVideoWatermarkState extends State<FloatingVideoWatermark>
    with SingleTickerProviderStateMixin {
  late final AnimationController _motionController;

  @override
  void initState() {
    super.initState();
    _motionController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 18),
    )..repeat();
  }

  @override
  void dispose() {
    _motionController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ipLabel = widget.clientIp ?? 'JAHAT SECURE STREAM';

    final watermarkBadge = Opacity(
      opacity: widget.opacity,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: 10,
          vertical: 5,
        ),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.35),
          borderRadius: BorderRadius.circular(6),
          border: Border.all(
            color: Colors.white.withValues(alpha: 0.15),
            width: 0.5,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              widget.userId,
              style: const TextStyle(
                fontFamily: 'monospace',
                color: Colors.white,
                fontSize: 10,
                fontWeight: FontWeight.bold,
                letterSpacing: 1.1,
              ),
            ),
            Text(
              ipLabel,
              style: const TextStyle(
                fontFamily: 'monospace',
                color: Colors.white70,
                fontSize: 9,
              ),
            ),
          ],
        ),
      ),
    );

    return IgnorePointer(
      child: AnimatedBuilder(
        animation: _motionController,
        child: watermarkBadge,
        builder: (context, child) {
          final t = _motionController.value * 2 * math.pi;
          // Smooth Lissajous curve floating trajectory across video bounds
          final alignX = 0.65 * math.sin(t);
          final alignY = 0.65 * math.sin(t * 0.7 + 0.5);

          return Align(
            alignment: Alignment(alignX, alignY),
            child: child,
          );
        },
      ),
    );
  }
}
