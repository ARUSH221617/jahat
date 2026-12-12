import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';

/// Tactile speech bubble with a downward tail (§7.2).
class SanctuarySpeechBubble extends StatelessWidget {
  final String text;
  final bool isDark;
  final VoidCallback? onTap;

  const SanctuarySpeechBubble({
    super.key,
    required this.text,
    required this.isDark,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final borderColor = isDark
        ? const Color(0xFF1E323B)
        : const Color(0xFFD7E4E9);
    final surface = isDark ? JahatColors.cardDark : JahatColors.card;

    return GestureDetector(
      onTap: onTap,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          AnimatedSwitcher(
            duration: JahatMotion.durationStandard,
            switchInCurve: JahatMotion.spring,
            child: Container(
              key: ValueKey(text),
              constraints: const BoxConstraints(maxWidth: 300),
              padding: const EdgeInsets.symmetric(
                horizontal: AppDimensions.space16,
                vertical: AppDimensions.space12,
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
          decoration: BoxDecoration(
            color: lip,
            shape: BoxShape.circle,
          ),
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

/// Layout-matched shimmer skeleton (Zero-Mock Policy, §9).
class SanctuarySkeleton extends StatelessWidget {
  const SanctuarySkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardColor = isDark ? JahatColors.cardDark : JahatColors.card;
    final radius = BorderRadius.circular(18);

    Widget card({required double height, required List<Widget> children}) {
      return Container(
        width: double.infinity,
        height: height,
        padding: const EdgeInsets.all(AppDimensions.space16),
        decoration: BoxDecoration(
          color: cardColor,
          borderRadius: radius,
          border: Border.all(
            color: isDark ? JahatColors.borderDark : JahatColors.border,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: children,
        ),
      );
    }

    return SingleChildScrollView(
      physics: const NeverScrollableScrollPhysics(),
      padding: const EdgeInsets.all(AppDimensions.space16),
      child: Column(
        children: [
          Row(
            children: List.generate(
              3,
              (i) => Expanded(
                child: Padding(
                  padding: EdgeInsets.only(left: i < 2 ? 8 : 0),
                  child: const JahatSkeleton.pill(width: double.infinity),
                ),
              ),
            ),
          ),
          const SizedBox(height: AppDimensions.space12),
          const JahatSkeleton.circle(size: 212),
          const SizedBox(height: AppDimensions.space12),
          card(
            height: 168,
            children: const [
              JahatSkeleton(width: 140, height: 16),
              SizedBox(height: AppDimensions.space16),
              JahatSkeleton.pill(width: double.infinity, height: 14),
              SizedBox(height: AppDimensions.space12),
              JahatSkeleton.pill(width: double.infinity, height: 14),
              SizedBox(height: AppDimensions.space12),
              JahatSkeleton.pill(width: double.infinity, height: 14),
            ],
          ),
          const SizedBox(height: AppDimensions.space16),
          Row(
            children: [
              for (int i = 0; i < 2; i++)
                Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(left: i == 0 ? 8 : 0),
                    child: const JahatSkeleton.rectangular(height: 78),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
