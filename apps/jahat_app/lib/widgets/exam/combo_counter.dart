import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_typography.dart';
import 'package:jahat/widgets/atoms/jahat_numeral.dart';

class ComboCounter extends StatefulWidget {
  final int combo;

  const ComboCounter({super.key, required this.combo});

  @override
  State<ComboCounter> createState() => _ComboCounterState();
}

class _ComboCounterState extends State<ComboCounter>
    with SingleTickerProviderStateMixin {
  late AnimationController _pulseController;
  late Animation<double> _scaleAnimation;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
    );

    _scaleAnimation = Tween<double>(begin: 1.0, end: 1.08).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );

    if (widget.combo >= 3) {
      _pulseController.repeat(reverse: true);
    }
  }

  @override
  void didUpdateWidget(covariant ComboCounter oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.combo >= 3 && !_pulseController.isAnimating) {
      _pulseController.repeat(reverse: true);
    } else if (widget.combo < 3 && _pulseController.isAnimating) {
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
    if (widget.combo <= 1) {
      return const SizedBox.shrink();
    }

    return ScaleTransition(
      scale: _scaleAnimation,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.space12,
          vertical: AppDimensions.space4,
        ),
        decoration: BoxDecoration(
          color: JahatWorldColors.combo.withValues(alpha: 0.15),
          borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
          border: Border.all(color: JahatWorldColors.combo, width: 1.5),
          boxShadow: [
            BoxShadow(
              color: JahatWorldColors.combo.withValues(alpha: 0.3),
              blurRadius: 8,
              spreadRadius: 1,
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              '×',
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: JahatWorldColors.combo,
              ),
            ),
            JahatNumeral.persian(
              widget.combo,
              style: AppTypography.xpNumeral.copyWith(
                color: JahatWorldColors.combo,
                fontSize: 16,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
