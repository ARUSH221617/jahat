import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/config/theme/app_typography.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';
import 'package:rive/rive.dart' as rive;

/// Animated Mascot view reacting to [MascotState].
/// Built with authentic Hodhod anatomical vector rig animations (§4.1 & §4.3)
/// and optional Rive animation support (`hodhod_welcome.riv`).
class MascotView extends StatefulWidget {
  final MascotState state;
  final double size;
  final VoidCallback? onTap;
  final bool useRive;
  final String riveAsset;
  final bool showGlow;
  final bool enableFlyAnimation;

  const MascotView({
    super.key,
    this.state = MascotState.idle,
    this.size = 64.0,
    this.onTap,
    this.useRive = false,
    this.riveAsset = 'assets/images/hodhod_welcome.riv',
    this.showGlow = false,
    this.enableFlyAnimation = false,
  });

  @override
  State<MascotView> createState() => _MascotViewState();
}

class _MascotViewState extends State<MascotView>
    with SingleTickerProviderStateMixin {
  late AnimationController _animController;
  late Animation<double> _bounceAnimation;
  late Animation<double> _scaleAnimation;

  @override
  void initState() {
    super.initState();
    _animController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2400),
    )..repeat(reverse: true);

    _bounceAnimation = Tween<double>(begin: -3.0, end: 3.0).animate(
      CurvedAnimation(parent: _animController, curve: JahatMotion.ambient),
    );

    _scaleAnimation = Tween<double>(begin: 0.98, end: 1.02).animate(
      CurvedAnimation(parent: _animController, curve: Curves.easeInOut),
    );
  }

  @override
  void didUpdateWidget(covariant MascotView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.state != widget.state) {
      _triggerStateEffect(widget.state);
    }
  }

  void _triggerStateEffect(MascotState state) {
    switch (state) {
      case MascotState.celebrating:
      case MascotState.excited:
      case MascotState.happy:
        _animController.duration = const Duration(milliseconds: 600);
        _animController.repeat(reverse: true);
        break;
      case MascotState.hurt:
      case MascotState.worried:
        _animController.duration = const Duration(milliseconds: 300);
        _animController.forward(from: 0.0);
        break;
      case MascotState.thinking:
        _animController.duration = const Duration(milliseconds: 1000);
        _animController.repeat(reverse: true);
        break;
      default:
        _animController.duration = const Duration(milliseconds: 2400);
        _animController.repeat(reverse: true);
        break;
    }
  }

  @override
  void dispose() {
    _animController.dispose();
    super.dispose();
  }

  static final Map<String, rive.FileLoader> _fileLoaderCache = {};

  static rive.FileLoader _getFileLoader(String asset) {
    return _fileLoaderCache.putIfAbsent(
      asset,
      () => rive.FileLoader.fromAsset(asset, riveFactory: rive.Factory.flutter),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.of(context).disableAnimations) {
      return _buildStaticMascot();
    }

    return GestureDetector(
      onTap: widget.onTap,
      child: AnimatedBuilder(
        animation: _animController,
        builder: (context, child) {
          final dy = widget.enableFlyAnimation
              ? (widget.state == MascotState.sleeping
                    ? 2.0
                    : _bounceAnimation.value)
              : 0.0;
          final scale = widget.state == MascotState.celebrating
              ? 1.08
              : (widget.enableFlyAnimation ? _scaleAnimation.value : 1.0);

          return Transform.translate(
            offset: Offset(0, dy),
            child: Transform.scale(scale: scale, child: _buildMascotBody()),
          );
        },
      ),
    );
  }

  Widget _buildStaticMascot() {
    return GestureDetector(onTap: widget.onTap, child: _buildMascotBody());
  }

  static bool get _isFlutterTest =>
      !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');

  Widget _buildMascotBody() {
    final auraColor = switch (widget.state) {
      MascotState.celebrating => JahatWorldColors.xp,
      MascotState.excited => JahatWorldColors.streak,
      MascotState.hurt => JahatWorldColors.damageTaken,
      MascotState.worried => JahatColors.destructive,
      MascotState.evolving => JahatWorldColors.gem,
      _ => JahatColors.accent.withValues(alpha: 0.3),
    };

    final hodhodPose = HodhodPose.fromMascotState(widget.state);

    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: Stack(
        alignment: Alignment.center,
        children: [
          // Ambient Aura Glow (disabled by default to remove yellow glow)
          if (widget.showGlow)
            Container(
              width: widget.size * 0.9,
              height: widget.size * 0.9,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: auraColor.withValues(alpha: 0.35),
                    blurRadius: 14,
                    spreadRadius: 2,
                  ),
                ],
              ),
            ),

          // Authentic Hodhod Anatomical Vector Rig or Rive Animation
          if (widget.useRive && !_isFlutterTest)
            SizedBox(
              width: widget.size,
              height: widget.size,
              child: rive.RiveWidgetBuilder(
                fileLoader: _getFileLoader(widget.riveAsset),
                builder: (context, state) {
                  if (state is rive.RiveLoaded) {
                    return rive.RiveWidget(
                      controller: state.controller,
                      fit: rive.Fit.contain,
                      hitTestBehavior: rive.RiveHitTestBehavior.none,
                    );
                  }
                  return const SizedBox.shrink();
                },
              ),
            )
          else
            HodhodAnimationWidget(
              pose: hodhodPose,
              size: widget.size,
              showShadow: false,
              showGlow: false,
              enableEyeTracking: false,
              enableTapToTickle: false,
            ),

          // State Reaction Glyph
          _buildReactionGlyph(),
        ],
      ),
    );
  }

  Widget _buildReactionGlyph() {
    final glyph = switch (widget.state) {
      MascotState.celebrating => '🎉',
      MascotState.happy => '✨',
      MascotState.worried => '❓',
      MascotState.hurt => '💥',
      MascotState.defeated => '💧',
      MascotState.thinking => '💭',
      MascotState.sleeping => '💤',
      MascotState.excited => '🔥',
      _ => null,
    };

    if (glyph == null) return const SizedBox.shrink();

    return Positioned(
      top: 0,
      right: 0,
      child: Text(
        glyph,
        style: TextStyle(
          fontSize: (widget.size * 0.3).clamp(12.0, 26.0),
          fontFamilyFallback: jahatEmojiFontFallback,
        ),
      ),
    );
  }
}
