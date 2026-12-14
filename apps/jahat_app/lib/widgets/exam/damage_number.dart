import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_typography.dart';
import 'package:jahat/widgets/atoms/jahat_numeral.dart';

class FloatingDamageItem {
  final int id;
  final int amount;
  final bool
  isPlayerDealt; // true = damage dealt to boss, false = taken by player
  final double xOffset;

  const FloatingDamageItem({
    required this.id,
    required this.amount,
    required this.isPlayerDealt,
    required this.xOffset,
  });
}

class DamageNumberWidget extends StatefulWidget {
  final FloatingDamageItem item;
  final VoidCallback onFinished;

  const DamageNumberWidget({
    super.key,
    required this.item,
    required this.onFinished,
  });

  @override
  State<DamageNumberWidget> createState() => _DamageNumberWidgetState();
}

class _DamageNumberWidgetState extends State<DamageNumberWidget>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _translateY;
  late Animation<double> _opacity;
  late Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    );

    _translateY = Tween<double>(
      begin: 0.0,
      end: -64.0,
    ).animate(CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic));

    _opacity = TweenSequence<double>([
      TweenSequenceItem(tween: Tween<double>(begin: 0.0, end: 1.0), weight: 20),
      TweenSequenceItem(tween: Tween<double>(begin: 1.0, end: 1.0), weight: 50),
      TweenSequenceItem(tween: Tween<double>(begin: 1.0, end: 0.0), weight: 30),
    ]).animate(_controller);

    _scale = TweenSequence<double>([
      TweenSequenceItem(
        tween: Tween<double>(begin: 0.6, end: 1.15),
        weight: 25,
      ),
      TweenSequenceItem(
        tween: Tween<double>(begin: 1.15, end: 1.0),
        weight: 75,
      ),
    ]).animate(_controller);

    _controller.forward().then((_) {
      if (mounted) {
        widget.onFinished();
      }
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.of(context).disableAnimations) {
      return const SizedBox.shrink();
    }

    final color = widget.item.isPlayerDealt
        ? JahatWorldColors.damageDealt
        : JahatWorldColors.damageTaken;

    return ExcludeSemantics(
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, child) {
          return Transform.translate(
            offset: Offset(widget.item.xOffset, _translateY.value),
            child: Transform.scale(
              scale: _scale.value,
              child: Opacity(
                opacity: _opacity.value.clamp(0.0, 1.0),
                child: JahatNumeral.persian(
                  widget.item.amount,
                  prefix: widget.item.isPlayerDealt ? '-' : '+',
                  style: AppTypography.hudNumeral.copyWith(
                    color: color,
                    shadows: [
                      BoxShadow(
                        color: color.withValues(alpha: 0.6),
                        blurRadius: 10,
                      ),
                      const BoxShadow(
                        color: Colors.black,
                        offset: Offset(1, 2),
                        blurRadius: 3,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
