import 'package:flutter/services.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:material_ui/material_ui.dart';

/// Shared surface, border, and lip color tokens for the Tactile Living-World
/// Arcade design system (`docs/gamification-ui-design.md` §3.3).
class ArcadeTokens {
  static Color cardBorder(bool isDark) =>
      isDark ? const Color(0xFF1E323B) : const Color(0xFFD7E4E9);

  static Color cardLip(bool isDark) =>
      isDark ? const Color(0xFF081115) : const Color(0xFFC5D6DF);

  static Color wellFill(bool isDark) =>
      isDark ? const Color(0xFF071318) : const Color(0xFFE2EEF4);

  static Color wellBorder(bool isDark) =>
      isDark ? const Color(0xFF142730) : const Color(0xFFCDE0E9);

  static Color canvasBase(JahatMood mood, bool isDark) {
    if (isDark) {
      return switch (mood) {
        JahatMood.world => const Color(0xFF040E16),
        JahatMood.arena => JahatColors.backgroundDark,
        JahatMood.study => JahatColors.backgroundDark,
      };
    }
    return switch (mood) {
      JahatMood.world => const Color(0xFFEEF6FF),
      JahatMood.arena => const Color(0xFFF2F4FF),
      JahatMood.study => JahatColors.background,
    };
  }
}

/// Layered atmospheric backdrop implementing §2 of `gamification-ui-design.md`.
///
/// - `JahatMood.study`: calm vertical wash + faint 4% dot-grid, zero neon glow.
/// - `JahatMood.world`: sky wash + faint dot-grid + soft radial ambient glow.
/// - `JahatMood.arena`: high-contrast spotlight + corner radial glow.
class JahatMoodBackdrop extends StatelessWidget {
  final JahatMood mood;
  final bool isDark;
  final Color? ambientColor;

  const JahatMoodBackdrop({
    super.key,
    required this.mood,
    required this.isDark,
    this.ambientColor,
  });

  @override
  Widget build(BuildContext context) {
    final topColor = ArcadeTokens.canvasBase(mood, isDark);
    final bottomColor = isDark
        ? JahatColors.backgroundDark
        : (mood == JahatMood.study
              ? const Color(0xFFEFF8FC)
              : JahatColors.background);
    final glowColor = ambientColor ?? JahatColors.primary;

    return IgnorePointer(
      child: Stack(
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [topColor, bottomColor],
              ),
            ),
            child: const SizedBox.expand(),
          ),
          Positioned.fill(
            child: CustomPaint(
              painter: _ArcadeDotGridPainter(
                dotColor: (isDark ? Colors.white : JahatColors.primary)
                    .withValues(alpha: isDark ? 0.04 : 0.038),
              ),
            ),
          ),
          if (mood != JahatMood.study)
            Positioned(
              top: -80,
              right: -60,
              child: Container(
                width: 260,
                height: 260,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      glowColor.withValues(alpha: isDark ? 0.14 : 0.08),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _ArcadeDotGridPainter extends CustomPainter {
  final Color dotColor;

  _ArcadeDotGridPainter({required this.dotColor});

  @override
  void paint(Canvas canvas, Size size) {
    const spacing = 24.0;
    final paint = Paint()..color = dotColor;
    for (double y = spacing / 2; y < size.height; y += spacing) {
      for (double x = spacing / 2; x < size.width; x += spacing) {
        canvas.drawCircle(Offset(x, y), 1.25, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _ArcadeDotGridPainter oldDelegate) =>
      oldDelegate.dotColor != dotColor;
}

/// Tier-1 sunken well container (§3.3) for stat slots, metadata groups, and
/// progress tracks.
class ArcadeSunkenWell extends StatelessWidget {
  final Widget child;
  final bool isDark;
  final EdgeInsetsGeometry padding;
  final double borderRadius;

  const ArcadeSunkenWell({
    super.key,
    required this.child,
    required this.isDark,
    this.padding = const EdgeInsets.all(12),
    this.borderRadius = 14,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: ArcadeTokens.wellFill(isDark),
        borderRadius: BorderRadius.circular(borderRadius),
        border: Border.all(color: ArcadeTokens.wellBorder(isDark), width: 1),
      ),
      child: child,
    );
  }
}

/// Tactile pressable card with 2px border, 3px bottom lip, and haptics (§4.1).
class ArcadePressableCard extends StatefulWidget {
  final Widget child;
  final bool isDark;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final double borderRadius;
  final Color? borderColor;
  final Color? lipColor;
  final Color? backgroundColor;

  const ArcadePressableCard({
    super.key,
    required this.child,
    required this.isDark,
    this.onTap,
    this.padding = const EdgeInsets.all(14),
    this.borderRadius = 16,
    this.borderColor,
    this.lipColor,
    this.backgroundColor,
  });

  @override
  State<ArcadePressableCard> createState() => _ArcadePressableCardState();
}

class _ArcadePressableCardState extends State<ArcadePressableCard> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final enabled = widget.onTap != null;
    final lip = widget.lipColor ?? ArcadeTokens.cardLip(widget.isDark);
    final border = widget.borderColor ?? ArcadeTokens.cardBorder(widget.isDark);
    final fill =
        widget.backgroundColor ??
        (widget.isDark ? JahatColors.cardDark : JahatColors.card);

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: enabled ? (_) => setState(() => _pressed = true) : null,
      onTapUp: enabled
          ? (_) {
              setState(() => _pressed = false);
              HapticFeedback.lightImpact();
              widget.onTap?.call();
            }
          : null,
      onTapCancel: enabled ? () => setState(() => _pressed = false) : null,
      child: AnimatedContainer(
        duration: JahatMotion.durationInstant,
        margin: EdgeInsets.only(top: _pressed ? 2.5 : 0.0),
        padding: EdgeInsets.only(bottom: _pressed ? 0.5 : 3.0),
        decoration: BoxDecoration(
          color: lip,
          borderRadius: BorderRadius.circular(widget.borderRadius),
        ),
        child: Container(
          padding: widget.padding,
          decoration: BoxDecoration(
            color: fill,
            borderRadius: BorderRadius.circular(widget.borderRadius),
            border: Border.all(color: border, width: 2),
          ),
          child: widget.child,
        ),
      ),
    );
  }
}
