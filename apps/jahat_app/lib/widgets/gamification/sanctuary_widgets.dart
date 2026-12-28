import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';

/// Tactile speech bubble with a downward tail (§7.2) and optional top-right name badge.
class SanctuarySpeechBubble extends StatelessWidget {
  final String text;
  final bool isDark;
  final VoidCallback? onTap;
  final String? badgeLabel;
  final VoidCallback? onBadgeTap;

  const SanctuarySpeechBubble({
    super.key,
    required this.text,
    required this.isDark,
    this.onTap,
    this.badgeLabel,
    this.onBadgeTap,
  });

  @override
  Widget build(BuildContext context) {
    final borderColor = isDark
        ? const Color(0xFF1E323B)
        : const Color(0xFFD7E4E9);
    final surface = isDark ? JahatColors.cardDark : JahatColors.card;
    final hasBadge = badgeLabel != null && badgeLabel!.trim().isNotEmpty;

    return GestureDetector(
      onTap: onTap,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              Padding(
                padding: EdgeInsets.only(top: hasBadge ? 12 : 0),
                child: AnimatedSwitcher(
                  duration: JahatMotion.durationStandard,
                  switchInCurve: JahatMotion.spring,
                  child: Container(
                    key: ValueKey(text),
                    constraints: const BoxConstraints(maxWidth: 300),
                    padding: EdgeInsets.fromLTRB(
                      AppDimensions.space16,
                      hasBadge ? AppDimensions.space16 : AppDimensions.space12,
                      AppDimensions.space16,
                      AppDimensions.space12,
                    ),
                    decoration: BoxDecoration(
                      color: surface,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(color: borderColor, width: 2),
                      boxShadow: [
                        BoxShadow(
                          color: isDark
                              ? const Color(0xFF000000)
                              : const Color(0xFFC5D6DF),
                          offset: const Offset(0, 3),
                          blurRadius: 0,
                        ),
                      ],
                    ),
                    child: Text(
                      text,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        height: 1.45,
                        color: isDark
                            ? JahatColors.foregroundDark
                            : JahatColors.foreground,
                      ),
                    ),
                  ),
                ),
              ),
              if (hasBadge)
                Positioned(
                  top: 0,
                  right: 18,
                  child: Semantics(
                    button: onBadgeTap != null,
                    label: onBadgeTap != null
                        ? 'برای تغییر نام ${badgeLabel!.trim()} نگه دارید'
                        : badgeLabel!.trim(),
                    child: MouseRegion(
                      cursor: onBadgeTap != null
                          ? SystemMouseCursors.click
                          : MouseCursor.defer,
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: onBadgeTap,
                        onLongPress: onBadgeTap,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: surface,
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusPill,
                            ),
                            border: Border.all(
                              color: JahatWorldColors.xp.withValues(alpha: 0.7),
                              width: 2,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(
                                  alpha: isDark ? 0.25 : 0.08,
                                ),
                                blurRadius: 4,
                                offset: const Offset(0, 1),
                              ),
                            ],
                          ),
                          child: Text(
                            badgeLabel!.trim(),
                            style: TextStyle(
                              fontFamily: 'IRANYekan',
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: isDark
                                  ? JahatWorldColors.xpDark
                                  : const Color(0xFF241A00),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
          Transform.translate(
            offset: const Offset(0, -2),
            child: Transform.rotate(
              angle: 0.7853981634,
              child: Container(
                width: 12,
                height: 12,
                decoration: BoxDecoration(
                  color: surface,
                  border: Border(
                    right: BorderSide(color: borderColor, width: 2),
                    bottom: BorderSide(color: borderColor, width: 2),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Interaction state of the living Hodhod aura orb.
enum SanctuaryOrbMode { ready, listening, processing, speaking }

/// Fluid organic living aura / gentle smoke mist behind Hodhod.
///
/// Mirrors the Stitch `هدهد — نسخه تعاملی کلاسیک` design with drifting
/// gradient mists, outward listening ripples, swirling processing ring,
/// and radiant speaking pulse.
class SanctuaryOrbAura extends StatefulWidget {
  final SanctuaryOrbMode mode;
  final bool isDark;
  final double size;

  const SanctuaryOrbAura({
    super.key,
    required this.mode,
    required this.isDark,
    this.size = 310,
  });

  @override
  State<SanctuaryOrbAura> createState() => _SanctuaryOrbAuraState();
}

class _SanctuaryOrbAuraState extends State<SanctuaryOrbAura>
    with TickerProviderStateMixin {
  late final AnimationController _drift1;
  late final AnimationController _drift2;
  late final AnimationController _breath;
  late final AnimationController _ripple;
  late final AnimationController _spin;

  @override
  void initState() {
    super.initState();
    _drift1 = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 7500),
    )..repeat();
    _drift2 = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 9000),
    )..repeat();
    _breath = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 3600),
    )..repeat(reverse: true);
    _ripple = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1800),
    )..repeat();
    _spin = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1600),
    )..repeat();
  }

  @override
  void dispose() {
    _drift1.dispose();
    _drift2.dispose();
    _breath.dispose();
    _ripple.dispose();
    _spin.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.size;
    final dark = widget.isDark;
    final mode = widget.mode;

    final (List<Color> smoke1Colors, List<Color> smoke2Colors) = switch (mode) {
      SanctuaryOrbMode.listening => (
        [
          JahatColors.primary.withValues(alpha: dark ? 0.42 : 0.30),
          JahatColors.gems.withValues(alpha: dark ? 0.32 : 0.22),
          const Color(0xFF6366F1).withValues(alpha: dark ? 0.28 : 0.18),
        ],
        [
          JahatColors.gems.withValues(alpha: dark ? 0.36 : 0.24),
          JahatColors.primary.withValues(alpha: dark ? 0.30 : 0.20),
          const Color(0xFF6366F1).withValues(alpha: dark ? 0.22 : 0.14),
        ],
      ),
      SanctuaryOrbMode.processing => (
        [
          JahatColors.primary.withValues(alpha: dark ? 0.32 : 0.22),
          JahatWorldColors.xp.withValues(alpha: dark ? 0.28 : 0.22),
          JahatColors.gems.withValues(alpha: dark ? 0.26 : 0.18),
        ],
        [
          JahatWorldColors.xp.withValues(alpha: dark ? 0.28 : 0.22),
          JahatColors.primary.withValues(alpha: dark ? 0.26 : 0.18),
          const Color(0xFF6366F1).withValues(alpha: dark ? 0.24 : 0.16),
        ],
      ),
      SanctuaryOrbMode.speaking => (
        [
          JahatWorldColors.xp.withValues(alpha: dark ? 0.38 : 0.30),
          JahatColors.streakFlame.withValues(alpha: dark ? 0.28 : 0.20),
          JahatColors.primary.withValues(alpha: dark ? 0.20 : 0.12),
        ],
        [
          JahatColors.streakFlame.withValues(alpha: dark ? 0.26 : 0.20),
          JahatWorldColors.xp.withValues(alpha: dark ? 0.32 : 0.24),
          const Color(0xFFEC4899).withValues(alpha: dark ? 0.18 : 0.12),
        ],
      ),
      SanctuaryOrbMode.ready => (
        [
          JahatColors.primary.withValues(alpha: dark ? 0.28 : 0.18),
          JahatColors.gems.withValues(alpha: dark ? 0.22 : 0.14),
          const Color(0xFF6366F1).withValues(alpha: dark ? 0.24 : 0.16),
        ],
        [
          JahatColors.gems.withValues(alpha: dark ? 0.24 : 0.16),
          JahatColors.primary.withValues(alpha: dark ? 0.20 : 0.13),
          JahatWorldColors.xp.withValues(alpha: dark ? 0.18 : 0.12),
        ],
      ),
    };

    final innerTint = switch (mode) {
      SanctuaryOrbMode.listening => JahatColors.primary.withValues(
        alpha: dark ? 0.20 : 0.12,
      ),
      SanctuaryOrbMode.speaking => JahatWorldColors.xp.withValues(
        alpha: dark ? 0.22 : 0.16,
      ),
      _ =>
        dark
            ? JahatColors.cardDark.withValues(alpha: 0.72)
            : Colors.white.withValues(alpha: 0.80),
    };

    return IgnorePointer(
      child: SizedBox(
        width: s,
        height: s,
        child: Stack(
          alignment: Alignment.center,
          clipBehavior: Clip.none,
          children: [
            // Outer drifting smoke mist 1
            AnimatedBuilder(
              animation: _drift1,
              builder: (context, _) {
                final angle = _drift1.value * 2 * math.pi;
                final dx = math.sin(angle) * 8;
                final dy = math.cos(angle) * -10;
                final scale = 1.0 + 0.06 * math.sin(angle * 2);
                return Transform.translate(
                  offset: Offset(dx, dy),
                  child: Transform.rotate(
                    angle: 0.28 * math.sin(angle),
                    child: Transform.scale(
                      scale: scale,
                      child: Container(
                        width: s * 0.94,
                        height: s * 0.90,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(s * 0.45),
                          gradient: RadialGradient(
                            colors: [
                              smoke1Colors[0],
                              smoke1Colors[1],
                              smoke1Colors[2],
                              Colors.transparent,
                            ],
                            stops: const [0.0, 0.45, 0.72, 1.0],
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),

            // Outer drifting smoke mist 2
            AnimatedBuilder(
              animation: _drift2,
              builder: (context, _) {
                final angle = _drift2.value * 2 * math.pi;
                final dx = math.cos(angle) * -9;
                final dy = math.sin(angle) * 8;
                final scale = 1.0 + 0.07 * math.cos(angle * 2);
                return Transform.translate(
                  offset: Offset(dx, dy),
                  child: Transform.rotate(
                    angle: -0.32 * math.cos(angle),
                    child: Transform.scale(
                      scale: scale,
                      child: Container(
                        width: s * 0.88,
                        height: s * 0.84,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(s * 0.42),
                          gradient: RadialGradient(
                            colors: [
                              smoke2Colors[0],
                              smoke2Colors[1],
                              smoke2Colors[2],
                              Colors.transparent,
                            ],
                            stops: const [0.0, 0.42, 0.70, 1.0],
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),

            // Listening outward organic ripples
            if (mode == SanctuaryOrbMode.listening) ...[
              _buildRippleRing(s, 0.0, JahatColors.primary),
              _buildRippleRing(s, 0.5, JahatColors.gems),
            ],

            // Processing swirling mist
            if (mode == SanctuaryOrbMode.processing)
              AnimatedBuilder(
                animation: _spin,
                builder: (context, _) {
                  return Transform.rotate(
                    angle: _spin.value * 2 * math.pi,
                    child: Container(
                      width: s * 0.84,
                      height: s * 0.84,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: SweepGradient(
                          colors: [
                            JahatColors.primary.withValues(alpha: 0.28),
                            JahatWorldColors.xp.withValues(alpha: 0.30),
                            JahatColors.gems.withValues(alpha: 0.24),
                            Colors.transparent,
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),

            // Speaking radiant pulse
            if (mode == SanctuaryOrbMode.speaking)
              AnimatedBuilder(
                animation: _breath,
                builder: (context, _) {
                  final scale = 0.96 + 0.12 * _breath.value;
                  return Transform.scale(
                    scale: scale,
                    child: Container(
                      width: s * 0.96,
                      height: s * 0.96,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: RadialGradient(
                          colors: [
                            JahatWorldColors.xp.withValues(alpha: 0.28),
                            JahatColors.streakFlame.withValues(alpha: 0.16),
                            Colors.transparent,
                          ],
                          stops: const [0.0, 0.55, 1.0],
                        ),
                      ),
                    ),
                  );
                },
              ),

            // Inner luminous breathing mist
            AnimatedBuilder(
              animation: _breath,
              builder: (context, _) {
                final scale = mode == SanctuaryOrbMode.listening
                    ? (0.98 + 0.10 * _breath.value)
                    : (0.96 + 0.06 * _breath.value);
                return Transform.scale(
                  scale: scale,
                  child: Container(
                    width: s * 0.72,
                    height: s * 0.72,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [
                          innerTint,
                          innerTint.withValues(alpha: 0.35),
                          Colors.transparent,
                        ],
                        stops: const [0.0, 0.65, 1.0],
                      ),
                    ),
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRippleRing(double size, double phase, Color color) {
    return AnimatedBuilder(
      animation: _ripple,
      builder: (context, _) {
        final t = (_ripple.value + phase) % 1.0;
        final eased = Curves.easeOutCubic.transform(t);
        final scale = 0.78 + 0.38 * eased;
        final opacity = (1.0 - eased) * 0.5;
        return Transform.scale(
          scale: scale,
          child: Container(
            width: size * 0.82,
            height: size * 0.82,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(
                color: color.withValues(alpha: opacity),
                width: 2.5,
              ),
              color: color.withValues(alpha: opacity * 0.25),
            ),
          ),
        );
      },
    );
  }
}

/// 5 animated soundwave bars rendered beneath Hodhod while listening/speaking.
class SanctuaryWaveBars extends StatefulWidget {
  final Color color;
  final bool visible;

  const SanctuaryWaveBars({
    super.key,
    required this.color,
    required this.visible,
  });

  @override
  State<SanctuaryWaveBars> createState() => _SanctuaryWaveBarsState();
}

class _SanctuaryWaveBarsState extends State<SanctuaryWaveBars>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  static const _phases = [0.0, 0.16, 0.32, 0.12, 0.28];

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 750),
    )..repeat();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedOpacity(
      opacity: widget.visible ? 1.0 : 0.0,
      duration: JahatMotion.durationFast,
      child: SizedBox(
        height: 18,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: List.generate(_phases.length, (i) {
            return AnimatedBuilder(
              animation: _controller,
              builder: (context, _) {
                final wave =
                    0.5 +
                    0.5 *
                        math.sin(
                          (_controller.value + _phases[i]) * 2 * math.pi,
                        );
                final h = 5.0 + 12.0 * wave;
                return Container(
                  width: 4,
                  height: h,
                  margin: const EdgeInsets.symmetric(horizontal: 2.5),
                  decoration: BoxDecoration(
                    color: widget.color,
                    borderRadius: BorderRadius.circular(
                      AppDimensions.radiusPill,
                    ),
                  ),
                );
              },
            );
          }),
        ),
      ),
    );
  }
}

/// Stitch-style compact pill action button (`مطالعه`, `پومودورو`, `یادگیری`, `تمرکز`).
class SanctuaryPillActionButton extends StatefulWidget {
  final String label;
  final IconData icon;
  final Color borderColor;
  final Color iconColor;
  final Color textColor;
  final bool isDark;
  final VoidCallback onTap;

  const SanctuaryPillActionButton({
    super.key,
    required this.label,
    required this.icon,
    required this.borderColor,
    required this.iconColor,
    required this.textColor,
    required this.isDark,
    required this.onTap,
  });

  @override
  State<SanctuaryPillActionButton> createState() =>
      _SanctuaryPillActionButtonState();
}

class _SanctuaryPillActionButtonState extends State<SanctuaryPillActionButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final surface = widget.isDark ? JahatColors.cardDark : JahatColors.card;
    final tintBg = widget.borderColor.withValues(
      alpha: widget.isDark ? 0.14 : 0.08,
    );

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (_) => setState(() => _pressed = true),
      onTapCancel: () => setState(() => _pressed = false),
      onTapUp: (_) {
        setState(() => _pressed = false);
        HapticFeedback.lightImpact();
        widget.onTap();
      },
      child: AnimatedScale(
        scale: _pressed ? 0.95 : 1.0,
        duration: JahatMotion.durationInstant,
        child: AnimatedContainer(
          duration: JahatMotion.durationInstant,
          height: 40,
          padding: const EdgeInsets.symmetric(horizontal: 6),
          decoration: BoxDecoration(
            color: _pressed ? tintBg : surface,
            borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
            border: Border.all(
              color: widget.borderColor.withValues(alpha: 0.6),
              width: 2,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(
                  alpha: widget.isDark ? 0.2 : 0.05,
                ),
                blurRadius: 4,
                offset: const Offset(0, 1),
              ),
            ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(widget.icon, size: 15, color: widget.iconColor),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  widget.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: widget.textColor,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Large tactile action tile with lip, press travel and haptics (48dp+ target).
class SanctuaryActionTile extends StatefulWidget {
  final String label;
  final IconData icon;
  final Color fill;
  final Color lip;
  final Color ink;
  final VoidCallback onTap;

  const SanctuaryActionTile({
    super.key,
    required this.label,
    required this.icon,
    required this.fill,
    required this.lip,
    required this.ink,
    required this.onTap,
  });

  @override
  State<SanctuaryActionTile> createState() => _SanctuaryActionTileState();
}

class _SanctuaryActionTileState extends State<SanctuaryActionTile> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (_) => setState(() => _pressed = true),
      onTapCancel: () => setState(() => _pressed = false),
      onTapUp: (_) {
        setState(() => _pressed = false);
        HapticFeedback.lightImpact();
        widget.onTap();
      },
      child: AnimatedContainer(
        duration: JahatMotion.durationInstant,
        margin: EdgeInsets.only(top: _pressed ? 3.5 : 0),
        padding: EdgeInsets.only(bottom: _pressed ? 0.5 : 4),
        decoration: BoxDecoration(
          color: widget.lip,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Container(
          height: 78,
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space8,
            vertical: AppDimensions.space8,
          ),
          decoration: BoxDecoration(
            color: widget.fill,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: widget.lip, width: 2),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(widget.icon, color: widget.ink, size: 24),
              const SizedBox(height: AppDimensions.space4),
              Text(
                widget.label,
                maxLines: 2,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 11.5,
                  fontWeight: FontWeight.w800,
                  height: 1.25,
                  color: widget.ink,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Stepping-stone evolution trail (§6.2).
class SanctuaryTrail extends StatelessWidget {
  final PetEvolutionStage stage;
  final bool isDark;

  const SanctuaryTrail({super.key, required this.stage, required this.isDark});

  static const _stages = [
    (PetEvolutionStage.egg, 'تخم', Icons.egg_outlined),
    (PetEvolutionStage.infant, 'نوزاد', Icons.child_care_rounded),
    (PetEvolutionStage.teen, 'نوجوان', Icons.psychology_rounded),
    (PetEvolutionStage.master, 'استاد', Icons.workspace_premium_rounded),
  ];

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (int i = 0; i < _stages.length; i++) ...[
          if (i > 0)
            Expanded(
              child: Container(
                height: 3,
                margin: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space4,
                ),
                decoration: BoxDecoration(
                  color: stage.index >= i
                      ? JahatColors.nodeCompleted
                      : (isDark
                            ? const Color(0xFF1E293B)
                            : const Color(0xFFE2E8F0)),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
                ),
              ),
            ),
          _node(i, isDark),
        ],
      ],
    );
  }

  Widget _node(int index, bool isDark) {
    final (iconStage, label, icon) = _stages[index];
    final isUnlocked = stage.index >= iconStage.index;
    final isCurrent = stage == iconStage;
    final fill = isCurrent
        ? JahatColors.primary
        : isUnlocked
        ? JahatColors.nodeCompleted
        : (isDark ? const Color(0xFF1E293B) : const Color(0xFFE2E8F0));
    final lip = isCurrent
        ? const Color(0xFF1E2696)
        : isUnlocked
        ? const Color(0xFF059669)
        : (isDark ? const Color(0xFF0F172A) : const Color(0xFFCBD5E1));

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          padding: const EdgeInsets.only(bottom: 4),
          decoration: BoxDecoration(color: lip, shape: BoxShape.circle),
          child: Container(
            width: isCurrent ? 48 : 40,
            height: isCurrent ? 48 : 40,
            decoration: BoxDecoration(
              color: fill,
              shape: BoxShape.circle,
              border: Border.all(
                color: isCurrent ? JahatWorldColors.xp : Colors.transparent,
                width: 2,
              ),
            ),
            child: Icon(
              icon,
              size: isCurrent ? 22 : 18,
              color: isUnlocked
                  ? Colors.white
                  : (isDark ? Colors.white38 : Colors.black38),
            ),
          ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          style: TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 10,
            fontWeight: isCurrent ? FontWeight.w800 : FontWeight.w500,
            color: isCurrent
                ? JahatColors.primary
                : (isDark
                      ? JahatColors.mutedForegroundDark
                      : JahatColors.mutedForeground),
          ),
        ),
      ],
    );
  }
}

/// Layout-matched shimmer skeleton for the classic interactive sanctuary.
class SanctuarySkeleton extends StatelessWidget {
  const SanctuarySkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.space16,
        AppDimensions.space16,
        AppDimensions.space16,
        AppDimensions.space24,
      ),
      child: Column(
        children: [
          Row(
            children: List.generate(
              3,
              (i) => Expanded(
                child: Padding(
                  padding: EdgeInsets.only(left: i < 2 ? 8 : 0),
                  child: const JahatSkeleton.pill(
                    width: double.infinity,
                    height: 38,
                  ),
                ),
              ),
            ),
          ),
          const Spacer(),
          const JahatSkeleton(
            width: 240,
            height: 52,
            borderRadius: BorderRadius.all(Radius.circular(18)),
          ),
          const SizedBox(height: AppDimensions.space24),
          const JahatSkeleton.circle(size: 240),
          const Spacer(),
          Row(
            children: List.generate(
              4,
              (i) => Expanded(
                child: Padding(
                  padding: EdgeInsets.only(left: i < 3 ? 6 : 0),
                  child: const JahatSkeleton.pill(
                    width: double.infinity,
                    height: 40,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
