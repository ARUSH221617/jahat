import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/ai/remedial_model.dart';
import 'package:jahat/provider/remedial_provider.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';

/// Comprehensive Exam Result Report Page with AI Remedial Intervention Cards.
class ExamResultReportPage extends ConsumerStatefulWidget {
  final String submissionId;

  const ExamResultReportPage({super.key, required this.submissionId});

  @override
  ConsumerState<ExamResultReportPage> createState() =>
      _ExamResultReportPageState();
}

class _ExamResultReportPageState extends ConsumerState<ExamResultReportPage> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      ref
          .read(remedialProvider.notifier)
          .loadReportForSubmission(widget.submissionId);
    });
  }

  @override
  Widget build(BuildContext context) {
    final remedialState = ref.watch(remedialProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    if (remedialState.isLoading && remedialState.report == null) {
      return const Template(
        pageTitle: 'کارنامه و کارت‌های جبرانی',
        showBackButton: true,
        child: LoadingState.remedial(),
      );
    }

    final report = remedialState.report;
    if (report == null) {
      return Template(
        pageTitle: 'کارنامه و کارت‌های جبرانی',
        showBackButton: true,
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(
                  Icons.receipt_long_outlined,
                  size: 64,
                  color: JahatColors.textSecondary,
                ),
                const SizedBox(height: 16),
                Text(
                  remedialState.errorMessage ??
                      'کارنامه یا گزارش تحلیلی برای این آزمون یافت نشد.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: isDark ? JahatColors.textDark : JahatColors.text,
                    fontSize: 16,
                  ),
                ),
                const SizedBox(height: 16),
                ElevatedButton.icon(
                  onPressed: () {
                    ref
                        .read(remedialProvider.notifier)
                        .loadReportForSubmission(widget.submissionId);
                  },
                  icon: const Icon(Icons.refresh),
                  label: const Text('تلاش مجدد'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Template(
      pageTitle: 'کارنامه و کارت‌های جبرانی',
      showBackButton: true,
      child: Scaffold(
        backgroundColor: isDark
            ? JahatColors.backgroundDark
            : JahatColors.background,
        body: SingleChildScrollView(
          physics: const BouncingScrollPhysics(),
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Scorecard Hero Card
              _buildScorecard(report, isDark),
              const SizedBox(height: 24),

              // AI Diagnosis Section
              _buildAiDiagnosticSection(report, isDark),
              const SizedBox(height: 20),

              // Button to Full AI Remedial Dashboard
              Container(
                width: double.infinity,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [JahatColors.primary, Color(0xFF4B64D9)],
                  ),
                  borderRadius: BorderRadius.circular(JahatColors.radiusMd),
                  boxShadow: [
                    BoxShadow(
                      color: JahatColors.primary.withValues(alpha: 0.3),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: ElevatedButton.icon(
                  onPressed: () =>
                      context.push('/remedial/${widget.submissionId}'),
                  icon: const Icon(
                    Icons.analytics_rounded,
                    color: Colors.white,
                  ),
                  label: const Text(
                    'ورود به داشبورد تحلیلی و جبران نقاط ضعف',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      color: Colors.white,
                      fontWeight: FontWeight.bold,
                      fontSize: 14,
                    ),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.transparent,
                    shadowColor: Colors.transparent,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                ),
              ),
              const SizedBox(height: 24),

              // AI Remedial Recommendations List
              const Text(
                'پیشنهادهای جبرانی هوش مصنوعی',
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 17,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 12),

              for (final action in report.recommendations) ...[
                _buildRemedialActionCard(action, isDark),
                const SizedBox(height: 12),
              ],

              const SizedBox(height: 24),

              // Bottom Return Button
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => context.go('/roadmap'),
                  child: const Text('بازگشت به نقشه راه دوره'),
                ),
              ),
              const SizedBox(height: 40),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildScorecard(ExamDiagnosticReport report, bool isDark) {
    final scorePercent = report.overallScore.round();
    final isPassed = report.overallScore >= 60.0;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(JahatColors.radiusXl),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
        boxShadow: const [
          BoxShadow(
            color: Colors.black12,
            blurRadius: 10,
            offset: Offset(0, 4),
          ),
        ],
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
                    isPassed
                        ? 'قبولی با موفقیت! 🌟'
                        : 'نیاز به مرور و تمرین بیشتر',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: isPassed
                          ? JahatColors.nodeCompleted
                          : JahatColors.destructive,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'آزمون تسلط مبحث معادلات درجه ۲',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13,
                      color: JahatColors.mutedForeground,
                    ),
                  ),
                ],
              ),
              Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: isPassed
                      ? JahatColors.nodeCompleted.withValues(alpha: 0.15)
                      : JahatColors.destructive.withValues(alpha: 0.15),
                ),
                child: Center(
                  child: Text(
                    '$scorePercent٪',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                      color: isPassed
                          ? JahatColors.nodeCompleted
                          : JahatColors.destructive,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _buildStatItem(
                'درصد کل',
                '$scorePercent٪',
                Icons.bar_chart_rounded,
              ),
              _buildStatItem('امتیاز XP', '+180', Icons.bolt_rounded),
              _buildStatItem('الماس پاداش', '+10', Icons.diamond_rounded),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStatItem(String label, String value, IconData icon) {
    return Column(
      children: [
        Icon(icon, color: JahatColors.primary, size: 24),
        const SizedBox(height: 4),
        Text(
          value,
          style: const TextStyle(
            fontFamily: 'IRANYekan',
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
        Text(
          label,
          style: const TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 11,
            color: JahatColors.mutedForeground,
          ),
        ),
      ],
    );
  }

  Widget _buildAiDiagnosticSection(ExamDiagnosticReport report, bool isDark) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: JahatColors.primary.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(JahatColors.radiusLg),
        border: Border.all(color: JahatColors.primary.withValues(alpha: 0.25)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: const [
              Icon(
                Icons.auto_awesome_rounded,
                color: JahatColors.primary,
                size: 20,
              ),
              SizedBox(width: 8),
              Text(
                'تحلیل تشخیصی هوش مصنوعی جهت',
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                  color: JahatColors.primary,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            report.summary.isNotEmpty ? report.summary : 'عملکرد شما در مباحث پایه مثبت بود. جهت تثبیت مفاهیم، مشاهده برش‌های ویدیویی پیشنهاد می‌شود.',
            style: const TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 13.5,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRemedialActionCard(RemedialAction action, bool isDark) {
    IconData icon;
    Color color;

    switch (action.actionType) {
      case RemedialActionType.watchVideoSegment:
        icon = Icons.play_circle_outline_rounded;
        color = JahatColors.primary;
        break;
      case RemedialActionType.solvePracticeQuestions:
        icon = Icons.assignment_outlined;
        color = JahatColors.accent;
        break;
      case RemedialActionType.readBookPage:
        icon = Icons.menu_book_rounded;
        color = Colors.teal;
        break;
      case RemedialActionType.askTutor:
        icon = Icons.support_agent_rounded;
        color = Colors.purple;
        break;
      case RemedialActionType.microLesson:
        icon = Icons.auto_stories_rounded;
        color = Colors.amber.shade700;
        break;
      case RemedialActionType.scheduleSession:
        icon = Icons.calendar_month_rounded;
        color = Colors.indigo;
        break;
      case RemedialActionType.reassessmentQuiz:
        icon = Icons.quiz_rounded;
        color = JahatColors.nodeCompleted;
        break;
    }

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        borderRadius: BorderRadius.circular(JahatColors.radiusLg),
        border: Border.all(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: color, size: 24),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  action.title,
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  action.description,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 12.5,
                    color: isDark
                        ? JahatColors.mutedForegroundDark
                        : JahatColors.mutedForeground,
                  ),
                ),
                const SizedBox(height: 10),
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: OutlinedButton.icon(
                    onPressed: () => _handleActionTap(action),
                    icon: const Icon(Icons.arrow_forward_rounded, size: 16),
                    label: Text(_getActionLabel(action.actionType)),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      textStyle: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _getActionLabel(RemedialActionType type) {
    switch (type) {
      case RemedialActionType.watchVideoSegment:
        return 'مشاهده بخش ویدیو';
      case RemedialActionType.solvePracticeQuestions:
        return 'حل ۵ تمرین هدفمند';
      case RemedialActionType.readBookPage:
        return 'مطالعه جزوه';
      case RemedialActionType.askTutor:
        return 'گفتگو با پشتیبان';
      case RemedialActionType.microLesson:
        return 'مطالعه میکرو-درس';
      case RemedialActionType.scheduleSession:
        return 'تنظیم یادآور مطالعه';
      case RemedialActionType.reassessmentQuiz:
        return 'کوییز ارزیابی مجدد';
    }
  }

  void _handleActionTap(RemedialAction action) {
    switch (action.actionType) {
      case RemedialActionType.watchVideoSegment:
        context.push(
          '/player/${action.lessonId ?? "default"}',
          extra: {
            'startSeconds': action.startSeconds ?? 120,
            'endSeconds': action.endSeconds ?? 360,
          },
        );
        break;
      case RemedialActionType.solvePracticeQuestions:
        context.push('/exam/${action.lessonId ?? "practice"}');
        break;
      case RemedialActionType.askTutor:
        context.push('/chat');
        break;
      case RemedialActionType.readBookPage:
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'صفحه ${action.pdfPageNumber ?? 42} از کتاب آموزشی باز شد.',
            ),
          ),
        );
        break;
      case RemedialActionType.microLesson:
      case RemedialActionType.scheduleSession:
      case RemedialActionType.reassessmentQuiz:
        context.push('/remedial/${widget.submissionId}');
        break;
    }
  }
}
