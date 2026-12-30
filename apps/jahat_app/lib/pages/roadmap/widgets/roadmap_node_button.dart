import 'dart:io' show Platform;
import 'dart:math' as math;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:rive/rive.dart' as rive;

/// Production visual style tier for a roadmap node button.
enum RoadmapButtonStyle {
  videoLesson,
  readingLesson,
  miniQuiz,
  taskAssignment,
  mentorConsultation,
  finalExam,
  bossBattle,
}

/// Resolved Rive asset, state machine, and visual styling configuration for a [RoadmapNodeButton].
class RiveButtonConfig {
  final String asset;
  final String artboard;
  final String stateMachine;
  final String fallbackAsset;
  final RoadmapButtonStyle style;
  final Color accentColor;
  final String typeLabel;

  const RiveButtonConfig({
    required this.asset,
    required this.artboard,
    required this.stateMachine,
    required this.fallbackAsset,
    required this.style,
    required this.accentColor,
    required this.typeLabel,
  });
}

/// A tactile Duolingo-style 3D stepping stone button for the learning roadmap,
/// powered by pure-vector Rive v7 state machines (`assets/world/buttons/*.riv`).
class RoadmapNodeButton extends StatefulWidget {
  final RoadmapNode node;
  final NodeProgressStatus status;
  final int stars;
  final double? progressPercent;
  final bool isCurrentTarget;
  final bool centerOnPath;
  final VoidCallback onTap;

  const RoadmapNodeButton({
    super.key,
    required this.node,
    required this.status,
    this.stars = 0,
    this.progressPercent,
    this.isCurrentTarget = false,
    this.centerOnPath = false,
    required this.onTap,
  });

  /// Resolves the production [RiveButtonConfig] for any [RoadmapNodeType] and [NodeProgressStatus].
  static RiveButtonConfig resolveConfig({
    required RoadmapNodeType nodeType,
    required NodeProgressStatus status,
  }) {
    final isLocked = status == NodeProgressStatus.locked;
    final isCompleted = status == NodeProgressStatus.completed;
    final isFailed = status == NodeProgressStatus.failed;
    final style = _styleForType(nodeType);

    if (nodeType == RoadmapNodeType.bossBattle) {
      if (isLocked) {
        return const RiveButtonConfig(
          asset: 'assets/world/buttons/boss-battle-locked.riv',
          artboard: 'BossBattleLockedButton',
          stateMachine: 'BossBattleLockedStateMachine',
          fallbackAsset: 'assets/world/buttons/boss-battle-locked.png',
          style: RoadmapButtonStyle.bossBattle,
          accentColor: Color(0xFF64748B),
          typeLabel: 'چالش غول مرحله (قفل)',
        );
      }
      if (isCompleted) {
        return const RiveButtonConfig(
          asset: 'assets/world/buttons/boss-battle-completed.riv',
          artboard: 'BossBattleCompletedButton',
          stateMachine: 'BossBattleCompletedStateMachine',
          fallbackAsset: 'assets/world/buttons/boss-battle-completed.png',
          style: RoadmapButtonStyle.bossBattle,
          accentColor: Color(0xFF10B981),
          typeLabel: 'چالش غول مرحله (فتح‌شده)',
        );
      }
      return const RiveButtonConfig(
        asset: 'assets/world/buttons/boss-battle.riv',
        artboard: 'BossBattleButton',
        stateMachine: 'BossBattleStateMachine',
        fallbackAsset: 'assets/world/buttons/boss-battle.png',
        style: RoadmapButtonStyle.bossBattle,
        accentColor: Color(0xFFA855F7),
        typeLabel: 'چالش غول مرحله',
      );
    }

    if (nodeType == RoadmapNodeType.finalExam) {
      if (isLocked) {
        return const RiveButtonConfig(
          asset: 'assets/world/buttons/boss-battle-locked.riv',
          artboard: 'BossBattleLockedButton',
          stateMachine: 'BossBattleLockedStateMachine',
          fallbackAsset: 'assets/world/buttons/boss-battle-locked.png',
          style: RoadmapButtonStyle.finalExam,
          accentColor: Color(0xFFF59E0B),
          typeLabel: 'آزمون جامع (قفل)',
        );
      }
      if (isCompleted) {
        return const RiveButtonConfig(
          asset: 'assets/world/buttons/boss-battle-completed.riv',
          artboard: 'BossBattleCompletedButton',
          stateMachine: 'BossBattleCompletedStateMachine',
          fallbackAsset: 'assets/world/buttons/boss-battle-completed.png',
          style: RoadmapButtonStyle.finalExam,
          accentColor: Color(0xFF10B981),
          typeLabel: 'آزمون جامع (تکمیل‌شده)',
        );
      }
      return const RiveButtonConfig(
        asset: 'assets/world/buttons/final-exam.riv',
        artboard: 'FinalExamButton',
        stateMachine: 'FinalExamStateMachine',
        fallbackAsset: 'assets/world/buttons/boss-battle.png',
        style: RoadmapButtonStyle.finalExam,
        accentColor: Color(0xFFFACC15),
        typeLabel: 'آزمون جامع',
      );
    }

    if (isCompleted) {
      return RiveButtonConfig(
        asset: 'assets/world/buttons/checked.riv',
        artboard: 'CheckedButton',
        stateMachine: 'CheckedButtonStateMachine',
        fallbackAsset: 'assets/world/buttons/checked.png',
        style: style,
        accentColor: const Color(0xFF10B981),
        typeLabel: 'تکمیل‌شده',
      );
    }

    if (isLocked) {
      return RiveButtonConfig(
        asset: 'assets/world/buttons/locked.riv',
        artboard: 'LockedButton',
        stateMachine: 'LockedButtonStateMachine',
        fallbackAsset: 'assets/world/buttons/locked.png',
        style: style,
        accentColor: const Color(0xFF64748B),
        typeLabel: 'قفل‌شده',
      );
    }

    if (isFailed) {
      return RiveButtonConfig(
        asset: 'assets/world/buttons/play.riv',
        artboard: 'PlayButton',
        stateMachine: 'PlayButtonStateMachine',
        fallbackAsset: 'assets/world/buttons/play.png',
        style: style,
        accentColor: const Color(0xFFEF4444),
        typeLabel: 'نیاز به تلاش مجدد',
      );
    }

    return switch (nodeType) {
      RoadmapNodeType.videoLesson => const RiveButtonConfig(
        asset: 'assets/world/buttons/play.riv',
        artboard: 'PlayButton',
        stateMachine: 'PlayButtonStateMachine',
        fallbackAsset: 'assets/world/buttons/play.png',
        style: RoadmapButtonStyle.videoLesson,
        accentColor: Color(0xFF0066FF),
        typeLabel: 'ویدیوی آموزشی',
      ),
      RoadmapNodeType.readingLesson => const RiveButtonConfig(
        asset: 'assets/world/buttons/reading.riv',
        artboard: 'ReadingButton',
        stateMachine: 'ReadingButtonStateMachine',
        fallbackAsset: 'assets/world/buttons/play.png',
        style: RoadmapButtonStyle.readingLesson,
        accentColor: Color(0xFF0EA5E9),
        typeLabel: 'درس‌نامه و مطالعه',
      ),
      RoadmapNodeType.miniExam => const RiveButtonConfig(
        asset: 'assets/world/buttons/quiz.riv',
        artboard: 'QuizButton',
        stateMachine: 'QuizButtonStateMachine',
        fallbackAsset: 'assets/world/buttons/play.png',
        style: RoadmapButtonStyle.miniQuiz,
        accentColor: Color(0xFFF59E0B),
        typeLabel: 'کوئیز سریع',
      ),
      RoadmapNodeType.task => const RiveButtonConfig(
        asset: 'assets/world/buttons/task.riv',
        artboard: 'TaskButton',
        stateMachine: 'TaskButtonStateMachine',
        fallbackAsset: 'assets/world/buttons/play.png',
        style: RoadmapButtonStyle.taskAssignment,
        accentColor: Color(0xFF6366F1),
        typeLabel: 'تمرین و تکلیف',
      ),
      RoadmapNodeType.consultation => const RiveButtonConfig(
        asset: 'assets/world/buttons/consultation.riv',
        artboard: 'ConsultationButton',
        stateMachine: 'ConsultationButtonStateMachine',
        fallbackAsset: 'assets/world/buttons/play.png',
        style: RoadmapButtonStyle.mentorConsultation,
        accentColor: Color(0xFF14B8A6),
        typeLabel: 'مشاوره تحصیلی',
      ),
      RoadmapNodeType.bossBattle => const RiveButtonConfig(
        asset: 'assets/world/buttons/boss-battle.riv',
        artboard: 'BossBattleButton',
        stateMachine: 'BossBattleStateMachine',
        fallbackAsset: 'assets/world/buttons/boss-battle.png',
        style: RoadmapButtonStyle.bossBattle,
        accentColor: Color(0xFFA855F7),
        typeLabel: 'چالش غول مرحله',
      ),
      RoadmapNodeType.finalExam => const RiveButtonConfig(
        asset: 'assets/world/buttons/final-exam.riv',
        artboard: 'FinalExamButton',
        stateMachine: 'FinalExamStateMachine',
        fallbackAsset: 'assets/world/buttons/boss-battle.png',
        style: RoadmapButtonStyle.finalExam,
        accentColor: Color(0xFFF59E0B),
        typeLabel: 'آزمون جامع',
      ),
    };
  }

  static RoadmapButtonStyle _styleForType(RoadmapNodeType type) {
    return switch (type) {
      RoadmapNodeType.videoLesson => RoadmapButtonStyle.videoLesson,
      RoadmapNodeType.readingLesson => RoadmapButtonStyle.readingLesson,
      RoadmapNodeType.miniExam => RoadmapButtonStyle.miniQuiz,
      RoadmapNodeType.task => RoadmapButtonStyle.taskAssignment,
      RoadmapNodeType.consultation => RoadmapButtonStyle.mentorConsultation,
      RoadmapNodeType.finalExam => RoadmapButtonStyle.finalExam,
      RoadmapNodeType.bossBattle => RoadmapButtonStyle.bossBattle,
    };
  }

  @override
  State<RoadmapNodeButton> createState() => _RoadmapNodeButtonState();
}

class _RoadmapNodeButtonState extends State<RoadmapNodeButton>
    with SingleTickerProviderStateMixin {
  late AnimationController _pulseController;
  late Animation<double> _pulseAnimation;
  static const double _companionFontSize = 11;
  static const double _companionLineHeight = 1.4;
  static const double _companionIconSize = 14;
  static const double _companionVerticalPadding = 4;
  static const double _companionGap = 6;

  bool _isPressed = false;
  bool _isHovered = false;
  rive.BooleanInput? _rivePressedInput;
  rive.BooleanInput? _riveHoveredInput;
  rive.BooleanInput? _riveCurrentInput;

  bool get _shouldPulse {
    final isVideoLesson = widget.node.type == RoadmapNodeType.videoLesson;
    final isBoss = widget.node.type == RoadmapNodeType.bossBattle;
    return !isVideoLesson && !isBoss && widget.isCurrentTarget;
  }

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

    if (_shouldPulse) {
      _pulseController.repeat(reverse: true);
    }
  }

  @override
  void didUpdateWidget(covariant RoadmapNodeButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    _riveCurrentInput?.value = widget.isCurrentTarget;
    if (_shouldPulse && !_pulseController.isAnimating) {
      _pulseController.repeat(reverse: true);
    } else if (!_shouldPulse && _pulseController.isAnimating) {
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
    final isFailed = widget.status == NodeProgressStatus.failed;
    final size = isBoss ? 86.0 : (isFinalExam ? 78.0 : 68.0);
    final config = RoadmapNodeButton.resolveConfig(
      nodeType: widget.node.type,
      status: widget.status,
    );

    final hasProgressRing =
        widget.node.type == RoadmapNodeType.videoLesson &&
        (widget.progressPercent != null &&
            widget.progressPercent! > 0 &&
            widget.progressPercent! < 1.0) &&
        !isCompleted &&
        !isLocked;
    final buttonExtent = size + (hasProgressRing ? 10 : 0);

    final buttonWidget = AnimatedContainer(
      duration: const Duration(milliseconds: 100),
      width: size,
      height: size,
      transform: Matrix4.translationValues(
        0,
        _isPressed ? 3.5 : (_isHovered && !isLocked ? -1.5 : 0),
        0,
      ),
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          _buildButtonGraphic(
            config,
            size,
            isLocked,
            isBoss,
            isFinalExam,
            isCompleted,
            isFailed,
          ),
          if (isFinalExam && isLocked)
            const Positioned(
              child: Icon(
                Icons.lock_rounded,
                color: Color(0xFFFBBF24),
                size: 26,
              ),
            ),
          if (isFailed)
            Positioned(
              top: -2,
              right: -2,
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: const Color(0xFFEF4444),
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white, width: 2),
                ),
                child: const Icon(
                  Icons.refresh_rounded,
                  color: Colors.white,
                  size: 14,
                ),
              ),
            ),
        ],
      ),
    );

    final interactiveButton = Stack(
      alignment: Alignment.center,
      children: [
        if (hasProgressRing)
          SizedBox(
            width: buttonExtent,
            height: buttonExtent,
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

    final stateLabel = switch (widget.status) {
      NodeProgressStatus.locked => 'قفل‌شده',
      NodeProgressStatus.available => 'در دسترس',
      NodeProgressStatus.inProgress => 'در حال انجام',
      NodeProgressStatus.completed => 'تکمیل‌شده',
      NodeProgressStatus.failed => 'نیاز به تلاش مجدد',
    };
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final showCompanion = widget.isCurrentTarget && !isCompleted;
    final companionHeight = showCompanion
        ? math.max(
                _companionIconSize,
                MediaQuery.textScalerOf(context).scale(_companionFontSize) *
                    _companionLineHeight,
              ) +
              2 * _companionVerticalPadding
        : 0.0;

    final nodeButton = Semantics(
      button: true,
      enabled: !isLocked,
      label: '${widget.node.title} - ${config.typeLabel} ($stateLabel)',
      child: MouseRegion(
        cursor: isLocked ? SystemMouseCursors.basic : SystemMouseCursors.click,
        onEnter: (_) {
          _riveHoveredInput?.value = true;
          setState(() => _isHovered = true);
        },
        onExit: (_) {
          _riveHoveredInput?.value = false;
          setState(() => _isHovered = false);
        },
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: isLocked ? null : widget.onTap,
          onTapDown: isLocked
              ? null
              : (_) {
                  HapticFeedback.lightImpact();
                  _rivePressedInput?.value = true;
                  setState(() => _isPressed = true);
                },
          onTapUp: isLocked
              ? null
              : (_) {
                  _rivePressedInput?.value = false;
                  setState(() => _isPressed = false);
                },
          onTapCancel: () {
            _rivePressedInput?.value = false;
            setState(() => _isPressed = false);
          },
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (showCompanion) ...[
                SizedBox(
                  height: companionHeight,
                  child: _buildCompanionSpeechBubble(),
                ),
                const SizedBox(height: _companionGap),
              ],

              // Stepping stone button with pulse animation if active
              _shouldPulse
                  ? ScaleTransition(
                      scale: _pulseAnimation,
                      child: interactiveButton,
                    )
                  : interactiveButton,

              const SizedBox(height: 8),

              // High-contrast label pill
              Container(
                constraints: const BoxConstraints(maxWidth: 136),
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: isDark
                      ? JahatColors.cardDark.withValues(alpha: 0.92)
                      : Colors.white.withValues(alpha: 0.92),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isDark
                        ? Colors.white.withValues(alpha: 0.14)
                        : Colors.black.withValues(alpha: 0.08),
                    width: 1.0,
                  ),
                  boxShadow: const [
                    BoxShadow(
                      color: Colors.black12,
                      blurRadius: 6,
                      offset: Offset(0, 2),
                    ),
                  ],
                ),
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
                        : FontWeight.w600,
                    color: isLocked
                        ? (isDark
                              ? JahatColors.mutedForegroundDark
                              : JahatColors.mutedForeground)
                        : (isDark
                              ? JahatColors.foregroundDark
                              : JahatColors.foreground),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );

    if (!widget.centerOnPath) return nodeButton;

    // Keep the stone centered on the painted path when the companion
    // callout adds space above it.
    final stoneCenterY =
        buttonExtent / 2 +
        (showCompanion ? companionHeight + _companionGap : 0);
    return FractionalTranslation(
      translation: const Offset(-0.5, 0),
      child: Transform.translate(
        offset: Offset(0, -stoneCenterY),
        child: nodeButton,
      ),
    );
  }

  static final Map<String, rive.FileLoader> _fileLoaderCache = {};

  static rive.FileLoader _getFileLoader(String asset) {
    return _fileLoaderCache.putIfAbsent(
      asset,
      () => rive.FileLoader.fromAsset(asset, riveFactory: rive.Factory.flutter),
    );
  }

  static bool get _isFlutterTest =>
      !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');

  Widget _buildButtonGraphic(
    RiveButtonConfig config,
    double size,
    bool isLocked,
    bool isBoss,
    bool isFinalExam,
    bool isCompleted,
    bool isFailed,
  ) {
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
          isFailed,
        ),
      );
    }

    return SizedBox(
      width: size,
      height: size,
      child: rive.RiveWidgetBuilder(
        fileLoader: _getFileLoader(config.asset),
        artboardSelector: rive.ArtboardNamed(config.artboard),
        stateMachineSelector: rive.StateMachineNamed(config.stateMachine),
        onLoaded: (state) {
          final sm = state.controller.stateMachine;
          // ignore: deprecated_member_use
          _rivePressedInput = sm.boolean('isPressed');
          // ignore: deprecated_member_use
          _riveHoveredInput = sm.boolean('isHovered');
          // ignore: deprecated_member_use
          _riveCurrentInput = sm.boolean('isCurrent');

          _rivePressedInput?.value = _isPressed;
          _riveHoveredInput?.value = _isHovered;
          _riveCurrentInput?.value = widget.isCurrentTarget;
        },
        builder: (context, state) {
          if (state is rive.RiveLoaded) {
            return rive.RiveWidget(
              controller: state.controller,
              fit: rive.Fit.contain,
              hitTestBehavior: rive.RiveHitTestBehavior.none,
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
              isFailed,
            ),
          );
        },
      ),
    );
  }

  Widget _buildFallbackButton(
    double size,
    bool isLocked,
    bool isCompleted,
    bool isBoss,
    bool isFinalExam,
    bool isFailed,
  ) {
    Color primaryColor;
    Color shadowColor;
    if (isCompleted && isBoss) {
      primaryColor = const Color(0xFFD97706);
      shadowColor = const Color(0xFF92400E);
    } else if (isCompleted) {
      primaryColor = JahatColors.nodeCompleted;
      shadowColor = const Color(0xFF059669);
    } else if (isFailed) {
      primaryColor = const Color(0xFFEF4444);
      shadowColor = const Color(0xFFB91C1C);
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
      return Icon(
        isBoss ? Icons.military_tech_rounded : Icons.check_rounded,
        color: Colors.white,
        size: isBoss ? 38 : 32,
      );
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
      padding: const EdgeInsets.symmetric(
        horizontal: 10,
        vertical: _companionVerticalPadding,
      ),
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
            size: _companionIconSize,
            color: JahatColors.foreground,
          ),
          const SizedBox(width: 4),
          Text(
            bubbleText,
            style: const TextStyle(
              fontFamily: 'IRANSans',
              fontSize: _companionFontSize,
              height: _companionLineHeight,
              fontWeight: FontWeight.bold,
              color: JahatColors.foreground,
            ),
          ),
          const SizedBox(width: 4),
          Icon(
            bubbleIcon,
            size: _companionIconSize,
            color: JahatColors.foreground,
          ),
        ],
      ),
    );
  }
}
