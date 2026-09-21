import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/provider/gamification_provider.dart';

/// Reusable Persian RTL Gamification Header Bar with animated streak flame,
/// level indicator, XP progress bar, gems, and coins.
class GamificationHeader extends ConsumerStatefulWidget
    implements PreferredSizeWidget {
  final GamificationSummary? summary;
  final VoidCallback? onTapStreak;
  final VoidCallback? onTapLevel;
  final VoidCallback? onTapGems;
  final VoidCallback? onTapCoins;
  final EdgeInsetsGeometry? padding;

  const GamificationHeader({
    super.key,
    this.summary,
    this.onTapStreak,
    this.onTapLevel,
    this.onTapGems,
    this.onTapCoins,
    this.padding,
  });

  @override
  Size get preferredSize => const Size.fromHeight(68);

  @override
  ConsumerState<GamificationHeader> createState() => _GamificationHeaderState();
}

class _GamificationHeaderState extends ConsumerState<GamificationHeader>
    with SingleTickerProviderStateMixin {
  late AnimationController _flameController;
  late Animation<double> _flameScale;

  @override
  void initState() {
    super.initState();
    _flameController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    );

    _flameScale = Tween<double>(begin: 1.0, end: 1.22).animate(
      CurvedAnimation(
        parent: _flameController,
        curve: Curves.easeInOut,
      ),
    );

    if (widget.summary != null) {
      final active = widget.summary!.isStreakActiveToday ||
          widget.summary!.streakDays > 0;
      if (active) {
        _flameController.repeat(reverse: true);
      }
    }
  }

  void _syncFlameAnimation(bool active) {
    if (active && !_flameController.isAnimating) {
      _flameController.repeat(reverse: true);
    } else if (!active && _flameController.isAnimating) {
      _flameController.stop();
      _flameController.reset();
    }
  }

  @override
  void dispose() {
    _flameController.dispose();
    super.dispose();
  }

  static String _toPersianDigits(dynamic input) {
    const latin = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    const persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

    var result = input.toString();
    for (var i = 0; i < latin.length; i++) {
      result = result.replaceAll(latin[i], persian[i]);
    }
    return result;
  }

  GamificationSummary _resolveSummary() {
    return widget.summary ?? ref.watch(gamificationProvider);
  }

  @override
  Widget build(BuildContext context) {
    final summary = _resolveSummary();
    final active = summary.isStreakActiveToday || summary.streakDays > 0;
    _syncFlameAnimation(active);

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Container(
        padding: widget.padding ??
            const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: isDark ? JahatColors.cardDark : JahatColors.card,
          border: Border(
            bottom: BorderSide(
              color: isDark ? JahatColors.borderDark : JahatColors.border,
              width: 1.0,
            ),
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.04),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: SafeArea(
          bottom: false,
          child: Row(
            children: [
              // Level & XP Progress Section
              Expanded(
                flex: 3,
                child: _buildLevelAndXpSection(summary, isDark),
              ),
              const SizedBox(width: 8),

              // Animated Streak Flame
              _buildStreakSection(summary, isDark),
              const SizedBox(width: 8),

              // Gems Counter
              _buildGemsSection(summary, isDark),
              const SizedBox(width: 8),

              // Coins Counter
              _buildCoinsSection(summary, isDark),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLevelAndXpSection(GamificationSummary summary, bool isDark) {
    final progress = summary.levelProgressPercent;

    return InkWell(
      onTap: widget.onTapLevel,
      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        decoration: BoxDecoration(
          color: JahatColors.primary.withValues(alpha: isDark ? 0.2 : 0.08),
          borderRadius: BorderRadius.circular(JahatColors.radiusMd),
          border: Border.all(
            color: JahatColors.primary.withValues(alpha: isDark ? 0.35 : 0.2),
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.military_tech_rounded,
                      size: 16,
                      color: JahatColors.primary,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      'سطح ${_toPersianDigits(summary.currentLevel)}',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11.5,
                        fontWeight: FontWeight.bold,
                        color: JahatColors.primary,
                      ),
                    ),
                  ],
                ),
                Text(
                  '${_toPersianDigits(summary.totalXp)} XP',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 10.5,
                    fontWeight: FontWeight.w600,
                    color: isDark
                        ? JahatColors.mutedForegroundDark
                        : JahatColors.mutedForeground,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            ClipRRect(
              borderRadius: BorderRadius.circular(JahatColors.radiusSm),
              child: LinearProgressIndicator(
                value: progress,
                minHeight: 5,
                backgroundColor: isDark
                    ? Colors.white.withValues(alpha: 0.1)
                    : Colors.black.withValues(alpha: 0.08),
                valueColor: const AlwaysStoppedAnimation<Color>(
                  JahatColors.primary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStreakSection(GamificationSummary summary, bool isDark) {
    final active = summary.isStreakActiveToday || summary.streakDays > 0;

    return InkWell(
      onTap: widget.onTapStreak,
      borderRadius: BorderRadius.circular(JahatColors.radiusPill),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
        decoration: BoxDecoration(
          color: JahatColors.streakFlame
              .withValues(alpha: active ? (isDark ? 0.25 : 0.12) : 0.05),
          borderRadius: BorderRadius.circular(JahatColors.radiusPill),
          border: Border.all(
            color: active
                ? JahatColors.streakFlame
                    .withValues(alpha: isDark ? 0.45 : 0.3)
                : (isDark ? Colors.white10 : Colors.black12),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            AnimatedBuilder(
              animation: _flameScale,
              builder: (context, child) {
                return Transform.scale(
                  scale: active ? _flameScale.value : 1.0,
                  child: child,
                );
              },
              child: Icon(
                Icons.local_fire_department_rounded,
                size: 18,
                color: active
                    ? JahatColors.streakFlame
                    : (isDark ? Colors.white38 : Colors.black38),
              ),
            ),
            const SizedBox(width: 4),
            Text(
              '${_toPersianDigits(summary.streakDays)} روز',
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 12,
                fontWeight: FontWeight.bold,
                color: active
                    ? JahatColors.streakFlame
                    : (isDark ? Colors.white38 : Colors.black38),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildGemsSection(GamificationSummary summary, bool isDark) {
    return InkWell(
      onTap: widget.onTapGems,
      borderRadius: BorderRadius.circular(JahatColors.radiusPill),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        decoration: BoxDecoration(
          color: JahatColors.gems.withValues(alpha: isDark ? 0.2 : 0.1),
          borderRadius: BorderRadius.circular(JahatColors.radiusPill),
          border: Border.all(
            color: JahatColors.gems.withValues(alpha: isDark ? 0.35 : 0.2),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.diamond_rounded,
              size: 16,
              color: JahatColors.gems,
            ),
            const SizedBox(width: 4),
            Text(
              _toPersianDigits(summary.gems),
              style: const TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 12,
                fontWeight: FontWeight.bold,
                color: JahatColors.gems,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCoinsSection(GamificationSummary summary, bool isDark) {
    return InkWell(
      onTap: widget.onTapCoins,
      borderRadius: BorderRadius.circular(JahatColors.radiusPill),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        decoration: BoxDecoration(
          color: JahatColors.coins.withValues(alpha: isDark ? 0.2 : 0.1),
          borderRadius: BorderRadius.circular(JahatColors.radiusPill),
          border: Border.all(
            color: JahatColors.coins.withValues(alpha: isDark ? 0.35 : 0.2),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.monetization_on_rounded,
              size: 16,
              color: JahatColors.coins,
            ),
            const SizedBox(width: 4),
            Text(
              _toPersianDigits(summary.coins),
              style: const TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 12,
                fontWeight: FontWeight.bold,
                color: JahatColors.coins,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
