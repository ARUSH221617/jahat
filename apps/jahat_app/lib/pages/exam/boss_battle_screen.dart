import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/exam/boss_battle_state.dart';
import 'package:jahat/models/exam/exam_model.dart';
import 'package:jahat/provider/boss_battle_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';

/// Gamified RPG Boss Battle Arena screen.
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
  final bool _isAnswerChecked = false;
  String? _uploadedPaperUrl;
  bool _isUploadingPaper = false;

  bool _isLoading = true;
  String? _errorMessage;
  int _bossMaxHp = 100;
  List<ExamQuestion> _questions = [];

  @override
  void initState() {
    super.initState();
    _shakeController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );

    Future.microtask(() => _loadExamData());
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
        _bossMaxHp = _questions.fold(
          0,
          (sum, q) => sum + (q.damagePoints > 0 ? q.damagePoints : 25),
        );
        ref.read(bossBattleProvider(widget.examId).notifier).initBoss(
              bossType: detail.bossType ?? PredefinedBossType.mathGolem,
              maxHp: _bossMaxHp,
            );
        if (mounted) {
          setState(() => _isLoading = false);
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
    _shakeController.dispose();
    super.dispose();
  }

  void _triggerShake() {
    _shakeController.forward(from: 0.0);
    HapticFeedback.heavyImpact();
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(
        backgroundColor: Color(0xFF0F1026),
        body: Center(
          child: CircularProgressIndicator(color: JahatColors.accent),
        ),
      );
    }

    if (_errorMessage != null || _questions.isEmpty) {
      return Scaffold(
        backgroundColor: const Color(0xFF0F1026),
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
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(
                  Icons.error_outline,
                  color: Colors.redAccent,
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
        return Transform.translate(
          offset: Offset(dx, 0),
          child: child,
        );
      },
      child: Scaffold(
        backgroundColor: const Color(0xFF0F1026), // Dark Arena Background
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          foregroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.close_rounded),
            onPressed: () => _confirmExit(),
          ),
          title: const Text(
            '👑 نبرد ویژه با غول فصل',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.bold,
              color: JahatColors.accent,
            ),
          ),
          actions: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Center(
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.white12,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    'سوال ${_currentQuestionIndex + 1} از ${_questions.length}',
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
        body: SafeArea(
          child: battleState.isVictory
              ? _buildVictoryScreen()
              : battleState.isDefeat
                  ? _buildDefeatScreen()
                  : _buildBattleArena(battleState),
        ),
      ),
    );
  }

  Widget _buildBattleArena(BossBattleState battleState) {
    final currentQ = _questions[_currentQuestionIndex];

    return Column(
      children: [
        // Boss HP Bar & Character Header
        _buildBossHeader(battleState),

        // Question Arena Card
        Expanded(
          child: Container(
            margin: const EdgeInsets.all(16),
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: const Color(0xFF1B1D36),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: const Color(0xFF2C3058)),
            ),
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Question Type Badge
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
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
                  const SizedBox(height: 12),

                  // Question Text
                  Text(
                    currentQ.questionText,
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 16,
                      color: Colors.white,
                      fontWeight: FontWeight.w600,
                      height: 1.5,
                    ),
                  ),
                  const SizedBox(height: 24),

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

        // Student HP Shield & Action Controls
        _buildStudentFooter(currentQ, battleState),
      ],
    );
  }

  Widget _buildBossHeader(BossBattleState battleState) {
    final bossHpPercent = battleState.bossHpPercent;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: const [
                  Icon(Icons.shield_outlined,
                      color: Colors.redAccent, size: 22),
                  SizedBox(width: 8),
                  Text(
                    'غول معادلات درجه دو',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                    ),
                  ),
                ],
              ),
              Text(
                '${battleState.bossCurrentHp} / ${battleState.bossMaxHp} HP',
                style: const TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 12,
                  color: Colors.redAccent,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),

          // Glowing HP Bar
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(
              value: bossHpPercent,
              minHeight: 12,
              backgroundColor: Colors.white12,
              valueColor: const AlwaysStoppedAnimation(Color(0xFFEF4444)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildOptionsList(ExamQuestion question) {
    return Column(
      children: [
        for (int i = 0; i < question.options.length; i++) ...[
          Material(
            color: Colors.transparent,
            child: InkWell(
              borderRadius: BorderRadius.circular(JahatColors.radiusMd),
              onTap: _isAnswerChecked
                  ? null
                  : () => setState(() => _selectedOptionIndex = i),
              child: Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  color: _selectedOptionIndex == i
                      ? JahatColors.primary.withValues(alpha: 0.35)
                      : const Color(0xFF25284B),
                  borderRadius: BorderRadius.circular(JahatColors.radiusMd),
                  border: Border.all(
                    color: _selectedOptionIndex == i
                        ? JahatColors.primary
                        : Colors.white10,
                    width: _selectedOptionIndex == i ? 1.5 : 1.0,
                  ),
                ),
                child: Row(
                  children: [
                    Text(
                      '${i + 1}. ',
                      style: const TextStyle(
                          color: Colors.white70, fontWeight: FontWeight.bold),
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
        color: const Color(0xFF25284B),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        children: [
          const Icon(Icons.document_scanner_rounded,
              size: 48, color: JahatColors.accent),
          const SizedBox(height: 12),
          const Text(
            'پاسخ خود را روی یک برگه سفید بنویسید و تصویر آن را با دوربین بگیرید.',
            textAlign: TextAlign.center,
            style: TextStyle(
                fontFamily: 'IRANSans', color: Colors.white70, fontSize: 13),
          ),
          const SizedBox(height: 16),
          if (_uploadedPaperUrl != null) ...[
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: JahatColors.nodeCompleted.withValues(alpha: 0.2),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: const [
                  Icon(Icons.check_circle_rounded,
                      color: JahatColors.nodeCompleted, size: 18),
                  SizedBox(width: 6),
                  Text('تصویر برگه با موفقیت ثبت شد',
                      style: TextStyle(color: Colors.white, fontSize: 12)),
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
                        strokeWidth: 2, color: Colors.white),
                  )
                : const Icon(Icons.camera_alt_rounded),
            label: Text(_uploadedPaperUrl != null
                ? 'تغییر تصویر برگه'
                : 'عکس گرفتن از برگه'),
          ),
        ],
      ),
    );
  }

  Widget _buildStudentFooter(
      ExamQuestion question, BossBattleState battleState) {
    final studentHpPercent = battleState.studentHpPercent;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
      decoration: const BoxDecoration(
        color: Color(0xFF14162B),
        border: Border(top: BorderSide(color: Color(0xFF2C3058))),
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'سپر و جان شما:',
                style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 12,
                    color: Colors.white70),
              ),
              Text(
                '${battleState.studentCurrentHp} / ${battleState.studentMaxHp} HP',
                style: const TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 12,
                  color: Color(0xFF38BDF8),
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(
              value: studentHpPercent,
              minHeight: 8,
              backgroundColor: Colors.white12,
              valueColor: const AlwaysStoppedAnimation(Color(0xFF38BDF8)),
            ),
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            height: 48,
            child: ElevatedButton.icon(
              onPressed:
                  (_selectedOptionIndex == null && _uploadedPaperUrl == null)
                      ? null
                      : _handleAttackAction,
              icon: const Icon(Icons.flash_on_rounded),
              label: Text(
                _currentQuestionIndex < _questions.length - 1
                    ? 'پرتاب ضربه و سوال بعدی'
                    : 'پایان نبرد',
                style: const TextStyle(
                    fontFamily: 'IRANSans', fontWeight: FontWeight.bold),
              ),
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
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('خطا در ارسال تصویر: $e')),
          );
        }
      }
    }
  }

  void _handleAttackAction() {
    final currentQ = _questions[_currentQuestionIndex];
    final isCorrect = currentQ.submissionType == SubmissionType.paperUpload
        ? true
        : (_selectedOptionIndex.toString() == currentQ.correctAnswer);

    final notifier = ref.read(bossBattleProvider(widget.examId).notifier);

    if (isCorrect) {
      // Strike the boss
      HapticFeedback.lightImpact();
      notifier.attackBoss(currentQ.damagePoints);
    } else {
      // Boss retaliates
      _triggerShake();
      notifier.bossAttack(35);
    }

    final updatedState = ref.read(bossBattleProvider(widget.examId));
    if (updatedState.isVictory || updatedState.isDefeat) {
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
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.military_tech_rounded,
                size: 96, color: JahatColors.accent),
            const SizedBox(height: 20),
            const Text(
              '🎉 غول با موفقیت شکست خورد!',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 24,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 12),
            const Text(
              'شما با تسلط بر مباحث این فصل، نشان افتخار دریافت کردید.\n+۲۵۰ امتیاز XP و +۱۵ الماس به حساب شما افزوده شد.',
              textAlign: TextAlign.center,
              style: TextStyle(
                  fontFamily: 'IRANSans', fontSize: 14, color: Colors.white70),
            ),
            const SizedBox(height: 32),
            ElevatedButton(
              onPressed: () {
                context.pushReplacement('/exam/result/${widget.examId}');
              },
              child: const Text('مشاهده کارنامه و کارت‌های هوش مصنوعی'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDefeatScreen() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.sentiment_dissatisfied_rounded,
                size: 84, color: Colors.redAccent),
            const SizedBox(height: 20),
            const Text(
              'شکست در نبرد غول!',
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 22,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 12),
            const Text(
              'سپر شما به اتمام رسید. ویدیوهای آموزشی این فصل را مجدداً مشاهده نموده و دوباره شانس خود را امتحان کنید.',
              textAlign: TextAlign.center,
              style: TextStyle(
                  fontFamily: 'IRANSans', fontSize: 14, color: Colors.white70),
            ),
            const SizedBox(height: 28),
            ElevatedButton(
              onPressed: () => context.pop(),
              child: const Text('بازگشت به نقشه راه'),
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
        content:
            const Text('با خروج از صفحه، پیشرفت این نبرد ذخیره نخواهد شد.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('ادامه نبرد')),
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
