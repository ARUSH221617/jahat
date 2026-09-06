import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/exam/exam_model.dart';
import 'package:jahat/services/api.dart';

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

  // Boss Battle State simulation
  int _bossMaxHp = 100;
  int _bossCurrentHp = 100;
  final int _studentMaxHp = 100;
  int _studentCurrentHp = 100;
  bool _isVictory = false;
  bool _isDefeat = false;

  late List<ExamQuestion> _questions;

  @override
  void initState() {
    super.initState();
    _shakeController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );

    _questions = _generateMockBossQuestions(widget.examId);
    _bossMaxHp = _questions.fold(0, (sum, q) => sum + q.damagePoints);
    _bossCurrentHp = _bossMaxHp;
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
          child: _isVictory
              ? _buildVictoryScreen()
              : _isDefeat
                  ? _buildDefeatScreen()
                  : _buildBattleArena(),
        ),
      ),
    );
  }

  Widget _buildBattleArena() {
    final currentQ = _questions[_currentQuestionIndex];

    return Column(
      children: [
        // Boss HP Bar & Character Header
        _buildBossHeader(),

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
        _buildStudentFooter(currentQ),
      ],
    );
  }

  Widget _buildBossHeader() {
    final bossHpPercent = (_bossCurrentHp / _bossMaxHp).clamp(0.0, 1.0);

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
                '$_bossCurrentHp / $_bossMaxHp HP',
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

  Widget _buildStudentFooter(ExamQuestion question) {
    final studentHpPercent =
        (_studentCurrentHp / _studentMaxHp).clamp(0.0, 1.0);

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
                '$_studentCurrentHp / $_studentMaxHp HP',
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
        final publicUrl = uploadData['publicUrl'] ??
            'https://storage.jahat.ir/mock_paper.jpg';
        setState(() {
          _uploadedPaperUrl = publicUrl;
          _isUploadingPaper = false;
        });
      } catch (_) {
        setState(() {
          _uploadedPaperUrl = 'mock_uploaded';
          _isUploadingPaper = false;
        });
      }
    }
  }

  void _handleAttackAction() {
    final currentQ = _questions[_currentQuestionIndex];
    final isCorrect = currentQ.submissionType == SubmissionType.paperUpload
        ? true
        : (_selectedOptionIndex.toString() == currentQ.correctAnswer);

    if (isCorrect) {
      // Strike the boss
      HapticFeedback.lightImpact();
      setState(() {
        _bossCurrentHp = max(0, _bossCurrentHp - currentQ.damagePoints);
      });
    } else {
      // Boss retaliates
      _triggerShake();
      setState(() {
        _studentCurrentHp = max(0, _studentCurrentHp - 35);
      });
    }

    if (_bossCurrentHp <= 0) {
      setState(() => _isVictory = true);
      return;
    }

    if (_studentCurrentHp <= 0) {
      setState(() => _isDefeat = true);
      return;
    }

    if (_currentQuestionIndex < _questions.length - 1) {
      setState(() {
        _currentQuestionIndex++;
        _selectedOptionIndex = null;
        _uploadedPaperUrl = null;
      });
    } else {
      setState(() => _isVictory = true);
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

  List<ExamQuestion> _generateMockBossQuestions(String examId) {
    return [
      ExamQuestion(
        id: 'q1',
        examId: examId,
        questionText:
            'اگر در معادله ax^2 + bx + c = 0 مقدار دلتا صفر باشد، تعداد ریشه‌ها چقدر است؟',
        type: QuestionType.multipleChoice,
        submissionType: SubmissionType.inAppInput,
        options: const [
          {'id': '0', 'text': 'فاقد ریشه حقیقی'},
          {'id': '1', 'text': 'یک ریشه مضاعف حقیقی'},
          {'id': '2', 'text': 'دو ریشه متمایز'},
          {'id': '3', 'text': 'بی‌شمار ریشه'},
        ],
        correctAnswer: '1',
        score: 25,
        damagePoints: 35,
        order: 1,
      ),
      ExamQuestion(
        id: 'q2',
        examId: examId,
        questionText: 'مجموع ریشه‌های معادله x^2 - 5x + 6 = 0 کدام است؟',
        type: QuestionType.multipleChoice,
        submissionType: SubmissionType.inAppInput,
        options: const [
          {'id': '0', 'text': '-5'},
          {'id': '1', 'text': '5'},
          {'id': '2', 'text': '6'},
          {'id': '3', 'text': '-6'},
        ],
        correctAnswer: '1',
        score: 25,
        damagePoints: 35,
        order: 2,
      ),
      ExamQuestion(
        id: 'q3',
        examId: examId,
        questionText:
            'پاسخ کامل تشریحی معادله 2x^2 + 7x - 4 = 0 را روی کاغذ محاسبه و تصویر آن را ارسال کنید.',
        type: QuestionType.descriptive,
        submissionType: SubmissionType.paperUpload,
        options: const [],
        score: 50,
        damagePoints: 30,
        order: 3,
      ),
    ];
  }
}
