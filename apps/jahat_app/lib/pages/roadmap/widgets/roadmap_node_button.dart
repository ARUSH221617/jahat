import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:rive/rive.dart' as rive;

/// A tactile Duolingo-style stepping stone button for the learning roadmap.
class RoadmapNodeButton extends StatefulWidget {
  final RoadmapNode node;
  final NodeProgressStatus status;
  final int stars;
  final double? progressPercent;
  final bool isCurrentTarget;
  final VoidCallback onTap;

  const RoadmapNodeButton({
    super.key,
    required this.node,
    required this.status,
    this.stars = 0,
    this.progressPercent,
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
  rive.BooleanInput? _rivePressedInput;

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

    final isVideoLesson = widget.node.type == RoadmapNodeType.videoLesson;
    final shouldPulse =
        (!isVideoLesson && widget.isCurrentTarget) ||
        (widget.node.type == RoadmapNodeType.bossBattle &&
            widget.status != NodeProgressStatus.locked);

    if (shouldPulse) {
      _pulseController.repeat(reverse: true);
    }
  }

  @override
  void didUpdateWidget(covariant RoadmapNodeButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    final isVideoLesson = widget.node.type == RoadmapNodeType.videoLesson;
    final shouldPulse =
        (!isVideoLesson && widget.isCurrentTarget) ||
        (widget.node.type == RoadmapNodeType.bossBattle &&
            widget.status != NodeProgressStatus.locked);
    if (shouldPulse && !_pulseController.isAnimating) {
      _pulseController.repeat(reverse: true);
    } else if (!shouldPulse && _pulseController.isAnimating) {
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
    final isFinalExam = widget.node.type == RoadmapNodeType.finalExam;
    final isCompleted = widget.status == NodeProgressStatus.completed;
    final isLocked = widget.status == NodeProgressStatus.locked;
    final size = isBoss ? 86.0 : (isFinalExam ? 78.0 : 68.0);

    final hasProgressRing =
        widget.node.type == RoadmapNodeType.videoLesson &&
        (widget.progressPercent != null &&
            widget.progressPercent! > 0 &&
            widget.progressPercent! < 1.0) &&
        !isCompleted &&
        !isLocked;

    final buttonWidget = GestureDetector(
      onTapDown: isLocked
          ? null
          : (_) {
              _rivePressedInput?.value = true;
              setState(() => _isPressed = true);
            },
      onTapUp: isLocked
          ? null
          : (_) {
              _rivePressedInput?.value = false;
              setState(() => _isPressed = false);
              widget.onTap();
            },
      onTapCancel: () {
        _rivePressedInput?.value = false;
        setState(() => _isPressed = false);
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 100),
        width: size,
        height: size,
        transform: Matrix4.translationValues(0, _isPressed ? 3 : 0, 0),
        child: Stack(
          alignment: Alignment.center,
          clipBehavior: Clip.none,
          children: [
            _buildButtonGraphic(
              size,
              isLocked,
              isBoss,
              isFinalExam,
              isCompleted,
            ),
            if (isCompleted)
              Positioned(
                bottom: 0,
                right: 0,
                child: Container(
                  padding: const EdgeInsets.all(4),
                  decoration: const BoxDecoration(
                    color: JahatColors.nodeCompleted,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.check_rounded,
                    color: Colors.white,
                    size: 16,
                  ),
                ),
              ),
            if (isFinalExam && isLocked)
              const Positioned(
                child: Icon(
                  Icons.lock_rounded,
                  color: Color(0xFFFBBF24),
                  size: 26,
                ),
              ),
          ],
        ),
      ),
    );

    final isVideoLesson = widget.node.type == RoadmapNodeType.videoLesson;
    final shouldPulse =
        (!isVideoLesson && widget.isCurrentTarget) ||
        (isBoss && widget.status != NodeProgressStatus.locked);

    final interactiveButton = Stack(
      alignment: Alignment.center,
      children: [
        if (hasProgressRing)
          SizedBox(
            width: size + 10,
            height: size + 10,
            child: CircularProgressIndicator(
              value: widget.progressPercent!.clamp(0.0, 1.0),
              strokeWidth: 3.5,
              backgroundColor: Colors.white24,
              valueColor: const AlwaysStoppedAnimation<Color>(
                JahatColors.accent,
              ),
            ),
          ),
        buttonWidget,
      ],
    );

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        // Active Guide Indicator (Pet companion bubble) — hidden for completed nodes
        if (widget.isCurrentTarget &&
            widget.status != NodeProgressStatus.completed) ...[
          _buildCompanionSpeechBubble(),
          const SizedBox(height: 6),
        ],

        // Stepping stone button with pulse animation if active
        shouldPulse
            ? ScaleTransition(scale: _pulseAnimation, child: interactiveButton)
            : interactiveButton,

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
              fontWeight: widget.isCurrentTarget
                  ? FontWeight.bold
                  : FontWeight.w500,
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

  static bool get _isFlutterTest =>
      !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');

  Widget _buildButtonGraphic(
    double size,
    bool isLocked,
    bool isBoss,
    bool isFinalExam,
    bool isCompleted,
  ) {
    final config = _resolveRiveButtonConfig(isLocked, isBoss || isFinalExam);

    // In unit/widget tests, rive_native FFI is not linked in flutter_tester.exe
    if (_isFlutterTest) {
      return Image.asset(
        config.fallbackAsset,
        width: size,
        height: size,
        fit: BoxFit.contain,
        errorBuilder: (_, _, _) => _buildFallbackButton(
          size,
          isLocked,
          isCompleted,
          isBoss,
          isFinalExam,
        ),
      );
    }

    return SizedBox(
      width: size,
      height: size,
      child: rive.RiveWidgetBuilder(
        fileLoader: rive.FileLoader.fromAsset(
          config.asset,
          riveFactory: rive.Factory.rive,
        ),
        artboardSelector: rive.ArtboardNamed(config.artboard),
        stateMachineSelector: rive.StateMachineNamed(config.stateMachine),
        onLoaded: (state) {
          _rivePressedInput =
              // ignore: deprecated_member_use
              state.controller.stateMachine.boolean('isPressed');
          _rivePressedInput?.value = _isPressed;
        },
        builder: (context, state) {
          if (state is rive.RiveLoaded) {
            return rive.RiveWidget(
              controller: state.controller,
              fit: rive.Fit.contain,
            );
          }
          return Image.asset(
            config.fallbackAsset,
            width: size,
            height: size,
            fit: BoxFit.contain,
            errorBuilder: (_, _, _) => _buildFallbackButton(
              size,
              isLocked,
              isCompleted,
              isBoss,
              isFinalExam,
            ),
          );
        },
      ),
    );
  }

  _RiveButtonConfig _resolveRiveButtonConfig(bool isLocked, bool isBoss) {
    if (isBoss) {
      if (isLocked) {
        return const _RiveButtonConfig(
          asset: 'assets/world/buttons/boss-battle-locked.riv',
          artboard: 'BossBattleLockedButton',
          stateMachine: 'BossBattleLockedStateMachine',
          fallbackAsset: 'assets/world/buttons/boss-battle-locked.png',
        );
      }
      return const _RiveButtonConfig(
        asset: 'assets/world/buttons/boss-batle.riv',
        artboard: 'BossBattleButton',
        stateMachine: 'BossBattleStateMachine',
        fallbackAsset: 'assets/world/buttons/boss-batle.png',
      );
    }
    if (isLocked) {
      return const _RiveButtonConfig(
        asset: 'assets/world/buttons/locked.riv',
        artboard: 'LockedButton',
        stateMachine: 'LockedButtonStateMachine',
        fallbackAsset: 'assets/world/buttons/locked.png',
      );
    }
    return const _RiveButtonConfig(
      asset: 'assets/world/buttons/play.riv',
      artboard: 'PlayButton',
      stateMachine: 'PlayButtonStateMachine',
      fallbackAsset: 'assets/world/buttons/play.png',
    );
  }

  Widget _buildFallbackButton(
    double size,
    bool isLocked,
    bool isCompleted,
    bool isBoss,
    bool isFinalExam,
  ) {
    Color primaryColor;
    Color shadowColor;
    if (isCompleted) {
      primaryColor = JahatColors.nodeCompleted;
      shadowColor = const Color(0xFF059669);
    } else if (isBoss) {
      primaryColor = JahatColors.bossNode;
      shadowColor = const Color(0xFF6D28D9);
    } else if (isFinalExam && !isLocked) {
      primaryColor = const Color(0xFFD97706);
      shadowColor = const Color(0xFF92400E);
    } else if (!isLocked) {
      primaryColor = JahatColors.primary;
      shadowColor = const Color(0xFF1E268A);
    } else {
      primaryColor = JahatColors.nodeLocked;
      shadowColor = const Color(0xFF64748B);
    }

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: primaryColor,
        boxShadow: [
          BoxShadow(
            color: shadowColor,
            offset: const Offset(0, 4),
            blurRadius: 0,
          ),
        ],
      ),
      child: Center(child: _buildNodeIcon(isLocked, isCompleted, isBoss)),
    );
  }

  Widget _buildNodeIcon(bool isLocked, bool isCompleted, bool isBoss) {
    if (isLocked) {
      if (widget.node.type == RoadmapNodeType.finalExam) {
        return const Icon(
          Icons.lock_rounded,
          color: Color(0xFFFBBF24),
          size: 30,
        );
      }
      return const Icon(Icons.lock_rounded, color: Colors.white, size: 28);
    }
    if (isCompleted) {
      return const Icon(Icons.check_rounded, color: Colors.white, size: 32);
    }

    switch (widget.node.type) {
      case RoadmapNodeType.videoLesson:
        return const Icon(
          Icons.play_arrow_rounded,
          color: Colors.white,
          size: 34,
        );
      case RoadmapNodeType.readingLesson:
        return const Icon(
          Icons.menu_book_rounded,
          color: Colors.white,
          size: 28,
        );
      case RoadmapNodeType.miniExam:
        return const Icon(
          Icons.bolt_rounded,
          color: JahatColors.accent,
          size: 32,
        );
      case RoadmapNodeType.bossBattle:
        return const Icon(
          Icons.military_tech_rounded,
          color: JahatColors.accent,
          size: 38,
        );
      case RoadmapNodeType.finalExam:
        return const Icon(
          Icons.emoji_events_rounded,
          color: JahatColors.accent,
          size: 36,
        );
      case RoadmapNodeType.consultation:
        return const Icon(
          Icons.support_agent_rounded,
          color: Colors.white,
          size: 28,
        );
      case RoadmapNodeType.task:
        return const Icon(
          Icons.assignment_rounded,
          color: Colors.white,
          size: 28,
        );
    }
  }

  Widget _buildCompanionSpeechBubble() {
    String bubbleText = 'شروع کن!';
    IconData bubbleIcon = Icons.touch_app_rounded;

    if (widget.status == NodeProgressStatus.inProgress) {
      bubbleText = 'ادامه بده!';
      bubbleIcon = Icons.arrow_forward_rounded;
    } else if (widget.node.type == RoadmapNodeType.bossBattle) {
      bubbleText = 'شکستش بده!';
      bubbleIcon = Icons.flash_on_rounded;
    } else if (widget.node.type == RoadmapNodeType.finalExam) {
      bubbleText = 'آزمون نهایی!';
      bubbleIcon = Icons.emoji_events_rounded;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: JahatColors.accent,
        borderRadius: BorderRadius.circular(12),
        boxShadow: const [
          BoxShadow(color: Colors.black12, blurRadius: 4, offset: Offset(0, 2)),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.pets_rounded,
            size: 14,
            color: JahatColors.foreground,
          ),
          const SizedBox(width: 4),
          Text(
            bubbleText,
            style: const TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: JahatColors.foreground,
            ),
          ),
          const SizedBox(width: 4),
          Icon(bubbleIcon, size: 14, color: JahatColors.foreground),
        ],
      ),
    );
  }
}

class _RiveButtonConfig {
  final String asset;
  final String artboard;
  final String stateMachine;
  final String fallbackAsset;

  const _RiveButtonConfig({
    required this.asset,
    required this.artboard,
    required this.stateMachine,
    required this.fallbackAsset,
  });
}
