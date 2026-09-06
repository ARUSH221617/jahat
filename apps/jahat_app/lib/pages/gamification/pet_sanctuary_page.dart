import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/provider/pet_provider.dart';
import 'package:jahat/widgets/template.dart';

/// Virtual Pet Companion (جهت‌یار) Sanctuary Page.
class PetSanctuaryPage extends ConsumerStatefulWidget {
  const PetSanctuaryPage({super.key});

  @override
  ConsumerState<PetSanctuaryPage> createState() => _PetSanctuaryPageState();
}

class _PetSanctuaryPageState extends ConsumerState<PetSanctuaryPage>
    with SingleTickerProviderStateMixin {
  late AnimationController _bounceController;
  late Animation<double> _bounceAnimation;
  String _dialogueText = 'سلام! امروز آماده‌ای با هم درس بخونیم؟';

  @override
  void initState() {
    super.initState();
    _bounceController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    )..repeat(reverse: true);

    _bounceAnimation = Tween<double>(begin: 0, end: -14).animate(
      CurvedAnimation(parent: _bounceController, curve: Curves.easeInOut),
    );

    Future.microtask(() {
      ref.read(petProvider.notifier).loadPet();
    });
  }

  @override
  void dispose() {
    _bounceController.dispose();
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
        body: SingleChildScrollView(
          physics: const BouncingScrollPhysics(),
          padding: const EdgeInsets.all(20),
          child: Column(
            children: [
              // Companion Dialogue Bubble
              _buildDialogueBubble(isDark),
              const SizedBox(height: 24),

              // Animated Pet Character Viewport
              _buildPetAvatar(pet, isDark),
              const SizedBox(height: 24),

              // Evolution & XP Progress Card
              _buildEvolutionCard(pet, isDark),
              const SizedBox(height: 24),

              // Interaction Actions
              _buildActionButtons(pet, isDark),
              const SizedBox(height: 40),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDialogueBubble(bool isDark) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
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
          const Icon(Icons.chat_bubble_outline_rounded,
              color: JahatColors.primary, size: 22),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              _dialogueText,
              style: const TextStyle(
                fontFamily: 'IRANSans',
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPetAvatar(PetModel pet, bool isDark) {
    return GestureDetector(
      onTap: () {
        HapticFeedback.lightImpact();
        setState(() {
          _dialogueText = 'قلقلک نده! بریم سراغ حل چندتا تست خفن!';
        });
      },
      child: AnimatedBuilder(
        animation: _bounceAnimation,
        builder: (context, child) {
          return Transform.translate(
            offset: Offset(0, _bounceAnimation.value),
            child: child,
          );
        },
        child: Container(
          width: 180,
          height: 180,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(
              colors: [
                JahatColors.accent.withValues(alpha: 0.35),
                Colors.transparent,
              ],
            ),
          ),
          child: Center(
            child: Stack(
              alignment: Alignment.center,
              children: [
                // Pet Avatar Base
                Container(
                  width: 130,
                  height: 130,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: JahatColors.primary,
                    boxShadow: [
                      BoxShadow(
                        color: JahatColors.primary.withValues(alpha: 0.4),
                        blurRadius: 20,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: const Center(
                    child: Icon(
                      Icons.pets_rounded,
                      size: 64,
                      color: Colors.white,
                    ),
                  ),
                ),

                // Crown or Hat if equipped
                Positioned(
                  top: 8,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: const BoxDecoration(
                      color: JahatColors.accent,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.school_rounded,
                        size: 24, color: JahatColors.foreground),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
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
                    'مرحله: ${pet.stage.titleFa} • حال: ${pet.mood.titleFa}',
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
                    fontFamily: 'IRANSans',
                    fontSize: 11,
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
    return Row(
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
            icon: const Icon(Icons.cookie_rounded, color: JahatColors.accent),
            label: const Text('تغذیه دانایی'),
            style: OutlinedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 14),
              textStyle: const TextStyle(
                  fontFamily: 'IRANSans', fontWeight: FontWeight.bold),
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: ElevatedButton.icon(
            onPressed: () {
              ref.read(petProvider.notifier).train();
              setState(() {
                _dialogueText = 'شروع کوئیز تمرینی سبک برای آماده‌سازی ذهن!';
              });
            },
            icon: const Icon(Icons.sports_esports_rounded),
            label: const Text('تمرین سریع'),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 14),
              textStyle: const TextStyle(
                  fontFamily: 'IRANSans', fontWeight: FontWeight.bold),
            ),
          ),
        ),
      ],
    );
  }
}
