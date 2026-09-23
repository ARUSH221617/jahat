import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/widgets/mascot/mascot_sprite.dart';

/// Animated Mascot view reacting to [MascotState].
/// Built with robust state-based animation and fallback vector/PNG rendering (§4.1).
class MascotView extends StatefulWidget {
  final MascotState state;
  final double size;
  final VoidCallback? onTap;

  const MascotView({
    super.key,
    this.state = MascotState.idle,
    this.size = 64.0,
    this.onTap,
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

    _bounceAnimation = Tween<double>(begin: -4.0, end: 4.0).animate(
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
          final dy = widget.state == MascotState.sleeping ? 2.0 : _bounceAnimation.value;
          final scale = widget.state == MascotState.celebrating
              ? 1.08
              : _scaleAnimation.value;

          return Transform.translate(
            offset: Offset(0, dy),
            child: Transform.scale(
              scale: scale,
              child: _buildMascotBody(),
            ),
          );
        },
      ),
    );
  }

  Widget _buildStaticMascot() {
    return GestureDetector(
      onTap: widget.onTap,
      child: _buildMascotBody(),
    );
  }

  Widget _buildMascotBody() {
    final auraColor = switch (widget.state) {
      MascotState.celebrating => JahatWorldColors.xp,
      MascotState.excited => JahatWorldColors.streak,
      MascotState.hurt => JahatWorldColors.damageTaken,
      MascotState.worried => JahatColors.destructive,
      MascotState.evolving => JahatWorldColors.gem,
      _ => JahatColors.accent.withValues(alpha: 0.3),
    };

    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: Stack(
        alignment: Alignment.center,
        children: [
          // Ambient Aura Glow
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

          // Sliced Companion Sprite from multi-pose sheet (§4.1 & §4.3)
          // ponytail: sliced 3x2 raster grid; upgrade to Rive controller when .riv ready
          MascotSprite(
            state: widget.state,
            size: widget.size,
            fallback: _buildVectorFallback(),
          ),

          // State Reaction Glyph
          _buildReactionGlyph(),
        ],
      ),
    );
  }

  Widget _buildVectorFallback() {
    return Container(
      width: widget.size,
      height: widget.size,
      decoration: const BoxDecoration(
        color: JahatColors.primary,
        shape: BoxShape.circle,
      ),
      child: Center(
        child: Icon(
          Icons.pets_rounded,
          size: widget.size * 0.5,
          color: Colors.white,
        ),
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
        style: TextStyle(fontSize: (widget.size * 0.3).clamp(12.0, 26.0)),
      ),
    );
  }
}
