import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_typography.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/exam/boss_battle_state.dart';
import 'package:jahat/models/exam/exam_model.dart';
import 'package:jahat/provider/boss_battle_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/utils/bidi.dart';
import 'package:jahat/widgets/atoms/jahat_bar.dart';
import 'package:jahat/widgets/atoms/jahat_button.dart';
import 'package:jahat/widgets/atoms/jahat_numeral.dart';
import 'package:jahat/widgets/exam/boss_hp_bar.dart';
import 'package:jahat/widgets/exam/combo_counter.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/exam/damage_number.dart';
import 'package:jahat/widgets/exam/shield_hex.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';

/// Gamified RPG Boss Battle Arena screen (§5.3).
class BossBattleScreen extends ConsumerStatefulWidget {
  final String examId;

  const BossBattleScreen({super.key, required this.examId});

  @override
  ConsumerState<BossBattleScreen> createState() => _BossBattleScreenState();
}

class _BossBattleScreenState extends ConsumerState<BossBattleScreen>
    with SingleTickerProviderStateMixin {
  late AnimationController _shakeController;
  int _currentQuestionIndex = 0;
  int? _selectedOptionIndex;
  String? _uploadedPaperUrl;
  bool _isUploadingPaper = false;

  bool _isLoading = true;
  String? _errorMessage;
  int _bossMaxHp = 100;
  List<ExamQuestion> _questions = [];

  // Arena states
  int _combo = 1;
  int _remainingSeconds = 180;
  Timer? _countdownTimer;
  final List<FloatingDamageItem> _damageNumbers = [];
  int _damageCounter = 0;
  bool _isShieldBlocking = false;

  @override
  void initState() {
    super.initState();
    _shakeController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );

    Future.microtask(() {
      ref
          .read(mascotControllerProvider.notifier)
          .setDockPosition(MascotDockPosition.dockArena);
      _loadExamData();
    });
  }

  void _startTimer() {
    _countdownTimer?.cancel();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) return;
      if (_remainingSeconds > 0) {
        setState(() => _remainingSeconds--);
        if (_remainingSeconds == 0) {
          timer.cancel();
          _handleTimeExpired();
        }
      } else {
        timer.cancel();
        _handleTimeExpired();
      }
    });
  }

  void _handleTimeExpired() {
    _countdownTimer?.cancel();
    _countdownTimer = null;
    final notifier = ref.read(bossBattleProvider(widget.examId).notifier);
    final mascotNotifier = ref.read(mascotControllerProvider.notifier);
    final currentState = ref.read(bossBattleProvider(widget.examId));
    final lethalDmg =
        currentState.studentCurrentHp + currentState.studentCurrentShield;
    notifier.bossAttack(lethalDmg > 0 ? lethalDmg : 200);
    mascotNotifier.react(
      MascotState.worried,
      speechText: 'زمان نبرد به پایان رسید!',
    );
  }

  Future<void> _loadExamData() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final examsApi = ref.read(examsApiProvider);
      ExamDetail? detail;
      try {
        detail = await examsApi.getExam(widget.examId);
      } catch (_) {}

      if (detail == null || detail.questions.isEmpty) {
        detail = await DatabaseService().examDao.getCachedExam(widget.examId);
      }

      if (detail != null && detail.questions.isNotEmpty) {
        _questions = detail.questions;
        _remainingSeconds = detail.durationSeconds ?? 180;
        _bossMaxHp = _questions.fold(
          0,
          (sum, q) => sum + (q.damagePoints > 0 ? q.damagePoints : 25),
        );
        ref
            .read(bossBattleProvider(widget.examId).notifier)
            .initBoss(
              bossType: detail.bossType ?? PredefinedBossType.mathGolem,
              maxHp: _bossMaxHp,
            );
        if (mounted) {
          setState(() => _isLoading = false);
          _startTimer();
        }
      } else {
        if (mounted) {
          setState(() {
            _isLoading = false;
            _errorMessage = 'سؤالات نبرد غول یافت نشد.';
          });
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = 'خطا در بارگذاری اطلاعات نبرد: $e';
        });
      }
    }
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _shakeController.dispose();
    super.dispose();
  }

  void _triggerShake() {
    _shakeController.forward(from: 0.0);
    HapticFeedback.heavyImpact();
  }

  void _spawnDamageNumber({required int amount, required bool isPlayerDealt}) {
    setState(() {
      _damageCounter++;
      final offset = (_damageCounter % 3 - 1) * 20.0;
      _damageNumbers.add(
        FloatingDamageItem(
          id: _damageCounter,
          amount: amount,
          isPlayerDealt: isPlayerDealt,
          xOffset: offset,
        ),
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    return MoodScope(mood: JahatMood.arena, child: _buildScaffold());
  }

  Widget _buildScaffold() {
    if (_isLoading) {
      return Scaffold(
        backgroundColor: JahatWorldColors.arenaFloor,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          foregroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.close_rounded),
            onPressed: () => context.pop(),
          ),
          title: const Text('نبرد با غول'),
        ),
        body: const LoadingState.exam(),
      );
    }

    if (_errorMessage != null || _questions.isEmpty) {
      return Scaffold(
        backgroundColor: JahatWorldColors.arenaFloor,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          foregroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.close_rounded),
            onPressed: () => context.pop(),
          ),
          title: const Text('نبرد با غول'),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(AppDimensions.space24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(
                  Icons.error_outline,
                  color: JahatWorldColors.damageTaken,
                  size: 48,
                ),
                const SizedBox(height: 16),
                Text(
                  _errorMessage ?? 'اطلاعات نبرد موجود نیست.',
                  style: const TextStyle(color: Colors.white, fontSize: 16),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                ElevatedButton.icon(
                  onPressed: _loadExamData,
                  icon: const Icon(Icons.refresh),
                  label: const Text('تلاش مجدد'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    final battleState = ref.watch(bossBattleProvider(widget.examId));

    return AnimatedBuilder(
      animation: _shakeController,
      builder: (context, child) {
        final dx = sin(_shakeController.value * pi * 8) * 6;
        return Transform.translate(offset: Offset(dx, 0), child: child);
      },
      child: Scaffold(
        backgroundColor: JahatWorldColors.arenaFloor,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          foregroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.close_rounded),
            onPressed: _confirmExit,
          ),
          title: const Text(
            'نبرد غول',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.bold,
              color: JahatWorldColors.xp,
            ),
          ),
          actions: [
            // Turn Counter (§5.3: دور ۴/۱۰)
            Center(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Text(
                      'دور ',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        color: Colors.white70,
                      ),
                    ),
                    JahatNumeral.persian(
                      _currentQuestionIndex + 1,
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                    const Text(
                      '/',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        color: Colors.white70,
                      ),
                    ),
                    JahatNumeral.persian(
                      _questions.length,
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            // Timer in codeMono with Latin numerals (§5.3)
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: _remainingSeconds < 30
                    ? JahatColors.destructive.withValues(alpha: 0.3)
                    : Colors.white12,
                borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                border: Border.all(
                  color: _remainingSeconds < 30
                      ? JahatColors.destructive
                      : Colors.white24,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.timer_outlined,
                    size: 14,
                    color: _remainingSeconds < 30
                        ? JahatColors.destructive
                        : Colors.white70,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    JahatBidi.wrapLatin(
                      '${(_remainingSeconds ~/ 60).toString().padLeft(2, '0')}:${(_remainingSeconds % 60).toString().padLeft(2, '0')}',
                    ),
                    style: AppTypography.codeMono.copyWith(
                      color: _remainingSeconds < 30
                          ? JahatColors.destructive
                          : Colors.white,
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        body: SafeArea(
          child: Stack(
            children: [
              if (battleState.isVictory)
                _buildVictoryScreen()
              else if (battleState.isDefeat)
                _buildDefeatScreen()
              else
                _buildBattleArena(battleState),

              // Floating Damage Numbers (§5.3)
              for (final item in _damageNumbers)
                Center(
                  child: DamageNumberWidget(
                    key: ValueKey(item.id),
                    item: item,
                    onFinished: () {
                      setState(() {
                        _damageNumbers.removeWhere((d) => d.id == item.id);
                      });
                    },
                  ),
                ),

              // Docked Companion in combat stance
              const MascotDock(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBattleArena(BossBattleState battleState) {
    final currentQ = _questions[_currentQuestionIndex];

    return Column(
      children: [
        // Boss HP Bar Header (§5.3)
        BossHpBar(
          currentHp: battleState.bossCurrentHp,
          maxHp: battleState.bossMaxHp,
          bossName: 'غول محاسبات',
          isVulnerable: currentQ.damagePoints > 25,
        ),

        // Question Arena Card (§5.3)
        Expanded(
          child: Container(
            margin: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space16,
              vertical: AppDimensions.space8,
            ),
            padding: const EdgeInsets.all(AppDimensions.space16),
            decoration: BoxDecoration(
              color: const Color(0xFF101D22),
              borderRadius: BorderRadius.circular(
                AppDimensions.radiusArenaPanel,
              ),
              border: Border.all(
                color: const Color(0x1AFFFFFF),
                width: AppDimensions.strokeBold,
              ),
            ),
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: JahatColors.primary.withValues(alpha: 0.3),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          currentQ.submissionType == SubmissionType.paperUpload
                              ? 'پاسخ تشریحی روی کاغذ'
                              : 'چندگزینه‌ای',
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 11,
                            color: Color(0xFF818CF8),
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                      ComboCounter(combo: _combo),
                    ],
                  ),
                  const SizedBox(height: 12),

                  // Question Text
                  Text(
                    currentQ.questionText,
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 15.5,
                      color: Colors.white,
                      fontWeight: FontWeight.w600,
                      height: 1.5,
                    ),
                  ),
                  const SizedBox(height: 20),

                  // Paper Upload Section or Multiple Choice
                  if (currentQ.submissionType == SubmissionType.paperUpload)
                    _buildPaperUploadSection()
                  else
                    _buildOptionsList(currentQ),
                ],
              ),
            ),
          ),
        ),

        // Student HP Shield & Action Controls (§5.3)
        _buildStudentFooter(currentQ, battleState),
      ],
    );
  }

  Widget _buildOptionsList(ExamQuestion question) {
    return Column(
      children: [
        for (int i = 0; i < question.options.length; i++) ...[
          Material(
            color: Colors.transparent,
            child: InkWell(
              borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
              onTap: () => setState(() => _selectedOptionIndex = i),
              child: Container(
                margin: const EdgeInsets.only(bottom: 10),
                constraints: const BoxConstraints(
                  minHeight: 56,
                ), // 56dp min height (§5.3)
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
                decoration: BoxDecoration(
                  color: _selectedOptionIndex == i
                      ? JahatColors.primary.withValues(alpha: 0.4)
                      : const Color(0xFF142228),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  border: Border.all(
                    color: _selectedOptionIndex == i
                        ? JahatColors.primary
                        : Colors.white12,
                    width: _selectedOptionIndex == i ? 1.5 : 1.0,
                  ),
                ),
                child: Row(
                  children: [
                    JahatNumeral.persian(
                      i + 1,
                      suffix: '. ',
                      style: const TextStyle(
                        fontFamily: 'IRANYekan',
                        color: Colors.white70,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    Expanded(
                      child: Text(
                        question.options[i]['text'] ?? '',
                        style: const TextStyle(
                          fontFamily: 'IRANSans',
                          color: Colors.white,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildPaperUploadSection() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF142228),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        children: [
          const Icon(
            Icons.document_scanner_rounded,
            size: 48,
            color: JahatWorldColors.xp,
          ),
          const SizedBox(height: 12),
          const Text(
            'پاسخ خود را روی یک برگه سفید بنویسید و تصویر آن را با دوربین بگیرید.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: 'IRANSans',
              color: Colors.white70,
              fontSize: 13,
            ),
          ),
          const SizedBox(height: 16),
          if (_uploadedPaperUrl != null) ...[
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: JahatWorldColors.playerHp.withValues(alpha: 0.2),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: const [
                  Icon(
                    Icons.check_circle_rounded,
                    color: JahatWorldColors.playerHp,
                    size: 18,
                  ),
                  SizedBox(width: 6),
                  Text(
                    'تصویر برگه با موفقیت ثبت شد',
                    style: TextStyle(color: Colors.white, fontSize: 12),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],
          ElevatedButton.icon(
            onPressed: _isUploadingPaper ? null : _handlePaperPick,
            icon: _isUploadingPaper
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : const Icon(Icons.camera_alt_rounded),
            label: Text(
              _uploadedPaperUrl != null
                  ? 'تغییر تصویر برگه'
                  : 'عکس گرفتن از برگه',
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStudentFooter(
    ExamQuestion question,
    BossBattleState battleState,
  ) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space16,
        vertical: AppDimensions.space12,
      ),
      decoration: const BoxDecoration(
        color: Color(0xFF0C161B),
        border: Border(top: BorderSide(color: Color(0x1AFFFFFF))),
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              // Shield Hex Ring (§5.3)
              Row(
                children: [
                  ShieldHex(shieldPoints: 42, isBlocking: _isShieldBlocking),
                  const SizedBox(width: AppDimensions.space8),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'جان شما:',
                        style: TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 11,
                          color: Colors.white70,
                        ),
                      ),
                      Row(
                        children: [
                          JahatNumeral.persian(
                            battleState.studentCurrentHp,
                            style: const TextStyle(
                              fontFamily: 'IRANYekan',
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              color: JahatWorldColors.playerHp,
                            ),
                          ),
                          const Text(
                            ' / ',
                            style: TextStyle(
                              color: Colors.white38,
                              fontSize: 11,
                            ),
                          ),
                          JahatNumeral.persian(
                            battleState.studentMaxHp,
                            style: const TextStyle(
                              fontFamily: 'IRANYekan',
                              fontSize: 12,
                              color: Colors.white70,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ],
              ),

              // Player HP Bar (88dp wide, 10dp tall §5.3)
              SizedBox(
                width: 88,
                child: JahatBar(
                  value: battleState.studentHpPercent,
                  height: 10,
                  fillColor: JahatWorldColors.playerHp,
                  hasGlow: true,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Attack Action Button
          SizedBox(
            width: double.infinity,
            height: 48,
            child: JahatButton(
              label: _currentQuestionIndex < _questions.length - 1
                  ? 'پرتاب ضربه و نوبت بعد'
                  : 'پایان نبرد',
              onPressed:
                  ((_selectedOptionIndex == null &&
                              _uploadedPaperUrl == null) ||
                          _remainingSeconds <= 0)
                      ? null
                      : _handleAttackAction,
              variant: JahatButtonVariant.primary,
              icon: const Icon(Icons.flash_on_rounded, size: 20),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _handlePaperPick() async {
    final picker = ImagePicker();
    final pickedFile = await picker.pickImage(
      source: ImageSource.camera,
      imageQuality: 80,
    );

    if (pickedFile != null) {
      setState(() => _isUploadingPaper = true);
      try {
        final api = ref.read(apiServiceProvider);
        final uploadData = await api.media.getUploadUrl(
          filename: pickedFile.name,
          contentType: 'image/jpeg',
        );
        final uploadUrl = uploadData['uploadUrl'] as String?;
        final publicUrl = uploadData['publicUrl'] as String?;

        if (uploadUrl != null) {
          final bytes = await pickedFile.readAsBytes();
          await api.media.uploadBytesToPresignedUrl(
            uploadUrl: uploadUrl,
            fileBytes: bytes,
            contentType: 'image/jpeg',
          );
        }

        if (mounted) {
          setState(() {
            _uploadedPaperUrl = publicUrl ?? uploadUrl;
            _isUploadingPaper = false;
          });
        }
      } catch (e) {
        if (mounted) {
          setState(() {
            _uploadedPaperUrl = null;
            _isUploadingPaper = false;
          });
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text('خطا در ارسال تصویر: $e')));
        }
      }
    }
  }

  void _handleAttackAction() {
    if (_remainingSeconds <= 0) return;
    final battleState = ref.read(bossBattleProvider(widget.examId));
    if (battleState.isDefeat || battleState.isVictory) return;

    final currentQ = _questions[_currentQuestionIndex];
    final isCorrect = currentQ.submissionType == SubmissionType.paperUpload
        ? true
        : (_selectedOptionIndex.toString() == currentQ.correctAnswer);

    final notifier = ref.read(bossBattleProvider(widget.examId).notifier);
    final mascotNotifier = ref.read(mascotControllerProvider.notifier);

    if (isCorrect) {
      HapticFeedback.heavyImpact();
      final dmg = currentQ.damagePoints > 0 ? currentQ.damagePoints : 25;
      _spawnDamageNumber(amount: dmg, isPlayerDealt: true);
      notifier.attackBoss(dmg);
      mascotNotifier.react(
        MascotState.happy,
        speechText: 'عالی بود! ضربه کاری زدی.',
      );
      setState(() => _combo++);
    } else {
      _triggerShake();
      _isShieldBlocking = true;
      _spawnDamageNumber(amount: 35, isPlayerDealt: false);
      notifier.bossAttack(35);
      mascotNotifier.react(
        MascotState.hurt,
        speechText: 'مراقب باش! غول ضدحمله زد.',
      );
      setState(() {
        _combo = 1;
      });
      Future.delayed(const Duration(milliseconds: 500), () {
        if (mounted) setState(() => _isShieldBlocking = false);
      });
    }

    final updatedState = ref.read(bossBattleProvider(widget.examId));
    if (updatedState.isVictory) {
      mascotNotifier.react(
        MascotState.celebrating,
        speechText: 'تبریک! غول شکست خورد!',
      );
      return;
    }
    if (updatedState.isDefeat) {
      mascotNotifier.react(
        MascotState.defeated,
        speechText: 'این بار نشد، اما دوباره تلاش می‌کنیم.',
      );
      return;
    }

    if (_currentQuestionIndex < _questions.length - 1) {
      setState(() {
        _currentQuestionIndex++;
        _selectedOptionIndex = null;
        _uploadedPaperUrl = null;
      });
    } else {
      notifier.attackBoss(updatedState.bossCurrentHp);
    }
  }

  Widget _buildVictoryScreen() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(
              Icons.military_tech_rounded,
              size: 96,
              color: JahatWorldColors.xp,
            ),
            const SizedBox(height: 20),
            const Text(
              'پیروزی در نبرد غول!',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 24,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Text(
                  'امتیاز کسب شده: ',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    color: Colors.white70,
                  ),
                ),
                JahatNumeral.persian(
                  250,
                  suffix: ' XP',
                  style: const TextStyle(
                    fontFamily: 'IRANYekan',
                    fontWeight: FontWeight.bold,
                    color: JahatWorldColors.xp,
                  ),
                ),
                const SizedBox(width: 16),
                JahatNumeral.persian(
                  15,
                  suffix: ' الماس',
                  style: const TextStyle(
                    fontFamily: 'IRANYekan',
                    fontWeight: FontWeight.bold,
                    color: JahatWorldColors.gem,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            // Star rating stamps
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(3, (index) {
                return const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 4),
                  child: Icon(
                    Icons.star_rounded,
                    size: 36,
                    color: JahatWorldColors.xp,
                  ),
                );
              }),
            ),
            const SizedBox(height: 32),
            JahatButton(
              label: 'ادامه و مشاهده کارنامه',
              onPressed: () {
                context.pushReplacement('/exam/result/${widget.examId}');
              },
              variant: JahatButtonVariant.primary,
              size: JahatButtonSize.lg,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDefeatScreen() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppDimensions.space24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(
              Icons.shield_outlined,
              size: 72,
              color: JahatColors.mutedForegroundDark,
            ),
            const SizedBox(height: 20),
            // Non-punitive copy (§5.3)
            const Text(
              'این غول قوی‌تر از امروز ما بود.',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 20,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 12),
            const Text(
              'هیچ امتیازی از دست نرفت! تمرین هدفمند بهت کمک میکنه راحت‌تر شکستش بدی.',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: 'IRANSans',
                fontSize: 14,
                color: Colors.white70,
              ),
            ),
            const SizedBox(height: 32),
            Row(
              children: [
                Expanded(
                  child: JahatButton(
                    label: 'تمرین هدفمند',
                    onPressed: () => context.push('/remedial'),
                    variant: JahatButtonVariant.primary,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: JahatButton(
                    label: 'تلاش دوباره',
                    onPressed: _loadExamData,
                    variant: JahatButtonVariant.secondary,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  void _confirmExit() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('خروج از نبرد'),
        content: const Text(
          'با خروج از صفحه، پیشرفت این نبرد ذخیره نخواهد شد.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('ادامه نبرد'),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              context.pop();
            },
            child: const Text('خروج', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );
  }
}
