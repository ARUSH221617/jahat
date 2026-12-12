import 'dart:async' show unawaited;
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/provider/connectivity_provider.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/pet_provider.dart';
import 'package:jahat/widgets/duo_3d_action_button.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/gamification/sanctuary_widgets.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/offline_banner.dart';
import 'package:jahat/widgets/template.dart';

/// Interactive Hodhod sanctuary (§7) — the living companion stage.
///
/// Replaces the old static mockup with a tactile game loop: tap Hodhod, feed,
/// train, rest or pet her, watch glossy XP / energy / bond bars react, and
/// evolve through the stepping-stone stages.
class PetSanctuaryPage extends ConsumerStatefulWidget {
  const PetSanctuaryPage({super.key});

  @override
  ConsumerState<PetSanctuaryPage> createState() => _PetSanctuaryPageState();
}

class _PetSanctuaryPageState extends ConsumerState<PetSanctuaryPage>
    with TickerProviderStateMixin {
  late final HodhodController _hodhod;
  late final AnimationController _floatController;
  late final AnimationController _orbitController;

  String _speech = 'سلام رفیق! امروز چه مبحثی رو با هم فتح کنیم؟';
  String? _floatLabel;
  bool _isBusy = false;

  @override
  void initState() {
    super.initState();
    _hodhod = HodhodController(
      initialPose: HodhodPose.wave,
      initialSpeech: _speech,
    );
    _floatController = AnimationController(
      vsync: this,
      duration: JahatMotion.durationCinematic,
    );
    _orbitController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2600),
    )..repeat();

    Future.microtask(() => ref.read(petProvider.notifier).loadPet());
  }

  @override
  void dispose() {
    _hodhod.dispose();
    _floatController.dispose();
    _orbitController.dispose();
    super.dispose();
  }

  void _say(String text, {HodhodPose? pose}) {
    setState(() => _speech = text);
    if (pose != null) {
      _hodhod.setPose(pose, speech: text);
    } else {
      _hodhod.speak(text);
    }
  }

  void _floatXp(int amount) {
    setState(() => _floatLabel = '+$amount XP');
    _floatController.forward(from: 0);
  }

  void _onTapHodhod() {
    HapticFeedback.lightImpact();
    _hodhod.tickle();
    ref.read(petProvider.notifier).addBond(1);    _say('قلقلک نده! 😆 آماده‌ام با هم درس بعدی رو شروع کنیم.');
  }

  Future<void> _interact({
    required String action,
    required int xp,
    required String speech,
    required HodhodPose pose,
  }) async {
    if (_isBusy) return;
    setState(() => _isBusy = true);
    unawaited(HapticFeedback.mediumImpact());

    final notifier = ref.read(petProvider.notifier);
    final before = ref.read(petProvider).stage;

    switch (action) {
      case 'feed':
        await notifier.feed();
      case 'train':
        await notifier.train();
      case 'sleep':
        await notifier.sleep();
      default:
        await notifier.setMood(PetMood.happy);
    }

    if (!mounted) return;
    notifier.addBond(2);
    if (!mounted) return;

    final after = ref.read(petProvider).stage;
    if (after.index > before.index) {
      _say(
        'وااای! تکامل یافتم! از این به بعد ${after.titleFa} هستم 🎉',
        pose: HodhodPose.jump,
      );
      _hodhod.celebrate(speech: _speech);
      unawaited(HapticFeedback.heavyImpact());
    } else {
      _say(speech, pose: pose);
    }

    _floatXp(xp);
    setState(() => _isBusy = false);
  }

  @override
  Widget build(BuildContext context) {
    final pet = ref.watch(petProvider);
    final summary = ref.watch(gamificationProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final hasLink = ref.watch(connectivityProvider);
    final isOffline = !hasLink || ref.read(petProvider.notifier).isOffline;

    // Re-sync the companion the moment the device regains a link.
    ref.listen<bool>(connectivityProvider, (previous, next) {
      if (next && previous == false) {
        unawaited(ref.read(petProvider.notifier).loadPet());
      }
    });

    return MoodScope(
      mood: JahatMood.world,
      child: Template(
        pageTitle: 'پناهگاه هدهد',
        showBackButton: false,
        child: Scaffold(
          backgroundColor:
              isDark ? JahatColors.backgroundDark : JahatColors.background,
          body: Column(
            children: [
              if (isOffline)
                OfflineBanner(
                  onRetry: () => ref.read(petProvider.notifier).loadPet(),
                ),
              Expanded(child: _buildBody(pet, summary, isDark, isOffline)),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBody(
    PetModel pet,
    GamificationSummary summary,
    bool isDark,
    bool isOffline,
  ) {
    if (!pet.isLoaded) {
      return isOffline
          ? ErrorState(
              error: 'اینترنت قطع است.',
              onRetry: () => ref.read(petProvider.notifier).loadPet(),
            )
          : const SanctuarySkeleton();
    }

    return SingleChildScrollView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.space16,
        AppDimensions.space12,
        AppDimensions.space16,
        AppDimensions.space96,
      ),
      child: Column(
        children: [
          _buildHud(summary, isDark),
          const SizedBox(height: AppDimensions.space8),
          _buildStage(pet, isDark),
          _buildVitals(pet, isDark),
          const SizedBox(height: AppDimensions.space16),
          _buildActions(isDark),
          const SizedBox(height: AppDimensions.space12),
          Duo3DActionButton.outline(
            label: 'اکسسوری و پوستۀ هدهد',
            icon: Icons.palette_outlined,
            onTap: () => _showCustomizationSheet(isDark),
          ),
          const SizedBox(height: AppDimensions.space24),
          SanctuaryTrail(stage: pet.stage, isDark: isDark),
        ],
      ),
    );
  }

  Widget _buildHud(GamificationSummary summary, bool isDark) {
    return Row(
      children: [
        Expanded(
          child: SanctuaryHudPill(
            icon: Icons.bolt_rounded,
            color: JahatWorldColors.xp,
            label: 'سطح',
            value: summary.currentLevel,
            isDark: isDark,
          ),
        ),
        const SizedBox(width: AppDimensions.space8),
        Expanded(
          child: SanctuaryHudPill(
            icon: Icons.local_fire_department_rounded,
            color: JahatWorldColors.streak,
            label: 'استمرار',
            value: summary.streakDays,
            isDark: isDark,
          ),
        ),
        const SizedBox(width: AppDimensions.space8),
        Expanded(
          child: SanctuaryHudPill(
            icon: Icons.diamond_rounded,
            color: JahatColors.gems,
            label: 'جم',
            value: summary.gems,
            isDark: isDark,
          ),
        ),
      ],
    );
  }

  Widget _buildStage(PetModel pet, bool isDark) {
    final glow = moodColorOf(pet.mood);

    return SizedBox(
      height: 372,
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.center,
        children: [
          Positioned(
            bottom: 44,
            child: Container(
              width: 296,
              height: 296,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    glow.withValues(alpha: isDark ? 0.26 : 0.16),
                    glow.withValues(alpha: 0.04),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),
          Positioned(
            bottom: 72,
            child: AnimatedBuilder(
              animation: _orbitController,
              builder: (context, _) {
                final t = _orbitController.value * 2 * math.pi;
                return SizedBox(
                  width: 282,
                  height: 282,
                  child: Stack(
                    children: List.generate(3, (i) {
                      final angle = t + i * (2 * math.pi / 3);
                      return Align(
                        alignment: Alignment(
                          math.cos(angle) * 0.92,
                          math.sin(angle) * 0.5,
                        ),
                        child: Opacity(
                          opacity: 0.22 + 0.4 * math.sin(angle).abs(),
                          child: const Icon(
                            Icons.auto_awesome,
                            size: 14,
                            color: JahatWorldColors.starFilled,
                          ),
                        ),
                      );
                    }),
                  ),
                );
              },
            ),
          ),
          Positioned(
            top: 0,
            child: SanctuarySpeechBubble(text: _speech, isDark: isDark),
          ),
          Positioned(
            bottom: 44,
            child: HodhodAnimationWidget(
              controller: _hodhod,
              size: 212,
              showSpeechBubble: false,
              showGlow: false,
              enableEyeTracking: true,
              enableTapToTickle: false,
              onTap: _onTapHodhod,
            ),
          ),
          Positioned(bottom: 24, child: _buildPerch(isDark)),
          Positioned(
            bottom: 164,
            child: AnimatedBuilder(
              animation: _floatController,
              builder: (context, child) {
                final t = _floatController.value;
                if (_floatLabel == null || t == 0) {
                  return const SizedBox.shrink();
                }
                return Opacity(
                  opacity: (1 - t).clamp(0.0, 1.0),
                  child: Transform.translate(
                    offset: Offset(0, -34 * Curves.easeOutCubic.transform(t)),
                    child: child,
                  ),
                );
              },
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space12,
                  vertical: AppDimensions.space4,
                ),
                decoration: BoxDecoration(
                  color: JahatWorldColors.xp,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
                  boxShadow: [
                    BoxShadow(
                      color: JahatWorldColors.xp.withValues(alpha: 0.45),
                      blurRadius: 12,
                    ),
                  ],
                ),
                child: Text(
                  _floatLabel ?? '',
                  textDirection: TextDirection.ltr,
                  style: const TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 13,
                    fontWeight: FontWeight.w900,
                    color: JahatColors.accentForeground,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPerch(bool isDark) {
    return Column(
      children: [
        Container(
          width: 132,
          height: 24,
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF1B2C35) : const Color(0xFFDCE9EE),
            borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
            border: Border.all(
              color: isDark ? const Color(0xFF2A3D47) : const Color(0xFFC7D9E1),
              width: 2,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: isDark ? 0.45 : 0.12),
                blurRadius: 18,
                offset: const Offset(0, 10),
              ),
            ],
          ),
        ),
        Container(
          width: 100,
          height: 7,
          margin: const EdgeInsets.only(top: 3),
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF12202A) : const Color(0xFFC9DAE2),
            borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
          ),
        ),
      ],
    );
  }

  Widget _buildVitals(PetModel pet, bool isDark) {
    final happiness = (58 + pet.bond).clamp(0, 100);
    final moodColor = moodColorOf(pet.mood);

    return SanctuaryTactileCard(
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      pet.name,
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 17,
                        fontWeight: FontWeight.w900,
                        color: isDark
                            ? JahatColors.foregroundDark
                            : JahatColors.foreground,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${pet.stage.titleFa} • سطح ${fa(pet.level)}',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        color: isDark
                            ? JahatColors.mutedForegroundDark
                            : JahatColors.mutedForeground,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.space12,
                  vertical: AppDimensions.space6,
                ),
                decoration: BoxDecoration(
                  color: moodColor.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(
                    AppDimensions.radiusPill,
                  ),
                  border: Border.all(color: moodColor.withValues(alpha: 0.45)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(moodIconOf(pet.mood), size: 14, color: moodColor),
                    const SizedBox(width: AppDimensions.space4),
                    Text(
                      pet.mood.titleFa,
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: moodColor,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space16),
          SanctuaryGlossyBar(
            label: 'انرژی',
            value: pet.evolutionProgress,
            fill: JahatColors.nodeCompleted,
            isDark: isDark,
            trailing: '${fa(pet.energy)}٪',
          ),
          const SizedBox(height: AppDimensions.space12),
          SanctuaryGlossyBar(
            label: 'پیوند',
            value: happiness / 100,
            fill: JahatWorldColors.streak,
            isDark: isDark,
            trailing: '${fa(happiness)}٪',
          ),
          const SizedBox(height: AppDimensions.space12),
          SanctuaryGlossyBar(
            label: 'تا تکامل بعدی',
            value: pet.evolutionProgress,
            fill: JahatWorldColors.xp,
            isDark: isDark,
            trailing:
                '${fa(pet.currentXp)} / ${fa(pet.requiredXpForNextStage)}',
          ),
        ],
      ),
    );
  }

  Widget _buildActions(bool isDark) {
    return Column(
      children: [
        Row(
          children: [
            Expanded(
              child: SanctuaryActionTile(
                label: 'تغذیه دانایی',
                icon: Icons.cookie_rounded,
                fill: JahatWorldColors.xp,
                lip: const Color(0xFFD49B00),
                ink: JahatColors.accentForeground,
                onTap: () => _interact(
                  action: 'feed',
                  xp: 15,
                  speech: 'به‌به! انرژی مضاعف گرفتم. بزن بریم درس بخونیم!',
                  pose: HodhodPose.thumbsup,
                ),
              ),
            ),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: SanctuaryActionTile(
                label: 'تمرین و مطالعه',
                icon: Icons.school_rounded,
                fill: const Color(0xFF4788F2),
                lip: const Color(0xFF2B66C9),
                ink: Colors.white,
                onTap: () => _interact(
                  action: 'train',
                  xp: 30,
                  speech: 'تمرین شروع شد! ذهنم آمادهٔ تست‌زنیه 🧠',
                  pose: HodhodPose.reading,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: AppDimensions.space8),
        Row(
          children: [
            Expanded(
              child: SanctuaryActionTile(
                label: 'خواب و استراحت',
                icon: Icons.bedtime_rounded,
                fill: isDark ? JahatColors.cardDark : Colors.white,
                lip: const Color(0xFF6366F1),
                ink: const Color(0xFF6366F1),
                onTap: () => _interact(
                  action: 'sleep',
                  xp: 5,
                  speech: 'هیس... دارم انرژی ذهنم رو ریکاوری می‌کنم.',
                  pose: HodhodPose.neutral,
                ),
              ),
            ),
            const SizedBox(width: AppDimensions.space8),
            Expanded(
              child: SanctuaryActionTile(
                label: 'نوازش و نشاط',
                icon: Icons.favorite_rounded,
                fill: isDark ? JahatColors.cardDark : Colors.white,
                lip: const Color(0xFFEC4899),
                ink: const Color(0xFFEC4899),
                onTap: _onTapHodhod,
              ),
            ),
          ],
        ),
      ],
    );
  }

  void _showCustomizationSheet(bool isDark) {
    const hats = [
      ('none', 'بدون کلاه', Icons.not_interested_rounded),
      ('grad_cap', 'کلاه فارغ‌التحصیلی', Icons.school_rounded),
      ('crown', 'تاج خرد', Icons.military_tech_rounded),
      ('wizard', 'کلاه جادوگر', Icons.auto_awesome_rounded),
      ('headband', 'هدبند تمرکز', Icons.flash_on_rounded),
    ];
    const skins = [
      ('classic_blue', 'آبی نیلگون', Color(0xFF4F46E5)),
      ('cosmic_purple', 'بنفش کهکشانی', Color(0xFF7C3AED)),
      ('gold_sun', 'طلایی خورشیدی', Color(0xFFD97706)),
      ('emerald', 'سبز زمردی', Color(0xFF059669)),
    ];

    showModalBottomSheet<void>(
      context: context,
      backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) {
        return Consumer(
          builder: (context, ref, _) {
            final pet = ref.watch(petProvider);
            final headingStyle = TextStyle(
              fontFamily: 'IRANYekan',
              fontSize: 14,
              fontWeight: FontWeight.w800,
              color:
                  isDark ? JahatColors.foregroundDark : JahatColors.foreground,
            );

            return SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(
                  AppDimensions.space20,
                  AppDimensions.space20,
                  AppDimensions.space20,
                  AppDimensions.space16,
                ),
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('کلاه و نشان هدهد', style: headingStyle),
                      const SizedBox(height: AppDimensions.space12),
                      Wrap(
                        spacing: AppDimensions.space8,
                        runSpacing: AppDimensions.space8,
                        children: hats.map((item) {
                          final (id, label, icon) = item;
                          final selected = (pet.equippedHat ?? 'none') == id;
                          return ChoiceChip(
                            avatar: Icon(icon, size: 16),
                            label: Text(
                              label,
                              style: const TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 11.5,
                              ),
                            ),
                            selected: selected,
                            onSelected: (_) {
                              HapticFeedback.selectionClick();
                              ref
                                  .read(petProvider.notifier)
                                  .customize(equippedHat: id);
                            },
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: AppDimensions.space20),
                      Text('پوستۀ هدهد', style: headingStyle),
                      const SizedBox(height: AppDimensions.space12),
                      Wrap(
                        spacing: AppDimensions.space12,
                        runSpacing: AppDimensions.space12,
                        children: skins.map((item) {
                          final (id, label, color) = item;
                          final selected =
                              (pet.equippedSkin ?? 'classic_blue') == id;
                          return Semantics(
                            label: label,
                            selected: selected,
                            button: true,
                            child: GestureDetector(
                              onTap: () {
                                HapticFeedback.selectionClick();
                                ref
                                    .read(petProvider.notifier)
                                    .customize(equippedSkin: id);
                              },
                              child: Container(
                                width: 48,
                                height: 48,
                                decoration: BoxDecoration(
                                  color: color,
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: selected
                                        ? JahatWorldColors.xp
                                        : Colors.transparent,
                                    width: 3,
                                  ),
                                  boxShadow: [
                                    if (selected)
                                      BoxShadow(
                                        color: color.withValues(alpha: 0.6),
                                        blurRadius: 10,
                                        offset: const Offset(0, 2),
                                      ),
                                  ],
                                ),
                                child: selected
                                    ? const Icon(
                                        Icons.check,
                                        color: Colors.white,
                                        size: 22,
                                      )
                                    : null,
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: AppDimensions.space24),
                      Duo3DActionButton.primary(
                        label: 'ثبت تغییرات',
                        icon: Icons.check_rounded,
                        onTap: () => Navigator.pop(ctx),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }
}
