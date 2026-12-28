import 'dart:async';
import 'dart:io' show Platform;
import 'dart:math' as math;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:jahat/config/theme/app_typography.dart';
import 'package:jahat/widgets/hodhod/hodhod_controller.dart';
import 'package:jahat/widgets/hodhod/hodhod_pose.dart';
import 'package:jahat/widgets/hodhod/hodhod_svg_layers.dart';
import 'package:rive/rive.dart' as rive;

/// Duolingo-inspired interactive rigged Hodhod mascot animation widget.
///
/// Powered by the Rive state machine (`assets/images/hodhod.riv`, artboard
/// `HodhodArtboard`, state machine `HodhodStateMachine`) for all 9 canonical poses
/// (`wave`, `jump`, `talk`, `curious`, `reading`, `point`, `thumbsup`, `crest`, `neutral`),
/// with automatic vector rig fallback for headless widget tests (`FLUTTER_TEST`).
class HodhodAnimationWidget extends StatefulWidget {
  /// The active animation pose.
  final HodhodPose pose;

  /// Optional imperative controller.
  final HodhodController? controller;

  /// Rendered size (width and height) of the mascot stage.
  final double size;

  /// Speech bubble text. If null, uses the pose's default speech if [showSpeechBubble] is true.
  final String? speechText;

  /// Whether to display the Duolingo 3D speech bubble above the mascot.
  final bool showSpeechBubble;

  /// Callback when the speech bubble is tapped.
  final VoidCallback? onSpeechTap;

  /// Whether pupil gaze tracks mouse hover / touch dragging.
  final bool enableEyeTracking;

  /// Fixed gaze offset override in SVG coordinate units (-14..14, -11..11).
  final Offset? fixedLookOffset;

  /// Whether natural periodic eyelid blinking is enabled.
  final bool enableBlink;

  /// Whether tapping the mascot triggers the tickle / crest reaction.
  final bool enableTapToTickle;

  /// Whether to show the dynamic ground shadow.
  final bool showShadow;

  /// Whether to show the soft ambient radial glow behind Hodhod.
  final bool showGlow;

  /// Custom glow color (defaults to Jahat orange / blue mix).
  final Color? glowColor;

  /// Custom tap callback (invoked on mascot tap).
  final VoidCallback? onTap;

  /// How long the tickle / crest state lasts before reverting.
  final Duration petRevertDuration;

  /// Whether the mascot automatically reverts to the prior pose after [petRevertDuration].
  final bool autoRevertFromCrest;

  /// Tooltip message shown when hovering the mascot.
  final String? tooltip;

  /// Whether to render via the native Rive state machine (`assets/images/hodhod.riv`).
  final bool useRive;

  /// Rive asset path override (defaults to [HodhodPose.defaultRiveAsset]).
  final String riveAsset;

  const HodhodAnimationWidget({
    super.key,
    this.pose = HodhodPose.wave,
    this.controller,
    this.size = 280.0,
    this.speechText,
    this.showSpeechBubble = false,
    this.onSpeechTap,
    this.enableEyeTracking = true,
    this.fixedLookOffset,
    this.enableBlink = true,
    this.enableTapToTickle = true,
    this.showShadow = true,
    this.showGlow = true,
    this.glowColor,
    this.onTap,
    this.petRevertDuration = const Duration(milliseconds: 1350),
    this.autoRevertFromCrest = true,
    this.tooltip,
    this.useRive = false,
    this.riveAsset = HodhodPose.defaultRiveAsset,
  });

  @override
  State<HodhodAnimationWidget> createState() => _HodhodAnimationWidgetState();
}

class _HodhodAnimationWidgetState extends State<HodhodAnimationWidget>
    with TickerProviderStateMixin {
  late HodhodPose _activePose;
  HodhodPose? _previousPose;
  String? _currentSpeech;

  // Rive State Machine inputs
  final Map<HodhodPose, rive.BooleanInput?> _rivePoseBoolInputs = {};
  final Map<HodhodPose, rive.TriggerInput?> _rivePoseTriggerInputs = {};
  rive.BooleanInput? _rivePressedInput;
  rive.BooleanInput? _riveHoveredInput;

  // Normalized pupil offset (-14..14 dx, -11..11 dy in 1000x1000 SVG coordinates)
  Offset _pointerPupilOffset = Offset.zero;

  // Animation controllers (used for particle bursts and fallback rig)
  late final AnimationController _entranceController;
  late final AnimationController _loopController;
  late final AnimationController _blinkController;
  late final AnimationController _particleController;
  late final AnimationController _guardBlendController;

  Timer? _blinkTimer;
  Timer? _revertTimer;

  List<_BurstParticle> _particles = const [];
  final math.Random _rng = math.Random();

  static const Color _jahatOrange = Color(0xFFFA8100);
  static const Color _loginBlue = Color(0xFF4788F2);

  static bool get _isFlutterTest =>
      !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');

  @override
  void initState() {
    super.initState();
    _activePose = widget.controller?.pose ?? widget.pose;
    _currentSpeech = widget.speechText ?? widget.controller?.speechText;

    widget.controller?.addListener(_onControllerUpdate);

    // 1. Entrance spring pop (750ms)
    _entranceController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 750),
    )..forward();

    // 2. Loop controller
    _loopController = AnimationController(
      vsync: this,
      duration: _activePose.duration,
    );
    _applyLoopForPose(_activePose);

    // 3. Natural eyelid blink controller (150ms)
    _blinkController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 150),
    );
    if (widget.enableBlink) {
      _scheduleNextBlink();
    }

    // 4. Particle burst controller (950ms)
    _particleController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 950),
    );

    // 5. Smooth guard pose blend controller (260ms)
    _guardBlendController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 260),
    );
    if (_activePose == HodhodPose.guard) {
      _guardBlendController.value = 1.0;
    }
  }

  void _bindRiveStateMachine(rive.RiveLoaded state) {
    final sm = state.controller.stateMachine;
    for (final pose in HodhodPose.values) {
      // ignore: deprecated_member_use
      _rivePoseBoolInputs[pose] = sm.boolean(pose.riveBoolInputName);
      // ignore: deprecated_member_use
      _rivePoseTriggerInputs[pose] = sm.trigger(pose.riveTriggerInputName);
    }
    // ignore: deprecated_member_use
    _rivePressedInput = sm.boolean('isPressed');
    // ignore: deprecated_member_use
    _riveHoveredInput = sm.boolean('isHovered');

    _syncRivePose(_activePose);
  }

  void _syncRivePose(HodhodPose targetPose) {
    for (final entry in _rivePoseBoolInputs.entries) {
      entry.value?.value = (entry.key == targetPose);
    }
    _rivePoseTriggerInputs[targetPose]?.fire();
  }

  int _lastBurstTrigger = 0;

  void _onControllerUpdate() {
    if (!mounted || widget.controller == null) return;
    final ctrl = widget.controller!;

    bool spawnedParticles = false;
    if (ctrl.speechText != _currentSpeech) {
      setState(() {
        _currentSpeech = ctrl.speechText;
      });
    }
    if (ctrl.burstTrigger > _lastBurstTrigger) {
      _lastBurstTrigger = ctrl.burstTrigger;
      _spawnParticles(customEmojis: ctrl.burstEmojis);
      spawnedParticles = true;
    }
    if (ctrl.pose != _activePose) {
      _setPose(ctrl.pose, spawnParticles: !spawnedParticles);
    }
  }

  @override
  void didUpdateWidget(covariant HodhodAnimationWidget oldWidget) {
    super.didUpdateWidget(oldWidget);

    if (oldWidget.controller != widget.controller) {
      oldWidget.controller?.removeListener(_onControllerUpdate);
      widget.controller?.addListener(_onControllerUpdate);
    }

    if (widget.pose != oldWidget.pose && widget.pose != _activePose) {
      _setPose(widget.pose);
    }

    if (widget.controller == null &&
        widget.speechText != oldWidget.speechText &&
        widget.speechText != _currentSpeech) {
      setState(() {
        _currentSpeech = widget.speechText;
      });
    }

    if (widget.enableBlink != oldWidget.enableBlink) {
      if (widget.enableBlink) {
        _scheduleNextBlink();
      } else {
        _blinkTimer?.cancel();
      }
    }
  }

  void _applyLoopForPose(HodhodPose pose) {
    _loopController.duration = pose.duration;
    if (pose == HodhodPose.jump || pose == HodhodPose.crest) {
      _loopController.forward(from: 0.0);
    } else if (pose.isReverseLoop) {
      _loopController.repeat(reverse: true);
    } else {
      _loopController.repeat(reverse: false);
    }
  }

  void _setPose(HodhodPose nextPose, {bool spawnParticles = true}) {
    _revertTimer?.cancel();
    setState(() {
      if (_activePose != HodhodPose.crest &&
          _activePose != HodhodPose.jump &&
          _activePose != HodhodPose.guard) {
        _previousPose = _activePose;
      }
      _activePose = nextPose;
    });
    _applyLoopForPose(nextPose);
    _syncRivePose(nextPose);

    if (nextPose == HodhodPose.guard) {
      _guardBlendController.forward(from: 0.0);
    } else {
      _guardBlendController.reset();
    }

    if (spawnParticles &&
        (nextPose == HodhodPose.jump || nextPose == HodhodPose.crest)) {
      _spawnParticles();
    }

    // When no external controller is attached, manage self-revert internally
    if (widget.controller == null &&
        (nextPose == HodhodPose.crest ||
            nextPose == HodhodPose.jump ||
            nextPose == HodhodPose.guard) &&
        widget.autoRevertFromCrest) {
      _revertTimer = Timer(widget.petRevertDuration, () {
        if (mounted &&
            (_activePose == HodhodPose.crest ||
                _activePose == HodhodPose.jump ||
                _activePose == HodhodPose.guard)) {
          final target = _previousPose ?? widget.pose;
          _setPose(target);
        }
      });
    }
  }

  void _handleTickle() {
    HapticFeedback.lightImpact();
    _setPose(HodhodPose.crest);
    _spawnParticles(customEmojis: const ['✨', '🧡', '⭐', '🎓', '💫']);
  }

  void _scheduleNextBlink() {
    _blinkTimer?.cancel();
    final delayMs = 2800 + _rng.nextInt(2200);
    _blinkTimer = Timer(Duration(milliseconds: delayMs), () async {
      if (!mounted) return;
      try {
        await _blinkController.forward(from: 0.0);
        if (!mounted) return;
        await _blinkController.reverse();
      } catch (_) {}
      if (mounted && widget.enableBlink) _scheduleNextBlink();
    });
  }

  void _spawnParticles({List<String>? customEmojis}) {
    final emojis =
        customEmojis ?? const ['✨', '🧡', '⭐', '🎓', '💫', '🎉', '🔥'];
    if (emojis.isEmpty) {
      setState(() => _particles = const []);
      return;
    }
    const count = 12;

    final generated = List<_BurstParticle>.generate(count, (i) {
      final angle = (math.pi * 2 * i) / count + (_rng.nextDouble() * 0.4 - 0.2);
      final distance = 75.0 + _rng.nextDouble() * 85.0;
      return _BurstParticle(
        emoji: emojis[i % emojis.length],
        dx: math.cos(angle) * distance,
        dy: math.sin(angle) * distance - 24.0,
        rotation: (_rng.nextDouble() * 1.4 - 0.7),
      );
    });

    setState(() => _particles = generated);
    _particleController.forward(from: 0.0);
  }

  void _updateEyeTracking(Offset localPosition, Size areaSize) {
    if (!widget.enableEyeTracking) return;
    final center = Offset(areaSize.width * 0.5, areaSize.height * 0.38);
    final dx = localPosition.dx - center.dx;
    final dy = localPosition.dy - center.dy;
    final dist = math.sqrt(dx * dx + dy * dy);
    if (dist < 1.0) return;
    final factor = (dist / 180.0).clamp(0.0, 1.0);
    final tx = (dx / dist) * 14.0 * factor;
    final ty = (dy / dist) * 11.0 * factor;
    setState(() {
      _pointerPupilOffset = Offset(tx, ty);
    });
  }

  @override
  void dispose() {
    widget.controller?.removeListener(_onControllerUpdate);
    _blinkTimer?.cancel();
    _revertTimer?.cancel();
    _entranceController.dispose();
    _loopController.dispose();
    _blinkController.dispose();
    _particleController.dispose();
    _guardBlendController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final effectiveSpeech =
        _currentSpeech ??
        (widget.showSpeechBubble ? _activePose.defaultSpeech : null);

    final stage = SizedBox(
      width: widget.size,
      height: widget.size,
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          // Soft radial glow
          if (widget.showGlow) _buildRadialGlow(),

          // Rive Character Stage (with vector rig fallback in FLUTTER_TEST)
          _buildCharacterStage(),

          // Particle burst layer
          _buildParticleBurstLayer(),
        ],
      ),
    );

    final bool hasTapAction = widget.onTap != null || widget.enableTapToTickle;

    final Widget stageWithTap = hasTapAction
        ? GestureDetector(
            behavior: HitTestBehavior.translucent,
            onTapDown: (_) => _rivePressedInput?.value = true,
            onTapUp: (_) => _rivePressedInput?.value = false,
            onTapCancel: () => _rivePressedInput?.value = false,
            onTap: () {
              widget.onTap?.call();
              if (widget.enableTapToTickle && widget.controller == null) {
                _handleTickle();
              }
            },
            child: stage,
          )
        : stage;

    final interactiveStage = widget.enableEyeTracking
        ? LayoutBuilder(
            builder: (context, constraints) {
              return MouseRegion(
                onEnter: (_) => _riveHoveredInput?.value = true,
                onExit: (_) => _riveHoveredInput?.value = false,
                onHover: (e) => _updateEyeTracking(
                  e.localPosition,
                  Size(widget.size, widget.size),
                ),
                child: GestureDetector(
                  behavior: HitTestBehavior.translucent,
                  onPanUpdate: (d) => _updateEyeTracking(
                    d.localPosition,
                    Size(widget.size, widget.size),
                  ),
                  child: stageWithTap,
                ),
              );
            },
          )
        : stageWithTap;

    final wrappedWithTooltip = widget.tooltip != null
        ? Tooltip(message: widget.tooltip!, child: interactiveStage)
        : interactiveStage;

    if (effectiveSpeech == null || !widget.showSpeechBubble) {
      return wrappedWithTooltip;
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        _buildSpeechBubble(effectiveSpeech),
        const SizedBox(height: 10),
        wrappedWithTooltip,
      ],
    );
  }

  static final Map<String, rive.FileLoader> _fileLoaderCache = {};

  static rive.FileLoader _getFileLoader(String asset) {
    return _fileLoaderCache.putIfAbsent(
      asset,
      () => rive.FileLoader.fromAsset(asset, riveFactory: rive.Factory.flutter),
    );
  }

  Widget _buildCharacterStage() {
    if (!widget.useRive || _isFlutterTest) {
      return _buildRigStage();
    }

    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: rive.RiveWidgetBuilder(
        fileLoader: _getFileLoader(widget.riveAsset),
        artboardSelector: const rive.ArtboardNamed(HodhodPose.defaultArtboard),
        stateMachineSelector: const rive.StateMachineNamed(
          HodhodPose.defaultStateMachine,
        ),
        onLoaded: _bindRiveStateMachine,
        builder: (context, state) {
          if (state is rive.RiveLoaded) {
            return rive.RiveWidget(
              controller: state.controller,
              fit: rive.Fit.contain,
              hitTestBehavior: rive.RiveHitTestBehavior.none,
            );
          }
          return _buildRigStage();
        },
      ),
    );
  }

  Widget _buildRadialGlow() {
    final glow = widget.glowColor ?? _jahatOrange;
    return Container(
      width: widget.size * 0.75,
      height: widget.size * 0.75,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(
          colors: [
            glow.withValues(alpha: 0.18),
            _loginBlue.withValues(alpha: 0.08),
            Colors.transparent,
          ],
        ),
      ),
    );
  }

  Widget _buildSpeechBubble(String text) {
    return GestureDetector(
      onTap: widget.onSpeechTap,
      child: AnimatedSwitcher(
        duration: const Duration(milliseconds: 320),
        transitionBuilder: (child, animation) {
          return ScaleTransition(
            scale: CurvedAnimation(parent: animation, curve: Curves.elasticOut),
            alignment: Alignment.bottomCenter,
            child: FadeTransition(opacity: animation, child: child),
          );
        },
        child: Column(
          key: ValueKey<String>(text),
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              constraints: BoxConstraints(
                maxWidth: math.max(220.0, widget.size * 1.3),
              ),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: const Color(0xFFE2E8F0), width: 2),
                boxShadow: const [
                  BoxShadow(
                    color: Color(0xFFD1D5DB),
                    offset: Offset(0, 4),
                    blurRadius: 0,
                  ),
                ],
              ),
              child: Text(
                text,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: 'IRANSans',
                  fontFamilyFallback: jahatEmojiFontFallback,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF1E293B),
                  height: 1.45,
                ),
              ),
            ),
            Transform.translate(
              offset: const Offset(0, -5),
              child: Transform.rotate(
                angle: math.pi / 4,
                child: Container(
                  width: 12,
                  height: 12,
                  decoration: const BoxDecoration(
                    color: Colors.white,
                    border: Border(
                      right: BorderSide(color: Color(0xFFE2E8F0), width: 2),
                      bottom: BorderSide(color: Color(0xFFE2E8F0), width: 2),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRigStage() {
    return AnimatedBuilder(
      animation: Listenable.merge([
        _entranceController,
        _loopController,
        _blinkController,
        _guardBlendController,
      ]),
      builder: (context, _) {
        final metrics = _computeRigMetrics(
          pose: _activePose,
          loopT: _loopController.value,
          entranceT: _entranceController.value,
          blinkT: _blinkController.value,
          guardT: _guardBlendController.value,
        );

        final pupilOffset =
            widget.fixedLookOffset ??
            (_pointerPupilOffset != Offset.zero
                ? _pointerPupilOffset
                : metrics.defaultLookOffset);

        final leftPupilFinal = pupilOffset + metrics.leftPupilDisplacement;
        final rightPupilFinal = pupilOffset + metrics.rightPupilDisplacement;

        return FittedBox(
          fit: BoxFit.contain,
          child: SizedBox(
            width: 1000,
            height: 1000,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                // 1. Dynamic Ground Shadow
                if (widget.showShadow)
                  _OriginTransform(
                    origin: const Offset(520, 924),
                    scaleX: metrics.shadowScale,
                    scaleY: metrics.shadowScale,
                    child: Opacity(
                      opacity: metrics.shadowOpacity.clamp(0.0, 1.0),
                      child: SvgPicture.string(
                        HodhodSvgLayers.groundShadow,
                        width: 1000,
                        height: 1000,
                      ),
                    ),
                  ),

                // 2. Confetti & Sparkles Layer (Active in jump)
                if (_activePose == HodhodPose.jump)
                  Opacity(
                    opacity: metrics.confettiOpacity,
                    child: SvgPicture.string(
                      HodhodSvgLayers.confetti,
                      width: 1000,
                      height: 1000,
                    ),
                  ),

                // 3. Root Character Group
                _OriginTransform(
                  origin: const Offset(520, 890),
                  translateX: metrics.rootTranslateX,
                  translateY: metrics.rootTranslateY,
                  scaleX: metrics.rootScaleX,
                  scaleY: metrics.rootScaleY,
                  rotationRad: metrics.rootRotationRad,
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      // 3A. Feet
                      _OriginTransform(
                        origin: const Offset(439, 890),
                        rotationRad: metrics.leftFootRotationRad,
                        child: SvgPicture.string(
                          HodhodSvgLayers.leftFoot,
                          width: 1000,
                          height: 1000,
                        ),
                      ),
                      _OriginTransform(
                        origin: const Offset(601, 890),
                        rotationRad: metrics.rightFootRotationRad,
                        child: SvgPicture.string(
                          HodhodSvgLayers.rightFoot,
                          width: 1000,
                          height: 1000,
                        ),
                      ),

                      // 3B. Upper Body Hierarchy
                      _OriginTransform(
                        origin: const Offset(525, 720),
                        rotationRad: metrics.upperBodyTiltRad,
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: [
                            // Crest Feathers (9 individually fanned & rigged feathers)
                            _OriginTransform(
                              origin: const Offset(525, 360),
                              rotationRad: metrics.crestBobRad,
                              scaleX: metrics.crestScale,
                              scaleY: metrics.crestScale,
                              child: Stack(
                                clipBehavior: Clip.none,
                                children: [
                                  for (int i = 0; i < 9; i++)
                                    _buildFeather(i, metrics.crestFanned),
                                ],
                              ),
                            ),

                            // Torso, Head & Bandana
                            SvgPicture.string(
                              HodhodSvgLayers.bodyCore,
                              width: 1000,
                              height: 1000,
                            ),

                            // Rosy Cheek Blushes
                            Opacity(
                              opacity: metrics.cheekOpacity,
                              child: SvgPicture.string(
                                HodhodSvgLayers.cheeks,
                                width: 1000,
                                height: 1000,
                              ),
                            ),

                            // Dynamic Wings
                            ..._buildWings(metrics),

                            // Eyebrows
                            _OriginTransform(
                              origin: const Offset(415, 405),
                              translateY: metrics.leftBrowTranslateY,
                              rotationRad: metrics.leftBrowRotationRad,
                              child: SvgPicture.string(
                                metrics.useLoweredLeftBrow
                                    ? HodhodSvgLayers.leftEyebrowThinking
                                    : HodhodSvgLayers.leftEyebrow,
                                width: 1000,
                                height: 1000,
                              ),
                            ),
                            _OriginTransform(
                              origin: const Offset(635, 405),
                              translateY: metrics.rightBrowTranslateY,
                              rotationRad: metrics.rightBrowRotationRad,
                              child: SvgPicture.string(
                                HodhodSvgLayers.rightEyebrow,
                                width: 1000,
                                height: 1000,
                              ),
                            ),

                            // Left Eye
                            _OriginTransform(
                              origin: const Offset(423, 512),
                              scaleY: metrics.leftEyeBlinkScaleY,
                              child: Stack(
                                children: [
                                  SvgPicture.string(
                                    HodhodSvgLayers.leftEyeSclera,
                                    width: 1000,
                                    height: 1000,
                                  ),
                                  Transform.translate(
                                    offset: leftPupilFinal,
                                    child: SvgPicture.string(
                                      HodhodSvgLayers.leftPupil,
                                      width: 1000,
                                      height: 1000,
                                    ),
                                  ),
                                ],
                              ),
                            ),

                            // Right Eye
                            if (metrics.rightEyeWink)
                              SvgPicture.string(
                                HodhodSvgLayers.rightEyeWink,
                                width: 1000,
                                height: 1000,
                              )
                            else
                              _OriginTransform(
                                origin: const Offset(627, 512),
                                scaleY: metrics.rightEyeBlinkScaleY,
                                child: Stack(
                                  children: [
                                    SvgPicture.string(
                                      HodhodSvgLayers.rightEyeSclera,
                                      width: 1000,
                                      height: 1000,
                                    ),
                                    Transform.translate(
                                      offset: rightPupilFinal,
                                      child: SvgPicture.string(
                                        HodhodSvgLayers.rightPupil,
                                        width: 1000,
                                        height: 1000,
                                      ),
                                    ),
                                  ],
                                ),
                              ),

                            // Reading Glasses (active in reading pose)
                            if (metrics.showGlasses)
                              SvgPicture.string(
                                HodhodSvgLayers.readingGlasses,
                                width: 1000,
                                height: 1000,
                              ),

                            // Beak Variant
                            _buildBeak(metrics),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildFeather(int index, bool isFanned) {
    const fanAnglesDeg = [-14.0, -10.0, -7.0, -3.5, 0.0, 3.5, 7.0, 10.0, 14.0];
    const fanDy = [-8.0, -10.0, -12.0, -14.0, -16.0, -14.0, -12.0, -10.0, -8.0];

    final angleRad = isFanned ? (fanAnglesDeg[index] * math.pi / 180.0) : 0.0;
    final dy = isFanned ? fanDy[index] : 0.0;
    final scale = (isFanned && index == 4) ? 1.04 : 1.0;

    return _OriginTransform(
      origin: const Offset(525, 380),
      translateY: dy,
      rotationRad: angleRad,
      scaleX: scale,
      scaleY: scale,
      child: SvgPicture.string(
        HodhodSvgLayers.feathers[index],
        width: 1000,
        height: 1000,
      ),
    );
  }

  List<Widget> _buildWings(_RigFrameMetrics metrics) {
    switch (_activePose) {
      case HodhodPose.reading:
        return [
          SvgPicture.string(
            HodhodSvgLayers.tabletAndWings,
            width: 1000,
            height: 1000,
          ),
        ];

      case HodhodPose.curious:
        return [
          _OriginTransform(
            origin: const Offset(722, 600),
            translateY: metrics.rightWingTranslateY,
            rotationRad: metrics.rightWingRotationRad,
            child: SvgPicture.string(
              HodhodSvgLayers.rightWingResting,
              width: 1000,
              height: 1000,
            ),
          ),
          SvgPicture.string(
            HodhodSvgLayers.leftWingThinking,
            width: 1000,
            height: 1000,
          ),
        ];

      case HodhodPose.point:
        return [
          SvgPicture.string(
            HodhodSvgLayers.rightWingPointing,
            width: 1000,
            height: 1000,
          ),
          _OriginTransform(
            origin: const Offset(322, 608),
            rotationRad: metrics.leftWingRotationRad,
            child: SvgPicture.string(
              HodhodSvgLayers.leftWingResting,
              width: 1000,
              height: 1000,
            ),
          ),
        ];

      case HodhodPose.thumbsup:
        return [
          _OriginTransform(
            origin: const Offset(722, 600),
            translateY: metrics.rightWingTranslateY,
            rotationRad: metrics.rightWingRotationRad,
            child: SvgPicture.string(
              HodhodSvgLayers.rightWingResting,
              width: 1000,
              height: 1000,
            ),
          ),
          SvgPicture.string(
            HodhodSvgLayers.leftWingThumbsUp,
            width: 1000,
            height: 1000,
          ),
        ];

      case HodhodPose.guard:
        return [
          // Right Guard Wing (raised across chest)
          _OriginTransform(
            origin: const Offset(722, 600),
            translateY: metrics.rightWingTranslateY,
            rotationRad: metrics.rightWingRotationRad,
            child: SvgPicture.string(
              HodhodSvgLayers.rightWingGuard,
              width: 1000,
              height: 1000,
            ),
          ),
          // Left Guard Wing (crossed in front of right wing)
          _OriginTransform(
            origin: const Offset(322, 608),
            translateY: metrics.leftWingTranslateY,
            rotationRad: metrics.leftWingRotationRad,
            child: SvgPicture.string(
              HodhodSvgLayers.leftWingGuard,
              width: 1000,
              height: 1000,
            ),
          ),
        ];

      default:
        return [
          // Right Wing
          _OriginTransform(
            origin: const Offset(722, 600),
            translateY: metrics.rightWingTranslateY,
            rotationRad: metrics.rightWingRotationRad,
            child: SvgPicture.string(
              HodhodSvgLayers.rightWingResting,
              width: 1000,
              height: 1000,
            ),
          ),
          // Left Wing
          _OriginTransform(
            origin: const Offset(322, 608),
            rotationRad: metrics.leftWingRotationRad,
            child: SvgPicture.string(
              HodhodSvgLayers.leftWingResting,
              width: 1000,
              height: 1000,
            ),
          ),
        ];
    }
  }

  Widget _buildBeak(_RigFrameMetrics metrics) {
    final beakString = switch (metrics.beakType) {
      _BeakVariant.smile => HodhodSvgLayers.beakSmile,
      _BeakVariant.closed => HodhodSvgLayers.beakClosed,
      _BeakVariant.side => HodhodSvgLayers.beakSide,
      _BeakVariant.longNatural => HodhodSvgLayers.beakLong,
    };

    if (metrics.beakScaleY != 1.0) {
      return _OriginTransform(
        origin: const Offset(527, 522),
        scaleY: metrics.beakScaleY,
        child: SvgPicture.string(beakString, width: 1000, height: 1000),
      );
    }

    return SvgPicture.string(beakString, width: 1000, height: 1000);
  }

  Widget _buildParticleBurstLayer() {
    return AnimatedBuilder(
      animation: _particleController,
      builder: (context, _) {
        final t = _particleController.value;
        if (t <= 0.0 || t >= 1.0 || _particles.isEmpty) {
          return const SizedBox.shrink();
        }
        final ease = Curves.easeOutCubic.transform(t);
        final opacity = t < 0.7 ? 1.0 : (1.0 - (t - 0.7) / 0.3);
        final scale = 0.5 + 0.65 * ease;

        return IgnorePointer(
          child: Stack(
            alignment: Alignment.center,
            children: _particles.map((p) {
              return Transform.translate(
                offset: Offset(p.dx * ease, p.dy * ease),
                child: Transform.rotate(
                  angle: p.rotation * ease,
                  child: Transform.scale(
                    scale: scale,
                    child: Opacity(
                      opacity: opacity.clamp(0.0, 1.0),
                      child: _buildParticleGlyph(p.emoji),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        );
      },
    );
  }

  Widget _buildParticleGlyph(String emoji) {
    final (IconData icon, Color color)? mapped = switch (emoji) {
      '✨' || '💫' => (Icons.auto_awesome_rounded, const Color(0xFFF59E0B)),
      '🧡' => (Icons.favorite_rounded, const Color(0xFFFA8100)),
      '⭐' => (Icons.star_rounded, const Color(0xFFFFCB00)),
      '🎓' => (Icons.school_rounded, const Color(0xFF2D38C8)),
      '🎉' => (Icons.celebration_rounded, const Color(0xFF10B981)),
      '🔥' => (Icons.local_fire_department_rounded, const Color(0xFFEF4444)),
      _ => null,
    };
    if (mapped != null) {
      return Icon(mapped.$1, size: 22, color: mapped.$2);
    }
    return Text(
      emoji,
      style: const TextStyle(
        fontSize: 22,
        fontFamilyFallback: jahatEmojiFontFallback,
      ),
    );
  }

  _RigFrameMetrics _computeRigMetrics({
    required HodhodPose pose,
    required double loopT,
    required double entranceT,
    required double blinkT,
    required double guardT,
  }) {
    final m = _RigFrameMetrics();
    const deg = math.pi / 180.0;
    final smoothT = Curves.easeInOutSine.transform(loopT);

    // Eyelid blink scaleY (1.0 open -> 0.06 closed)
    final blinkScale = 1.0 - 0.94 * Curves.easeInOut.transform(blinkT);
    m.leftEyeBlinkScaleY = blinkScale;
    m.rightEyeBlinkScaleY = blinkScale;

    switch (pose) {
      case HodhodPose.wave:
        m.rootTranslateY = -10.0 * smoothT;
        m.rootScaleX = 1.0 - 0.015 * smoothT;
        m.rootScaleY = 1.0 + 0.018 * smoothT;
        m.leftWingRotationRad = (94.0 + 28.0 * smoothT) * deg;
        m.rightWingRotationRad = (-5.0 * smoothT) * deg;
        m.rightWingTranslateY = -4.0 * smoothT;
        m.crestBobRad = (-2.0 + 4.5 * smoothT) * deg;
        m.crestScale = 1.0 + 0.035 * smoothT;
        m.leftBrowTranslateY = -10.0 * smoothT;
        m.rightBrowTranslateY = -10.0 * smoothT;
        m.shadowScale = 1.0 - 0.09 * smoothT;
        m.shadowOpacity = 0.22 - 0.07 * smoothT;
        m.crestFanned = true;
        m.beakType = _BeakVariant.smile;
        m.cheekOpacity = 0.35;
        break;

      case HodhodPose.jump:
        final t = loopT;
        if (t < 0.20) {
          final k = t / 0.20;
          m.rootTranslateY = 16.0 * k;
          m.rootScaleX = 1.0 + 0.08 * k;
          m.rootScaleY = 1.0 - 0.10 * k;
          m.shadowScale = 1.0 + 0.15 * k;
          m.shadowOpacity = 0.24;
          m.leftWingRotationRad = 20.0 * deg;
          m.rightWingRotationRad = -20.0 * deg;
        } else if (t < 0.50) {
          final k = (t - 0.20) / 0.30;
          m.rootTranslateY = 16.0 - 110.0 * k;
          m.rootScaleX = 1.08 - 0.16 * k;
          m.rootScaleY = 0.90 + 0.22 * k;
          m.leftWingRotationRad = (20.0 + 106.0 * k) * deg;
          m.rightWingRotationRad = (-20.0 - 106.0 * k) * deg;
          m.leftFootRotationRad = (24.0 * k) * deg;
          m.rightFootRotationRad = (-24.0 * k) * deg;
          m.shadowScale = 1.15 - 0.40 * k;
          m.shadowOpacity = 0.24 - 0.12 * k;
        } else if (t < 0.65) {
          final k = (t - 0.50) / 0.15;
          m.rootTranslateY = -94.0 + 10.0 * math.sin(k * math.pi);
          m.leftWingRotationRad = (126.0 + 8.0 * math.sin(k * math.pi)) * deg;
          m.rightWingRotationRad = (-126.0 - 8.0 * math.sin(k * math.pi)) * deg;
          m.leftFootRotationRad = 24.0 * deg;
          m.rightFootRotationRad = -24.0 * deg;
          m.shadowScale = 0.75;
          m.shadowOpacity = 0.12;
        } else if (t < 0.85) {
          final k = (t - 0.65) / 0.20;
          m.rootTranslateY = -94.0 * (1.0 - k) + 12.0 * k;
          m.rootScaleX = 0.92 + 0.16 * k;
          m.rootScaleY = 1.12 - 0.18 * k;
          m.leftWingRotationRad = (126.0 * (1.0 - k)) * deg;
          m.rightWingRotationRad = (-126.0 * (1.0 - k)) * deg;
          m.leftFootRotationRad = (24.0 * (1.0 - k)) * deg;
          m.rightFootRotationRad = (-24.0 * (1.0 - k)) * deg;
          m.shadowScale = 0.75 + 0.35 * k;
          m.shadowOpacity = 0.12 + 0.10 * k;
        } else {
          final k = (t - 0.85) / 0.15;
          m.rootTranslateY = 12.0 * (1.0 - k);
          m.rootScaleX = 1.08 - 0.08 * k;
          m.rootScaleY = 0.94 + 0.06 * k;
          m.shadowScale = 1.10 - 0.10 * k;
          m.shadowOpacity = 0.22;
        }
        m.crestFanned = true;
        m.crestScale = 1.08;
        m.beakType = _BeakVariant.smile;
        m.cheekOpacity = 0.65;
        m.confettiOpacity = 0.85;
        break;

      case HodhodPose.talk:
        m.rootTranslateY = -8.0 * smoothT;
        m.rootScaleY = 1.0 + 0.015 * smoothT;
        m.leftWingRotationRad =
            (96.0 + 18.0 * math.sin(loopT * math.pi * 2)) * deg;
        m.crestBobRad = (-1.0 + 3.0 * smoothT) * deg;
        m.beakScaleY = 0.85 + 0.25 * math.sin(loopT * math.pi * 6).abs();
        m.beakType = _BeakVariant.side;
        m.crestFanned = true;
        m.cheekOpacity = 0.40;
        break;

      case HodhodPose.curious:
        m.rootTranslateY = -7.0 * smoothT;
        m.upperBodyTiltRad = (-4.5 + 1.2 * smoothT) * deg;
        m.rightWingRotationRad = (-4.0 * smoothT) * deg;
        m.crestBobRad = -2.5 * deg;
        m.useLoweredLeftBrow = true;
        m.rightBrowTranslateY = -14.0 * smoothT;
        m.defaultLookOffset = const Offset(16.0, -14.0);
        m.beakType = _BeakVariant.closed;
        m.crestFanned = true;
        m.cheekOpacity = 0.30;
        break;

      case HodhodPose.reading:
        m.rootTranslateY = -7.0 * smoothT;
        m.rootScaleY = 1.0 + 0.012 * smoothT;
        m.showGlasses = true;
        m.leftPupilDisplacement = const Offset(10.0, 20.0);
        m.rightPupilDisplacement = const Offset(-10.0, 20.0);
        m.beakType = _BeakVariant.closed;
        m.crestFanned = true;
        m.cheekOpacity = 0.30;
        break;

      case HodhodPose.point:
        m.rootTranslateY = -9.0 * smoothT;
        m.rootScaleX = 1.015 - 0.015 * smoothT;
        m.leftWingRotationRad = (15.0 + 5.0 * smoothT) * deg;
        m.defaultLookOffset = const Offset(12.0, 0.0);
        m.beakType = _BeakVariant.side;
        m.crestFanned = true;
        m.cheekOpacity = 0.40;
        break;

      case HodhodPose.thumbsup:
        m.rootTranslateY = -12.0 * smoothT;
        m.rootScaleX = 1.0 + 0.02 * smoothT;
        m.rightEyeWink = true;
        m.rightWingRotationRad = (-6.0 * smoothT) * deg;
        m.beakType = _BeakVariant.smile;
        m.crestFanned = true;
        m.cheekOpacity = 0.60;
        break;

      case HodhodPose.crest:
        final t = loopT;
        if (t < 0.25) {
          final k = t / 0.25;
          m.rootTranslateY = 10.0 * k;
          m.rootScaleX = 1.0 + 0.05 * k;
          m.rootScaleY = 1.0 - 0.06 * k;
        } else if (t < 0.65) {
          final k = (t - 0.25) / 0.40;
          m.rootTranslateY = 10.0 - 46.0 * k;
          m.rootScaleX = 1.05 - 0.09 * k;
          m.rootScaleY = 0.94 + 0.11 * k;
        } else {
          final k = (t - 0.65) / 0.35;
          m.rootTranslateY = -36.0 * (1.0 - k);
          m.rootScaleX = 0.96 + 0.04 * k;
          m.rootScaleY = 1.05 - 0.05 * k;
        }
        m.leftWingRotationRad = (94.0 + 30.0 * math.sin(t * math.pi * 2)) * deg;
        m.rightWingRotationRad = (-38.0 * math.sin(t * math.pi)) * deg;
        m.crestScale = 1.06;
        m.crestFanned = true;
        m.beakType = _BeakVariant.smile;
        m.cheekOpacity = 0.75;
        m.shadowScale = 1.0;
        m.shadowOpacity = 0.18;
        break;

      case HodhodPose.neutral:
        m.rootTranslateY = -6.0 * smoothT;
        m.rootScaleY = 1.0 + 0.012 * smoothT;
        m.leftWingRotationRad = 0.0;
        m.rightWingRotationRad = 0.0;
        m.crestBobRad = 0.0;
        m.crestFanned = true;
        m.beakType = _BeakVariant.longNatural;
        m.cheekOpacity = 0.25;
        break;

      case HodhodPose.guard:
        final blend = Curves.easeOutCubic.transform(guardT);
        final shake = math.sin(loopT * math.pi * 2);
        m.rootTranslateY = 14.0 * blend + 3.0 * smoothT;
        m.rootTranslateX = 5.0 * blend * shake;
        m.rootScaleX = 1.0 + 0.04 * blend;
        m.rootScaleY = 1.0 - 0.05 * blend;
        m.upperBodyTiltRad = (-4.0 * blend + 2.5 * shake * blend) * deg;
        m.leftWingRotationRad =
            (-34.0 * (1.0 - blend) + 3.5 * smoothT * blend) * deg;
        m.rightWingRotationRad =
            (34.0 * (1.0 - blend) - 3.5 * smoothT * blend) * deg;
        m.leftWingTranslateY = -12.0 * blend - 4.0 * smoothT * blend;
        m.rightWingTranslateY = -12.0 * blend - 4.0 * smoothT * blend;
        m.leftBrowTranslateY = 10.0 * blend;
        m.rightBrowTranslateY = 10.0 * blend;
        m.leftBrowRotationRad = 14.0 * blend * deg;
        m.rightBrowRotationRad = -14.0 * blend * deg;
        m.leftEyeBlinkScaleY = math.min(blinkScale, 1.0 - 0.30 * blend);
        m.rightEyeBlinkScaleY = math.min(blinkScale, 1.0 - 0.30 * blend);
        m.defaultLookOffset = Offset(-8.0 * blend, -4.0 * blend);
        m.crestScale = 1.0 - 0.05 * blend;
        m.crestBobRad = (-5.0 * blend + 2.0 * shake * blend) * deg;
        m.crestFanned = false;
        m.beakType = _BeakVariant.closed;
        m.cheekOpacity = 0.55 * blend + 0.35 * (1.0 - blend);
        m.shadowScale = 1.0 + 0.06 * blend;
        m.shadowOpacity = 0.24;
        break;
    }

    // Apply initial entrance spring pop
    if (entranceT < 1.0) {
      final t = entranceT;
      if (t < 0.55) {
        final k = Curves.easeOutCubic.transform(t / 0.55);
        m.rootTranslateY += 90.0 * (1.0 - k) - 28.0 * k;
        m.rootScaleX *= 1.18 - 0.25 * k;
        m.rootScaleY *= 0.75 + 0.33 * k;
      } else if (t < 0.78) {
        final k = (t - 0.55) / 0.23;
        m.rootTranslateY += -28.0 * (1.0 - k) + 8.0 * k;
        m.rootScaleX *= 0.93 + 0.11 * k;
        m.rootScaleY *= 1.08 - 0.12 * k;
      } else {
        final k = (t - 0.78) / 0.22;
        m.rootTranslateY += 8.0 * (1.0 - k);
        m.rootScaleX *= 1.04 - 0.04 * k;
        m.rootScaleY *= 0.96 + 0.04 * k;
      }
    }

    return m;
  }
}

enum _BeakVariant { smile, closed, side, longNatural }

class _RigFrameMetrics {
  double rootTranslateX = 0.0;
  double rootTranslateY = 0.0;
  double rootScaleX = 1.0;
  double rootScaleY = 1.0;
  double rootRotationRad = 0.0;

  double leftFootRotationRad = 0.0;
  double rightFootRotationRad = 0.0;

  double upperBodyTiltRad = 0.0;

  double crestBobRad = 0.0;
  double crestScale = 1.0;
  bool crestFanned = true;

  double leftWingRotationRad = 108.0 * math.pi / 180.0;
  double leftWingTranslateY = 0.0;
  double rightWingRotationRad = 0.0;
  double rightWingTranslateY = 0.0;

  double leftBrowTranslateY = 0.0;
  double rightBrowTranslateY = 0.0;
  double leftBrowRotationRad = 0.0;
  double rightBrowRotationRad = 0.0;
  bool useLoweredLeftBrow = false;

  double leftEyeBlinkScaleY = 1.0;
  double rightEyeBlinkScaleY = 1.0;
  bool rightEyeWink = false;
  bool showGlasses = false;

  Offset defaultLookOffset = Offset.zero;
  Offset leftPupilDisplacement = Offset.zero;
  Offset rightPupilDisplacement = Offset.zero;

  _BeakVariant beakType = _BeakVariant.smile;
  double beakScaleY = 1.0;

  double shadowScale = 1.0;
  double shadowOpacity = 0.20;
  double cheekOpacity = 0.35;
  double confettiOpacity = 0.0;
}

class _BurstParticle {
  final String emoji;
  final double dx;
  final double dy;
  final double rotation;

  const _BurstParticle({
    required this.emoji,
    required this.dx,
    required this.dy,
    required this.rotation,
  });
}

/// Applies translation, rotation, and scale around an exact coordinate [origin]
/// inside the 1000x1000 vector artboard space.
class _OriginTransform extends StatelessWidget {
  final Offset origin;
  final double translateX;
  final double translateY;
  final double rotationRad;
  final double scaleX;
  final double scaleY;
  final Widget child;

  const _OriginTransform({
    required this.origin,
    this.translateX = 0.0,
    this.translateY = 0.0,
    this.rotationRad = 0.0,
    this.scaleX = 1.0,
    this.scaleY = 1.0,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    // ignore: deprecated_member_use
    final matrix = Matrix4.identity()
      // ignore: deprecated_member_use
      ..translate(origin.dx + translateX, origin.dy + translateY)
      ..rotateZ(rotationRad)
      // ignore: deprecated_member_use
      ..scale(scaleX, scaleY)
      // ignore: deprecated_member_use
      ..translate(-origin.dx, -origin.dy);

    return Transform(
      transform: matrix,
      alignment: Alignment.topLeft,
      child: child,
    );
  }
}
