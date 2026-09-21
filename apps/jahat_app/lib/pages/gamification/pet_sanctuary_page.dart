import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/provider/pet_provider.dart';
import 'package:jahat/widgets/gamification/gamification_header.dart';
import 'package:jahat/widgets/template.dart';

/// Virtual Pet Companion (جهت‌یار) Sanctuary Page with stage evolutions,
/// mood states, interactive training/feeding, and accessory customization.
class PetSanctuaryPage extends ConsumerStatefulWidget {
  const PetSanctuaryPage({super.key});

  @override
  ConsumerState<PetSanctuaryPage> createState() => _PetSanctuaryPageState();
}

class _PetSanctuaryPageState extends ConsumerState<PetSanctuaryPage>
    with TickerProviderStateMixin {
  late AnimationController _bounceController;
  late Animation<double> _bounceAnimation;
  late AnimationController _pulseController;
  late Animation<double> _pulseAnimation;
  String _dialogueText = 'سلام رفیق! امروز چه مبحثی رو با هم فتح کنیم؟';

  @override
  void initState() {
    super.initState();
    _bounceController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..repeat(reverse: true);

    _bounceAnimation = Tween<double>(begin: 0, end: -12).animate(
      CurvedAnimation(parent: _bounceController, curve: Curves.easeInOut),
    );

    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2000),
    )..repeat(reverse: true);

    _pulseAnimation = Tween<double>(begin: 0.96, end: 1.04).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );

    Future.microtask(() {
      ref.read(petProvider.notifier).loadPet();
    });
  }

  @override
  void dispose() {
    _bounceController.dispose();
    _pulseController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final pet = ref.watch(petProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Template(
      pageTitle: 'همراه مجازی (جهت‌یار)',
      showBackButton: false,
      child: Scaffold(
        backgroundColor:
            isDark ? JahatColors.backgroundDark : JahatColors.background,
        body: Column(
          children: [
            // Sticky Gamification Header
            const GamificationHeader(),

            // Scrollable Pet Content
            Expanded(
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                padding:
                    const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                child: Column(
                  children: [
                    // Companion Dialogue Bubble
                    _buildDialogueBubble(pet, isDark),
                    const SizedBox(height: 20),

                    // Stage Evolution Stepper
                    _buildStageStepper(pet, isDark),
                    const SizedBox(height: 20),

                    // Animated Pet Character Viewport
                    _buildPetAvatar(pet, isDark),
                    const SizedBox(height: 14),

                    // Mood State Selector / Indicator
                    _buildMoodIndicatorRow(pet, isDark),
                    const SizedBox(height: 20),

                    // Evolution & XP Progress Card
                    _buildEvolutionCard(pet, isDark),
                    const SizedBox(height: 20),

                    // Primary Action Buttons
                    _buildActionButtons(pet, isDark),
                    const SizedBox(height: 16),

                    // Customization Button (Hats & Skins)
                    _buildCustomizationButton(pet, isDark),
                    const SizedBox(height: 32),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDialogueBubble(PetModel pet, bool isDark) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
        boxShadow: const [
          BoxShadow(color: Colors.black12, blurRadius: 6, offset: Offset(0, 2)),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: JahatColors.primary.withValues(alpha: 0.15),
              shape: BoxShape.circle,
            ),
            child: Icon(
              _getMoodIcon(pet.mood),
              color: JahatColors.primary,
              size: 20,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              _dialogueText,
              style: const TextStyle(
                fontFamily: 'IRANSans',
                fontSize: 13,
                fontWeight: FontWeight.w600,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStageStepper(PetModel pet, bool isDark) {
    final stages = [
      (PetEvolutionStage.egg, 'تخم', Icons.egg_outlined),
      (PetEvolutionStage.infant, 'نوزاد', Icons.child_care_rounded),
      (PetEvolutionStage.teen, 'نوجوان', Icons.psychology_rounded),
      (PetEvolutionStage.master, 'استاد', Icons.workspace_premium_rounded),
    ];

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: stages.map((item) {
          final stage = item.$1;
          final title = item.$2;
          final icon = item.$3;
          final isCurrent = pet.stage == stage;
          final isUnlocked = pet.stage.index >= stage.index;

          return Expanded(
            child: Column(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: isCurrent
                        ? JahatColors.primary
                        : isUnlocked
                            ? JahatColors.primary.withValues(alpha: 0.2)
                            : (isDark
                                ? const Color(0xFF1E293B)
                                : const Color(0xFFE2E8F0)),
                    border: Border.all(
                      color: isCurrent
                          ? JahatColors.accent
                          : isUnlocked
                              ? JahatColors.primary
                              : Colors.transparent,
                      width: isCurrent ? 2.5 : 1,
                    ),
                  ),
                  child: Icon(
                    icon,
                    size: 20,
                    color: isCurrent
                        ? Colors.white
                        : isUnlocked
                            ? JahatColors.primary
                            : (isDark ? Colors.white38 : Colors.black38),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  title,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 10.5,
                    fontWeight: isCurrent ? FontWeight.bold : FontWeight.normal,
                    color: isCurrent
                        ? JahatColors.primary
                        : (isDark ? Colors.white70 : Colors.black87),
                  ),
                ),
              ],
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildPetAvatar(PetModel pet, bool isDark) {
    final skinColor = _getSkinColor(pet.equippedSkin);

    return GestureDetector(
      onTap: () {
        HapticFeedback.lightImpact();
        ref.read(petProvider.notifier).setMood(PetMood.happy);
        setState(() {
          _dialogueText =
              'قلقلک نده! آماده‌ام با هم درس و کوئیز بعدی رو شروع کنیم!';
        });
      },
      child: AnimatedBuilder(
        animation: _bounceAnimation,
        builder: (context, child) {
          // If sleepy, gently breathe; if egg, wobble; otherwise bounce
          final yOffset = pet.mood == PetMood.sleepy
              ? _bounceAnimation.value * 0.3
              : _bounceAnimation.value;
          return Transform.translate(
            offset: Offset(0, yOffset),
            child: ScaleTransition(
              scale: pet.mood == PetMood.sleepy
                  ? _pulseAnimation
                  : const AlwaysStoppedAnimation(1.0),
              child: child,
            ),
          );
        },
        child: Container(
          width: 190,
          height: 190,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(
              colors: [
                skinColor.withValues(alpha: 0.35),
                Colors.transparent,
              ],
            ),
          ),
          child: Center(
            child: Stack(
              clipBehavior: Clip.none,
              alignment: Alignment.center,
              children: [
                // Base Body depending on Stage
                _buildStageBody(pet, skinColor),

                // Equipped Hat / Accessory
                if (pet.equippedHat != null && pet.equippedHat != 'none')
                  Positioned(
                    top: pet.stage == PetEvolutionStage.egg ? -4 : 2,
                    child: _buildEquippedHat(pet.equippedHat!),
                  ),

                // Mood Floating Badge
                Positioned(
                  bottom: 6,
                  right: 14,
                  child: Container(
                    padding: const EdgeInsets.all(6),
                    decoration: BoxDecoration(
                      color: isDark ? JahatColors.cardDark : Colors.white,
                      shape: BoxShape.circle,
                      boxShadow: const [
                        BoxShadow(color: Colors.black26, blurRadius: 4),
                      ],
                    ),
                    child: Icon(
                      _getMoodIcon(pet.mood),
                      size: 18,
                      color: _getMoodColor(pet.mood),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildStageBody(PetModel pet, Color skinColor) {
    switch (pet.stage) {
      case PetEvolutionStage.egg:
        return Container(
          width: 110,
          height: 130,
          decoration: BoxDecoration(
            color: skinColor,
            borderRadius: const BorderRadius.vertical(
              top: Radius.elliptical(55, 75),
              bottom: Radius.elliptical(55, 55),
            ),
            boxShadow: [
              BoxShadow(
                color: skinColor.withValues(alpha: 0.4),
                blurRadius: 18,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: Center(
            child: Icon(
              Icons.auto_awesome,
              size: 44,
              color: Colors.white.withValues(alpha: 0.8),
            ),
          ),
        );

      case PetEvolutionStage.infant:
        return Container(
          width: 120,
          height: 120,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: skinColor,
            boxShadow: [
              BoxShadow(
                color: skinColor.withValues(alpha: 0.4),
                blurRadius: 18,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: const Center(
            child: Icon(Icons.pets_rounded, size: 60, color: Colors.white),
          ),
        );

      case PetEvolutionStage.teen:
        return Container(
          width: 135,
          height: 135,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: skinColor,
            border: Border.all(color: JahatColors.accent, width: 2),
            boxShadow: [
              BoxShadow(
                color: skinColor.withValues(alpha: 0.45),
                blurRadius: 22,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: const Center(
            child:
                Icon(Icons.psychology_rounded, size: 70, color: Colors.white),
          ),
        );

      case PetEvolutionStage.master:
        return Container(
          width: 145,
          height: 145,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: skinColor,
            border: Border.all(color: Colors.amber, width: 3.5),
            boxShadow: [
              BoxShadow(
                color: Colors.amber.withValues(alpha: 0.5),
                blurRadius: 26,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: const Center(
            child: Icon(Icons.workspace_premium_rounded,
                size: 78, color: Colors.white),
          ),
        );
    }
  }

  Widget _buildEquippedHat(String hat) {
    IconData hatIcon;
    Color hatColor = JahatColors.accent;

    switch (hat) {
      case 'grad_cap':
        hatIcon = Icons.school_rounded;
        hatColor = Colors.amber;
        break;
      case 'crown':
        hatIcon = Icons.military_tech_rounded;
        hatColor = Colors.amber;
        break;
      case 'wizard':
        hatIcon = Icons.auto_awesome_rounded;
        hatColor = const Color(0xFFA855F7);
        break;
      case 'headband':
        hatIcon = Icons.flash_on_rounded;
        hatColor = const Color(0xFFEF4444);
        break;
      default:
        hatIcon = Icons.star_rounded;
    }

    return Container(
      padding: const EdgeInsets.all(6),
      decoration: BoxDecoration(
        color: hatColor,
        shape: BoxShape.circle,
        boxShadow: const [
          BoxShadow(color: Colors.black26, blurRadius: 4),
        ],
      ),
      child: Icon(hatIcon, size: 20, color: Colors.black87),
    );
  }

  Widget _buildMoodIndicatorRow(PetModel pet, bool isDark) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          decoration: BoxDecoration(
            color: _getMoodColor(pet.mood).withValues(alpha: 0.15),
            borderRadius: BorderRadius.circular(JahatColors.radiusPill),
            border: Border.all(
              color: _getMoodColor(pet.mood).withValues(alpha: 0.4),
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(_getMoodIcon(pet.mood),
                  size: 16, color: _getMoodColor(pet.mood)),
              const SizedBox(width: 6),
              Text(
                'حال و هوا: ${pet.mood.titleFa}',
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: _getMoodColor(pet.mood),
                ),
              ),
              const SizedBox(width: 8),
              Text(
                '• انرژی: ${pet.energy}٪',
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 11.5,
                  color: isDark ? Colors.white70 : Colors.black87,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildEvolutionCard(PetModel pet, bool isDark) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(JahatColors.radiusXl),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${pet.name} (سطح ${pet.level})',
                    style: const TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'مرحله رشد: ${pet.stage.titleFa}',
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12,
                      color: JahatColors.mutedForeground,
                    ),
                  ),
                ],
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: JahatColors.accent.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(JahatColors.radiusPill),
                ),
                child: Text(
                  '${pet.currentXp} / ${pet.requiredXpForNextStage} XP',
                  style: const TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                    color: JahatColors.accent,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Evolution progress bar
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(
              value: pet.evolutionProgress,
              minHeight: 10,
              backgroundColor: isDark ? Colors.white10 : Colors.black12,
              valueColor: const AlwaysStoppedAnimation(JahatColors.accent),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildActionButtons(PetModel pet, bool isDark) {
    return Column(
      children: [
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () {
                  ref.read(petProvider.notifier).feed();
                  setState(() {
                    _dialogueText =
                        'به‌به! انرژی مضاعف گرفتم. بزن بریم درس بخونیم!';
                  });
                },
                icon: const Icon(Icons.cookie_rounded,
                    color: JahatColors.accent),
                label: const Text('تغذیه دانایی'),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  textStyle: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: ElevatedButton.icon(
                onPressed: () {
                  ref.read(petProvider.notifier).train();
                  setState(() {
                    _dialogueText =
                        'تمرین و مطالعه فعال آغاز شد! ذهن آماده تست‌زنی است.';
                  });
                },
                icon: const Icon(Icons.school_rounded),
                label: const Text('مطالعه و تمرین'),
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  textStyle: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () {
                  ref.read(petProvider.notifier).sleep();
                  setState(() {
                    _dialogueText =
                        'هیس... جهت‌یار خوابیده تا انرژی ذهنش ریکاوری بشه.';
                  });
                },
                icon: const Icon(Icons.bedtime_rounded,
                    color: Color(0xFF6366F1)),
                label: const Text('خواب و استراحت'),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  textStyle: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () {
                  ref.read(petProvider.notifier).setMood(PetMood.happy);
                  setState(() {
                    _dialogueText = 'آخ جون نوازش! پر از انرژی مثبت شدم!';
                  });
                },
                icon: const Icon(Icons.favorite_rounded,
                    color: Color(0xFFEC4899)),
                label: const Text('نوازش و نشاط'),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  textStyle: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildCustomizationButton(PetModel pet, bool isDark) {
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: () => _showCustomizationSheet(pet, isDark),
        icon: const Icon(Icons.palette_outlined),
        label: const Text(
          'شخصی‌سازی ظاهر و اکسسوری‌ها',
          style: TextStyle(fontFamily: 'IRANSans', fontWeight: FontWeight.bold),
        ),
        style: ElevatedButton.styleFrom(
          backgroundColor: isDark ? JahatColors.cardDark : Colors.white,
          foregroundColor: JahatColors.primary,
          elevation: 1,
          side: const BorderSide(color: JahatColors.primary, width: 1.5),
          padding: const EdgeInsets.symmetric(vertical: 14),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(JahatColors.radiusMd),
          ),
        ),
      ),
    );
  }

  void _showCustomizationSheet(PetModel currentPet, bool isDark) {
    showModalBottomSheet(
      context: context,
      backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return Consumer(
          builder: (context, ref, _) {
            final pet = ref.watch(petProvider);

            final hats = [
              ('none', 'بدون کلاه', Icons.not_interested_rounded),
              ('grad_cap', 'کلاه فارغ‌التحصیلی', Icons.school_rounded),
              ('crown', 'تاج خرد', Icons.military_tech_rounded),
              ('wizard', 'کلاه جادوگر', Icons.auto_awesome_rounded),
              ('headband', 'هدبند تمرکز', Icons.flash_on_rounded),
            ];

            final skins = [
              ('classic_blue', 'آبی نیلگون', const Color(0xFF4F46E5)),
              ('cosmic_purple', 'بنفش کهکشانی', const Color(0xFF7C3AED)),
              ('gold_sun', 'طلایی خورشیدی', const Color(0xFFD97706)),
              ('emerald', 'سبز زمردی', const Color(0xFF059669)),
            ];

            return Directionality(
              textDirection: TextDirection.rtl,
              child: Padding(
                padding:
                    const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'انتخاب کلاه و نشان:',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: hats.map((item) {
                          final id = item.$1;
                          final label = item.$2;
                          final isSelected =
                              (pet.equippedHat ?? 'none') == id;
                          return ChoiceChip(
                            label: Text(label,
                                style: const TextStyle(
                                    fontFamily: 'IRANSans', fontSize: 11)),
                            selected: isSelected,
                            onSelected: (selected) {
                              if (selected) {
                                ref
                                    .read(petProvider.notifier)
                                    .customize(equippedHat: id);
                              }
                            },
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 20),
                      const Text(
                        'انتخاب رنگ پوسته:',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 12,
                        children: skins.map((item) {
                          final id = item.$1;
                          final color = item.$3;
                          final isSelected =
                              (pet.equippedSkin ?? 'classic_blue') == id;
                          return GestureDetector(
                            onTap: () {
                              ref
                                  .read(petProvider.notifier)
                                  .customize(equippedSkin: id);
                            },
                            child: Container(
                              width: 44,
                              height: 44,
                              decoration: BoxDecoration(
                                color: color,
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: isSelected
                                      ? Colors.white
                                      : Colors.transparent,
                                  width: 3,
                                ),
                                boxShadow: [
                                  if (isSelected)
                                    BoxShadow(
                                      color: color.withValues(alpha: 0.6),
                                      blurRadius: 8,
                                      offset: const Offset(0, 2),
                                    ),
                                ],
                              ),
                              child: isSelected
                                  ? const Icon(Icons.check,
                                      color: Colors.white, size: 22)
                                  : null,
                            ),
                          );
                        }).toList(),
                      ),
                      const SizedBox(height: 24),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(
                          onPressed: () => Navigator.pop(ctx),
                          child: const Text('ثبت تغییرات'),
                        ),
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

  Color _getSkinColor(String? skin) {
    switch (skin) {
      case 'cosmic_purple':
        return const Color(0xFF7C3AED);
      case 'gold_sun':
        return const Color(0xFFD97706);
      case 'emerald':
        return const Color(0xFF059669);
      case 'classic_blue':
      default:
        return JahatColors.primary;
    }
  }

  IconData _getMoodIcon(PetMood mood) {
    switch (mood) {
      case PetMood.happy:
        return Icons.sentiment_very_satisfied_rounded;
      case PetMood.sleepy:
        return Icons.bedtime_rounded;
      case PetMood.hungry:
        return Icons.restaurant_rounded;
      case PetMood.studying:
        return Icons.menu_book_rounded;
    }
  }

  Color _getMoodColor(PetMood mood) {
    switch (mood) {
      case PetMood.happy:
        return const Color(0xFF10B981);
      case PetMood.sleepy:
        return const Color(0xFF6366F1);
      case PetMood.hungry:
        return const Color(0xFFF59E0B);
      case PetMood.studying:
        return JahatColors.primary;
    }
  }
}
