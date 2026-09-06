import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';

/// A tactile Duolingo-style stepping stone button for the learning roadmap.
class RoadmapNodeButton extends StatefulWidget {
  final RoadmapNode node;
  final NodeProgressStatus status;
  final int stars;
  final bool isCurrentTarget;
  final VoidCallback onTap;

  const RoadmapNodeButton({
    super.key,
    required this.node,
    required this.status,
    this.stars = 0,
    this.isCurrentTarget = false,
    required this.onTap,
  });

  @override
  State<RoadmapNodeButton> createState() => _RoadmapNodeButtonState();
}

class _RoadmapNodeButtonState extends State<RoadmapNodeButton>
    with SingleTickerProviderStateMixin {
  late AnimationController _pulseController;
  late Animation<double> _pulseAnimation;
  bool _isPressed = false;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    );

    _pulseAnimation = Tween<double>(begin: 1.0, end: 1.12).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );

    if (widget.isCurrentTarget) {
      _pulseController.repeat(reverse: true);
    }
  }

  @override
  void didUpdateWidget(covariant RoadmapNodeButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isCurrentTarget && !_pulseController.isAnimating) {
      _pulseController.repeat(reverse: true);
    } else if (!widget.isCurrentTarget && _pulseController.isAnimating) {
      _pulseController.stop();
      _pulseController.reset();
    }
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isBoss = widget.node.type == RoadmapNodeType.bossBattle;
    final isCompleted = widget.status == NodeProgressStatus.completed;
    final isLocked = widget.status == NodeProgressStatus.locked;
    final size = isBoss ? 80.0 : 66.0;

    Color primaryColor;
    Color shadowColor;

    if (isCompleted) {
      primaryColor = JahatColors.nodeCompleted;
      shadowColor = const Color(0xFF059669);
    } else if (isBoss) {
      primaryColor = JahatColors.bossNode;
      shadowColor = const Color(0xFF6D28D9);
    } else if (!isLocked) {
      primaryColor = JahatColors.primary;
      shadowColor = const Color(0xFF1E268A);
    } else {
      primaryColor = JahatColors.nodeLocked;
      shadowColor = const Color(0xFF64748B);
    }

    final buttonWidget = GestureDetector(
      onTapDown: isLocked ? null : (_) => setState(() => _isPressed = true),
      onTapUp: isLocked
          ? null
          : (_) {
              setState(() => _isPressed = false);
              widget.onTap();
            },
      onTapCancel: () => setState(() => _isPressed = false),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 100),
        width: size,
        height: size,
        transform: Matrix4.translationValues(0, _isPressed ? 3 : 0, 0),
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: primaryColor,
          boxShadow: [
            // 3D bottom bevel
            BoxShadow(
              color: shadowColor,
              offset: Offset(0, _isPressed ? 2 : 5),
              blurRadius: 0,
            ),
            // Ambient soft glow
            if (widget.isCurrentTarget || isBoss)
              BoxShadow(
                color: primaryColor.withValues(alpha: 0.35),
                blurRadius: 16,
                spreadRadius: 2,
                offset: const Offset(0, 4),
              ),
          ],
        ),
        child: Center(
          child: _buildNodeIcon(isLocked, isCompleted, isBoss),
        ),
      ),
    );

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        // Active Guide Indicator (Pet companion bubble)
        if (widget.isCurrentTarget) ...[
          _buildCompanionSpeechBubble(),
          const SizedBox(height: 6),
        ],

        // Stepping stone button with pulse animation if active
        widget.isCurrentTarget
            ? ScaleTransition(scale: _pulseAnimation, child: buttonWidget)
            : buttonWidget,

        const SizedBox(height: 8),

        // Title and Reward
        Container(
          constraints: const BoxConstraints(maxWidth: 130),
          child: Text(
            widget.node.title,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 12.5,
              fontWeight:
                  widget.isCurrentTarget ? FontWeight.bold : FontWeight.w500,
              color: isLocked
                  ? JahatColors.mutedForeground
                  : (Theme.of(context).brightness == Brightness.dark
                      ? JahatColors.foregroundDark
                      : JahatColors.foreground),
            ),
          ),
        ),

        // Stars earned (if completed)
        if (isCompleted && widget.stars > 0) ...[
          const SizedBox(height: 4),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: List.generate(3, (index) {
              final filled = index < widget.stars;
              return Icon(
                Icons.star_rounded,
                size: 16,
                color: filled ? JahatColors.accent : JahatColors.border,
              );
            }),
          ),
        ],
      ],
    );
  }

  Widget _buildNodeIcon(bool isLocked, bool isCompleted, bool isBoss) {
    if (isLocked) {
      return const Icon(Icons.lock_rounded, color: Colors.white, size: 28);
    }
    if (isCompleted) {
      return const Icon(Icons.check_rounded, color: Colors.white, size: 32);
    }

    switch (widget.node.type) {
      case RoadmapNodeType.videoLesson:
        return const Icon(Icons.play_arrow_rounded,
            color: Colors.white, size: 34);
      case RoadmapNodeType.readingLesson:
        return const Icon(Icons.menu_book_rounded,
            color: Colors.white, size: 28);
      case RoadmapNodeType.miniExam:
        return const Icon(Icons.bolt_rounded,
            color: JahatColors.accent, size: 32);
      case RoadmapNodeType.bossBattle:
        return const Icon(Icons.military_tech_rounded,
            color: JahatColors.accent, size: 36);
      case RoadmapNodeType.finalExam:
        return const Icon(Icons.emoji_events_rounded,
            color: JahatColors.accent, size: 34);
      case RoadmapNodeType.consultation:
        return const Icon(Icons.record_voice_over_rounded,
            color: Colors.white, size: 28);
      case RoadmapNodeType.task:
        return const Icon(Icons.assignment_rounded,
            color: Colors.white, size: 28);
    }
  }

  Widget _buildCompanionSpeechBubble() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: JahatColors.accent,
        borderRadius: BorderRadius.circular(12),
        boxShadow: const [
          BoxShadow(
            color: Colors.black12,
            blurRadius: 4,
            offset: Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: const [
          Text(
            'شروع کن!',
            style: TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: JahatColors.foreground,
            ),
          ),
          SizedBox(width: 4),
          Icon(Icons.touch_app_rounded,
              size: 14, color: JahatColors.foreground),
        ],
      ),
    );
  }
}
