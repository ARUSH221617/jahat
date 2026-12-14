import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_typography.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/ai/remedial_model.dart';
import 'package:jahat/provider/remedial_provider.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/remedial/heatmap_bar.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';

/// Phase 4: AI Remedial Dashboard & Intervention Cards Page (§5.6).
/// Fully RTL Persian interface using Design System tokens.
class RemedialDashboardPage extends ConsumerStatefulWidget {
  final String? submissionId;

  const RemedialDashboardPage({super.key, this.submissionId});

  @override
  ConsumerState<RemedialDashboardPage> createState() =>
      _RemedialDashboardPageState();
}

class _RemedialDashboardPageState extends ConsumerState<RemedialDashboardPage> {
  String _selectedFilter = 'all'; // all, microLesson, practice, tutor, schedule

  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      final subId = widget.submissionId;
      if (subId != null && subId.isNotEmpty) {
        ref.read(remedialProvider.notifier).loadReportForSubmission(subId);
      } else {
        ref.read(remedialProvider.notifier).fetchDashboard();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final remedialState = ref.watch(remedialProvider);
    final report = remedialState.report;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    Widget bodyContent;
    if (remedialState.isLoading && report == null) {
      bodyContent = const LoadingState.remedial();
    } else if (report == null) {
      bodyContent = Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(
                Icons.analytics_outlined,
                size: 64,
                color: AppColors.mutedForeground,
              ),
              const SizedBox(height: 16),
              Text(
                remedialState.error ?? 'داده‌های کارنامه هوشمند در دسترس نیست.',
                textAlign: TextAlign.center,
                style: const TextStyle(fontFamily: 'IRANSans', fontSize: 16),
              ),
              const SizedBox(height: 20),
              ElevatedButton.icon(
                onPressed: () {
                  if (widget.submissionId != null &&
                      widget.submissionId!.isNotEmpty) {
                    ref
                        .read(remedialProvider.notifier)
                        .loadReportForSubmission(
                          widget.submissionId!,
                          forceRefresh: true,
                        );
                  } else {
                    ref
                        .read(remedialProvider.notifier)
                        .fetchDashboard(forceRefresh: true);
                  }
                },
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('تلاش مجدد'),
              ),
            ],
          ),
        ),
      );
    } else {
      bodyContent = RefreshIndicator(
        onRefresh: () async {
          if (widget.submissionId != null && widget.submissionId!.isNotEmpty) {
            await ref
                .read(remedialProvider.notifier)
                .loadReportForSubmission(
                  widget.submissionId!,
                  forceRefresh: true,
                );
          } else {
            await ref
                .read(remedialProvider.notifier)
                .fetchDashboard(forceRefresh: true);
          }
        },
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: BouncingScrollPhysics(),
          ),
          padding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.paddingMd,
            vertical: AppDimensions.paddingLg,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 1. Predicted Exam Score & AI Diagnostic Banner
              _buildPredictedScoreCard(report, isDark),
              const SizedBox(height: AppDimensions.spacingLg),

              // 2. Weakness Heatmap & Mastery Matrix
              _buildWeaknessHeatmapSection(report, isDark),
              const SizedBox(height: AppDimensions.spacingXl),

              // 3. Actionable Intervention Cards Header & Filters
              _buildInterventionsHeader(report, isDark),
              const SizedBox(height: AppDimensions.spacingSm),

              // 4. List of Filtered Actionable Cards
              _buildActionCardsList(report, isDark),
              const SizedBox(height: AppDimensions.spacingXl),
            ],
          ),
        ),
      );
    }

    return MoodScope(
      mood: JahatMood.study,
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: Template(
          pageTitle: 'میدان تمرین و رفع اشکال',
          showBackButton: true,
          child: Scaffold(
            backgroundColor: isDark
                ? AppColors.backgroundDark
                : AppColors.background,
            body: Stack(children: [bodyContent, const MascotDock()]),
          ),
        ),
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 1. PREDICTED EXAM SCORE CARD
  // ---------------------------------------------------------------------------
  Widget _buildPredictedScoreCard(ExamDiagnosticReport report, bool isDark) {
    final predicted = report.predictedExamScore ?? 78.0;
    final overall = report.overallScore;
    final diff = (predicted - overall).clamp(-100.0, 100.0);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.paddingLg),
      decoration: BoxDecoration(
        color: isDark ? AppColors.cardDark : AppColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(
          color: isDark ? AppColors.borderDark : AppColors.border,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
                ),
                child: const Icon(
                  Icons.auto_graph_rounded,
                  color: AppColors.primary,
                  size: 24,
                ),
              ),
              const SizedBox(width: AppDimensions.spacingSm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'پیش‌بینی تراز و نمره بعدی',
                      style: AppTypography.titleMedium.copyWith(
                        color: isDark ? AppColors.textDark : AppColors.text,
                      ),
                    ),
                    Text(
                      'تحلیل شده بر اساس عملکرد و نقاط ضعف',
                      style: AppTypography.labelSmall.copyWith(
                        color: isDark
                            ? AppColors.textSecondaryDark
                            : AppColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              // Gauge / Badge
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [AppColors.primary, AppColors.primaryDark],
                  ),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                ),
                child: Text(
                  '${predicted.toStringAsFixed(0)}٪',
                  style: AppTypography.h3.copyWith(color: Colors.white),
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.spacingMd),
          const Divider(height: 1),
          const SizedBox(height: AppDimensions.spacingMd),
          Row(
            children: [
              Icon(
                diff >= 0
                    ? Icons.trending_up_rounded
                    : Icons.trending_down_rounded,
                size: 20,
                color: diff >= 0
                    ? AppColors.masteryMastered
                    : AppColors.masteryCriticalWeakness,
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  diff >= 0
                      ? 'پتانسیل ارتقا: +${diff.toStringAsFixed(0)}٪ با تکمیل ۴ کارت جبرانی'
                      : 'نیاز به تثبیت مفاهیم پیش‌نیاز جهت حفظ تراز',
                  style: AppTypography.bodySmall.copyWith(
                    fontWeight: FontWeight.bold,
                    color: diff >= 0
                        ? AppColors.masteryMastered
                        : AppColors.masteryCriticalWeakness,
                  ),
                ),
              ),
            ],
          ),
          if (report.summary.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              report.summary,
              style: AppTypography.bodySmall.copyWith(
                color: isDark
                    ? AppColors.textSecondaryDark
                    : AppColors.textSecondary,
              ),
            ),
          ],
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 2. WEAKNESS HEATMAP & MASTERY MATRIX
  // ---------------------------------------------------------------------------
  Widget _buildWeaknessHeatmapSection(
    ExamDiagnosticReport report,
    bool isDark,
  ) {
    final heatmapItems = report.heatmapItems;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'نقشه حرارتی نقاط ضعف و تسلط',
              style: AppTypography.h3.copyWith(
                color: isDark ? AppColors.textDark : AppColors.text,
              ),
            ),
            Text(
              '${heatmapItems.length} مبحث',
              style: AppTypography.labelSmall.copyWith(
                color: isDark
                    ? AppColors.textSecondaryDark
                    : AppColors.textSecondary,
              ),
            ),
          ],
        ),
        const SizedBox(height: AppDimensions.spacingSm),

        // Mastery Level Legend
        Wrap(
          spacing: 12,
          runSpacing: 6,
          children: [
            _buildLegendItem('تسلط کامل', AppColors.masteryMastered, isDark),
            _buildLegendItem(
              'نیاز به تمرین',
              AppColors.masteryNeedsPractice,
              isDark,
            ),
            _buildLegendItem(
              'نقطه ضعف بحرانی',
              AppColors.masteryCriticalWeakness,
              isDark,
            ),
          ],
        ),
        const SizedBox(height: AppDimensions.spacingMd),

        // Heatmap List
        Container(
          decoration: BoxDecoration(
            color: isDark ? AppColors.cardDark : AppColors.card,
            borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
            border: Border.all(
              color: isDark ? AppColors.borderDark : AppColors.border,
            ),
          ),
          child: heatmapItems.isEmpty
              ? Padding(
                  padding: const EdgeInsets.all(AppDimensions.paddingLg),
                  child: Center(
                    child: Text(
                      'مبحثی برای نمایش نقشه حرارتی یافت نشد.',
                      style: AppTypography.bodySmall.copyWith(
                        color: isDark
                            ? AppColors.textSecondaryDark
                            : AppColors.textSecondary,
                      ),
                    ),
                  ),
                )
              : ListView.separated(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: heatmapItems.length,
                  separatorBuilder: (context, index) => Divider(
                    height: 1,
                    color: isDark ? AppColors.borderDark : AppColors.border,
                  ),
                  itemBuilder: (context, index) {
                    final item = heatmapItems[index];
                    return _buildHeatmapRow(item, isDark);
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildLegendItem(String label, Color color, bool isDark) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 5),
        Text(
          label,
          style: AppTypography.labelSmall.copyWith(
            color: isDark ? AppColors.textDark : AppColors.text,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }

  Widget _buildHeatmapRow(WeaknessHeatmapItem item, bool isDark) {
    final levelColor = _getMasteryColor(item.masteryLevel);

    return InkWell(
      onTap: () {
        HapticFeedback.selectionClick();
        _showReassessmentQuizSheet(context, item.topicId, item.topicName);
      },
      borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.paddingMd,
          vertical: 12,
        ),
        child: Row(
          children: [
            // Status pill/dot
            Container(
              width: 8,
              height: 36,
              decoration: BoxDecoration(
                color: levelColor,
                borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
              ),
            ),
            const SizedBox(width: 12),

            // Topic name, subject & Heatmap bar
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.topicName,
                    style: AppTypography.bodyMedium.copyWith(
                      fontWeight: FontWeight.bold,
                      color: isDark ? AppColors.textDark : AppColors.text,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      Text(
                        item.subject,
                        style: AppTypography.labelSmall.copyWith(
                          color: isDark
                              ? AppColors.textSecondaryDark
                              : AppColors.textSecondary,
                        ),
                      ),
                      if (item.mistakeCount > 0) ...[
                        const SizedBox(width: 8),
                        Text(
                          '• ${item.mistakeCount} خطا در آزمون',
                          style: AppTypography.labelSmall.copyWith(
                            color: AppColors.masteryCriticalWeakness,
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 6),
                  HeatmapBar(
                    masteryPercent: item.masteryScore / 100.0,
                    level: item.masteryLevel,
                  ),
                ],
              ),
            ),

            // Score and Level Badge
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: levelColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
                    border: Border.all(
                      color: levelColor.withValues(alpha: 0.3),
                    ),
                  ),
                  child: Text(
                    item.masteryLevel.label,
                    style: AppTypography.labelSmall.copyWith(
                      color: levelColor,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '${item.masteryScore.toStringAsFixed(0)}٪ تسلط',
                  style: AppTypography.labelSmall.copyWith(
                    color: isDark
                        ? AppColors.textSecondaryDark
                        : AppColors.textSecondary,
                  ),
                ),
              ],
            ),
            const SizedBox(width: 4),
            Icon(
              Icons.chevron_left_rounded,
              size: 20,
              color: isDark
                  ? AppColors.textSecondaryDark
                  : AppColors.textSecondary,
            ),
          ],
        ),
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 3. INTERVENTIONS HEADER & CATEGORY FILTERS
  // ---------------------------------------------------------------------------
  Widget _buildInterventionsHeader(ExamDiagnosticReport report, bool isDark) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'کارت‌های مداخله و رفع اشکال',
              style: AppTypography.h3.copyWith(
                color: isDark ? AppColors.textDark : AppColors.text,
              ),
            ),
            Text(
              'گام‌به‌گام تا تسلط',
              style: AppTypography.labelSmall.copyWith(
                color: AppColors.primary,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
        const SizedBox(height: AppDimensions.spacingSm),
        // Filter Chips
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          physics: const BouncingScrollPhysics(),
          child: Row(
            children: [
              _buildFilterChip('all', 'همه مداخلات', isDark),
              _buildFilterChip('microLesson', 'میکرو-درس', isDark),
              _buildFilterChip('practice', 'تمرین هدفمند', isDark),
              _buildFilterChip('tutor', 'معلم هوش مصنوعی', isDark),
              _buildFilterChip('schedule', 'برنامه‌ریزی مرور', isDark),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildFilterChip(String key, String label, bool isDark) {
    final isSelected = _selectedFilter == key;
    return Padding(
      padding: const EdgeInsets.only(left: 8),
      child: ChoiceChip(
        label: Text(
          label,
          style: AppTypography.labelSmall.copyWith(
            color: isSelected
                ? Colors.white
                : (isDark ? AppColors.textDark : AppColors.text),
            fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
          ),
        ),
        selected: isSelected,
        selectedColor: AppColors.primary,
        backgroundColor: isDark ? AppColors.cardDark : AppColors.card,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
          side: BorderSide(
            color: isSelected
                ? AppColors.primary
                : (isDark ? AppColors.borderDark : AppColors.border),
          ),
        ),
        onSelected: (selected) {
          if (selected) {
            setState(() {
              _selectedFilter = key;
            });
          }
        },
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 4. ACTIONABLE INTERVENTION CARDS (4 TYPES)
  // ---------------------------------------------------------------------------
  Widget _buildActionCardsList(ExamDiagnosticReport report, bool isDark) {
    final actions = report.recommendations;

    final filteredActions = actions.where((act) {
      if (_selectedFilter == 'all') return true;
      if (_selectedFilter == 'microLesson') {
        return act.actionType == RemedialActionType.microLesson;
      }
      if (_selectedFilter == 'practice') {
        return act.actionType == RemedialActionType.solvePracticeQuestions ||
            act.actionType == RemedialActionType.reassessmentQuiz;
      }
      if (_selectedFilter == 'tutor') {
        return act.actionType == RemedialActionType.askTutor;
      }
      if (_selectedFilter == 'schedule') {
        return act.actionType == RemedialActionType.scheduleSession;
      }
      return true;
    }).toList();

    if (filteredActions.isEmpty) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(AppDimensions.paddingLg),
        decoration: BoxDecoration(
          color: isDark ? AppColors.cardDark : AppColors.card,
          borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        ),
        child: Center(
          child: Text(
            'کارت فعالی در این دسته‌بندی یافت نشد',
            style: AppTypography.bodySmall.copyWith(
              color: isDark
                  ? AppColors.textSecondaryDark
                  : AppColors.textSecondary,
            ),
          ),
        ),
      );
    }

    return ListView.separated(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: filteredActions.length,
      separatorBuilder: (context, index) =>
          const SizedBox(height: AppDimensions.spacingMd),
      itemBuilder: (context, index) {
        final action = filteredActions[index];
        return _buildActionCard(action, isDark);
      },
    );
  }

  Widget _buildActionCard(RemedialAction action, bool isDark) {
    switch (action.actionType) {
      case RemedialActionType.microLesson:
        return _buildMicroLessonCard(action, isDark);
      case RemedialActionType.solvePracticeQuestions:
      case RemedialActionType.reassessmentQuiz:
        return _buildPracticeCard(action, isDark);
      case RemedialActionType.askTutor:
        return _buildAiChatCard(action, isDark);
      case RemedialActionType.scheduleSession:
        return _buildScheduleCard(action, isDark);
      default:
        return _buildDefaultActionCard(action, isDark);
    }
  }

  // Type 1: Micro-lesson Card
  Widget _buildMicroLessonCard(RemedialAction action, bool isDark) {
    final micro = action.microLesson;
    final isDone = action.isCompleted;

    return Container(
      padding: const EdgeInsets.all(AppDimensions.paddingMd),
      decoration: BoxDecoration(
        color: isDark ? AppColors.cardDark : AppColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(
          color: isDone
              ? AppColors.masteryMastered
              : (isDark ? AppColors.borderDark : AppColors.border),
          width: isDone ? 1.5 : 1.0,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.blue.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
                ),
                child: const Icon(
                  Icons.menu_book_rounded,
                  color: Colors.blue,
                  size: 22,
                ),
              ),
              const SizedBox(width: AppDimensions.spacingSm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      action.title,
                      style: AppTypography.titleMedium.copyWith(
                        color: isDark ? AppColors.textDark : AppColors.text,
                      ),
                    ),
                    Text(
                      'میکرو-درس • ${micro?.estimatedReadMinutes ?? 3} دقیقه مطالعه',
                      style: AppTypography.labelSmall.copyWith(
                        color: Colors.blue,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              if (isDone)
                const Icon(
                  Icons.check_circle_rounded,
                  color: AppColors.masteryMastered,
                  size: 24,
                ),
            ],
          ),
          const SizedBox(height: AppDimensions.spacingSm),
          Text(
            action.description,
            style: AppTypography.bodySmall.copyWith(
              color: isDark
                  ? AppColors.textSecondaryDark
                  : AppColors.textSecondary,
            ),
          ),
          if (micro?.keyTakeaway != null && micro!.keyTakeaway.isNotEmpty) ...[
            const SizedBox(height: AppDimensions.spacingSm),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppColors.primary.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.lightbulb_rounded,
                    size: 18,
                    color: AppColors.primary,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'نکته کلیدی: ${micro.keyTakeaway}',
                      style: AppTypography.labelSmall.copyWith(
                        color: isDark ? AppColors.textDark : AppColors.text,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: AppDimensions.spacingMd),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              TextButton.icon(
                onPressed: () {
                  HapticFeedback.lightImpact();
                  ref
                      .read(remedialProvider.notifier)
                      .completeIntervention(action.id);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('میکرو-درس با موفقیت مطالعه شد!'),
                      behavior: SnackBarBehavior.floating,
                    ),
                  );
                },
                icon: Icon(
                  isDone ? Icons.done_all_rounded : Icons.check_circle_outline,
                  size: 18,
                ),
                label: Text(isDone ? 'تکمیل شد' : 'مطالعه و ثبت یادگیری'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  // Type 2: Targeted Practice Card
  Widget _buildPracticeCard(RemedialAction action, bool isDark) {
    final isDone = action.isCompleted;

    return Container(
      padding: const EdgeInsets.all(AppDimensions.paddingMd),
      decoration: BoxDecoration(
        color: isDark ? AppColors.cardDark : AppColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(
          color: isDone
              ? AppColors.masteryMastered
              : (isDark ? AppColors.borderDark : AppColors.border),
          width: isDone ? 1.5 : 1.0,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.orange.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
                ),
                child: const Icon(
                  Icons.quiz_rounded,
                  color: Colors.orange,
                  size: 22,
                ),
              ),
              const SizedBox(width: AppDimensions.spacingSm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      action.title,
                      style: AppTypography.titleMedium.copyWith(
                        color: isDark ? AppColors.textDark : AppColors.text,
                      ),
                    ),
                    Text(
                      'تمرین هدفمند • ${action.practiceQuestionCount ?? 5} تست تخصصی',
                      style: AppTypography.labelSmall.copyWith(
                        color: Colors.orange,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              if (isDone)
                const Icon(
                  Icons.check_circle_rounded,
                  color: AppColors.masteryMastered,
                  size: 24,
                ),
            ],
          ),
          const SizedBox(height: AppDimensions.spacingSm),
          Text(
            action.description,
            style: AppTypography.bodySmall.copyWith(
              color: isDark
                  ? AppColors.textSecondaryDark
                  : AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: AppDimensions.spacingMd),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              ElevatedButton.icon(
                onPressed: () {
                  HapticFeedback.selectionClick();
                  _showReassessmentQuizSheet(
                    context,
                    action.topicId ?? 'general',
                    action.title,
                  );
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.orange,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  ),
                ),
                icon: const Icon(Icons.play_arrow_rounded, size: 18),
                label: const Text('شروع تمرین هوشمند'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  // Type 3: AI Chat Card
  Widget _buildAiChatCard(RemedialAction action, bool isDark) {
    return Container(
      padding: const EdgeInsets.all(AppDimensions.paddingMd),
      decoration: BoxDecoration(
        color: isDark ? AppColors.cardDark : AppColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(
          color: isDark ? AppColors.borderDark : AppColors.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
                ),
                child: const Icon(
                  Icons.smart_toy_rounded,
                  color: AppColors.primary,
                  size: 22,
                ),
              ),
              const SizedBox(width: AppDimensions.spacingSm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      action.title,
                      style: AppTypography.titleMedium.copyWith(
                        color: isDark ? AppColors.textDark : AppColors.text,
                      ),
                    ),
                    Text(
                      'معلم هوش مصنوعی • رفع ابهام فوری',
                      style: AppTypography.labelSmall.copyWith(
                        color: AppColors.primary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.spacingSm),
          Text(
            action.description,
            style: AppTypography.bodySmall.copyWith(
              color: isDark
                  ? AppColors.textSecondaryDark
                  : AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: AppDimensions.spacingMd),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              OutlinedButton.icon(
                onPressed: () {
                  HapticFeedback.lightImpact();
                  context.push('/chat');
                },
                icon: const Icon(Icons.chat_bubble_outline_rounded, size: 18),
                label: const Text('گفتگو با معلم هوش مصنوعی'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  // Type 4: Calendar Scheduling Card
  Widget _buildScheduleCard(RemedialAction action, bool isDark) {
    final scheduled = action.scheduledAt;

    return Container(
      padding: const EdgeInsets.all(AppDimensions.paddingMd),
      decoration: BoxDecoration(
        color: isDark ? AppColors.cardDark : AppColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(
          color: scheduled != null
              ? AppColors.primary
              : (isDark ? AppColors.borderDark : AppColors.border),
          width: scheduled != null ? 1.5 : 1.0,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.teal.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
                ),
                child: const Icon(
                  Icons.calendar_month_rounded,
                  color: Colors.teal,
                  size: 22,
                ),
              ),
              const SizedBox(width: AppDimensions.spacingSm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      action.title,
                      style: AppTypography.titleMedium.copyWith(
                        color: isDark ? AppColors.textDark : AppColors.text,
                      ),
                    ),
                    Text(
                      'برنامه‌ریزی مرور در تقویم',
                      style: AppTypography.labelSmall.copyWith(
                        color: Colors.teal,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.spacingSm),
          Text(
            action.description,
            style: AppTypography.bodySmall.copyWith(
              color: isDark
                  ? AppColors.textSecondaryDark
                  : AppColors.textSecondary,
            ),
          ),
          if (scheduled != null) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: Colors.teal.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.alarm_on_rounded,
                    size: 16,
                    color: Colors.teal,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    'زمان‌بندی: ${scheduled.hour.toString().padLeft(2, '0')}:${scheduled.minute.toString().padLeft(2, '0')}',
                    style: AppTypography.labelSmall.copyWith(
                      color: Colors.teal,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: AppDimensions.spacingMd),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              ElevatedButton.icon(
                onPressed: () => _pickScheduleTime(action.id),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.teal,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  ),
                ),
                icon: const Icon(Icons.edit_calendar_rounded, size: 18),
                label: Text(
                  scheduled == null ? 'تنظیم زمان مطالعه' : 'تغییر زمان‌بندی',
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  // Fallback Action Card
  Widget _buildDefaultActionCard(RemedialAction action, bool isDark) {
    return Container(
      padding: const EdgeInsets.all(AppDimensions.paddingMd),
      decoration: BoxDecoration(
        color: isDark ? AppColors.cardDark : AppColors.card,
        borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
        border: Border.all(
          color: isDark ? AppColors.borderDark : AppColors.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            action.title,
            style: AppTypography.titleMedium.copyWith(
              color: isDark ? AppColors.textDark : AppColors.text,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            action.description,
            style: AppTypography.bodySmall.copyWith(
              color: isDark
                  ? AppColors.textSecondaryDark
                  : AppColors.textSecondary,
            ),
          ),
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 5. SCHEDULE PICKER
  // ---------------------------------------------------------------------------
  Future<void> _pickScheduleTime(String actionId) async {
    final pickedDate = await showDatePicker(
      context: context,
      initialDate: DateTime.now().add(const Duration(days: 1)),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 30)),
    );
    if (pickedDate == null || !mounted) return;

    final pickedTime = await showTimePicker(
      context: context,
      initialTime: const TimeOfDay(hour: 16, minute: 0),
    );
    if (pickedTime == null || !mounted) return;

    final scheduleDateTime = DateTime(
      pickedDate.year,
      pickedDate.month,
      pickedDate.day,
      pickedTime.hour,
      pickedTime.minute,
    );

    await ref
        .read(remedialProvider.notifier)
        .scheduleStudySession(actionId, scheduleDateTime);

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('جلسه مرور با موفقیت در تقویم زمان‌بندی شد'),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 6. RE-ASSESSMENT QUIZ MODAL / BOTTOM SHEET
  // ---------------------------------------------------------------------------
  void _showReassessmentQuizSheet(
    BuildContext context,
    String topicId,
    String topicName,
  ) {
    final report = ref.read(remedialProvider).report;
    final List<ReassessmentQuizQuestion> questions =
        report?.reassessmentQuestions
            .where((q) => q.topicId == topicId)
            .toList() ??
        [];

    if (questions.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('سؤالی برای سنجش مجدد مبحث "$topicName" یافت نشد.'),
        ),
      );
      return;
    }

    final Map<String, int> selectedAnswers = {};

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (modalContext) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            final isDark = Theme.of(context).brightness == Brightness.dark;

            return Directionality(
              textDirection: TextDirection.rtl,
              child: Container(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.of(context).size.height * 0.85,
                ),
                decoration: BoxDecoration(
                  color: isDark ? AppColors.surfaceDark : AppColors.surface,
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(AppDimensions.radiusXl),
                  ),
                ),
                padding: const EdgeInsets.all(AppDimensions.paddingLg),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Handle & Title
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        decoration: BoxDecoration(
                          color: Colors.grey.withValues(alpha: 0.4),
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ),
                    const SizedBox(height: AppDimensions.spacingMd),
                    Row(
                      children: [
                        const Icon(
                          Icons.verified_rounded,
                          color: AppColors.primary,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'ارزیابی مجدد تسلط: $topicName',
                            style: AppTypography.titleLarge.copyWith(
                              color: isDark
                                  ? AppColors.textDark
                                  : AppColors.text,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'با کسب حداقل ۷۰٪ امتیاز، سطح تسلط شما ارتقا می‌یابد',
                      style: AppTypography.labelSmall.copyWith(
                        color: isDark
                            ? AppColors.textSecondaryDark
                            : AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: AppDimensions.spacingMd),
                    const Divider(height: 1),

                    // Questions List
                    Expanded(
                      child: ListView.separated(
                        physics: const BouncingScrollPhysics(),
                        itemCount: questions.length,
                        separatorBuilder: (context, index) =>
                            const SizedBox(height: 16),
                        itemBuilder: (context, qIdx) {
                          final q = questions[qIdx];
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${qIdx + 1}. ${q.questionText}',
                                style: AppTypography.bodyMedium.copyWith(
                                  fontWeight: FontWeight.bold,
                                  color: isDark
                                      ? AppColors.textDark
                                      : AppColors.text,
                                ),
                              ),
                              const SizedBox(height: 8),
                              for (
                                int optIdx = 0;
                                optIdx < q.options.length;
                                optIdx++
                              ) ...[
                                InkWell(
                                  onTap: () {
                                    setModalState(() {
                                      selectedAnswers[q.id] = optIdx;
                                    });
                                  },
                                  borderRadius: BorderRadius.circular(
                                    AppDimensions.radiusSm,
                                  ),
                                  child: Container(
                                    margin: const EdgeInsets.only(bottom: 6),
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 12,
                                      vertical: 8,
                                    ),
                                    decoration: BoxDecoration(
                                      color: selectedAnswers[q.id] == optIdx
                                          ? AppColors.primary.withValues(
                                              alpha: 0.12,
                                            )
                                          : (isDark
                                                ? AppColors.cardDark
                                                : AppColors.card),
                                      borderRadius: BorderRadius.circular(
                                        AppDimensions.radiusSm,
                                      ),
                                      border: Border.all(
                                        color: selectedAnswers[q.id] == optIdx
                                            ? AppColors.primary
                                            : (isDark
                                                  ? AppColors.borderDark
                                                  : AppColors.border),
                                      ),
                                    ),
                                    child: Row(
                                      children: [
                                        Icon(
                                          selectedAnswers[q.id] == optIdx
                                              ? Icons.radio_button_checked
                                              : Icons.radio_button_unchecked,
                                          size: 18,
                                          color: selectedAnswers[q.id] == optIdx
                                              ? AppColors.primary
                                              : Colors.grey,
                                        ),
                                        const SizedBox(width: 8),
                                        Expanded(
                                          child: Text(
                                            q.options[optIdx],
                                            style: AppTypography.bodySmall
                                                .copyWith(
                                                  color: isDark
                                                      ? AppColors.textDark
                                                      : AppColors.text,
                                                ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          );
                        },
                      ),
                    ),

                    const SizedBox(height: AppDimensions.spacingMd),
                    // Submit Button
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: selectedAnswers.length < questions.length
                            ? null
                            : () async {
                                Navigator.pop(modalContext);
                                final result = await ref
                                    .read(remedialProvider.notifier)
                                    .submitReassessmentQuiz(
                                      topicId,
                                      selectedAnswers,
                                    );
                                _showQuizResultDialog(result, topicName);
                              },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(
                              AppDimensions.radiusMd,
                            ),
                          ),
                        ),
                        child: Text(
                          'ثبت پاسخ‌ها و سنجش تسلط (${selectedAnswers.length}/${questions.length})',
                          style: AppTypography.titleMedium.copyWith(
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  // Quiz Result Feedback Dialog
  void _showQuizResultDialog(ReassessmentQuizResult result, String topicName) {
    final passed = result.passed;
    final score = result.scorePercent.toStringAsFixed(0);

    showDialog(
      context: context,
      builder: (dialogContext) {
        final isDark = Theme.of(dialogContext).brightness == Brightness.dark;

        return Directionality(
          textDirection: TextDirection.rtl,
          child: AlertDialog(
            backgroundColor: isDark ? AppColors.surfaceDark : AppColors.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
            ),
            title: Row(
              children: [
                Icon(
                  passed
                      ? Icons.emoji_events_rounded
                      : Icons.info_outline_rounded,
                  color: passed
                      ? AppColors.masteryMastered
                      : AppColors.masteryNeedsPractice,
                  size: 28,
                ),
                const SizedBox(width: 8),
                Text(
                  passed ? 'تبریک! تسلط ارتقا یافت' : 'نتیجه ارزیابی تسلط',
                  style: AppTypography.titleLarge.copyWith(
                    color: isDark ? AppColors.textDark : AppColors.text,
                  ),
                ),
              ],
            ),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'مبحث: $topicName',
                  style: AppTypography.bodyMedium.copyWith(
                    fontWeight: FontWeight.bold,
                    color: isDark ? AppColors.textDark : AppColors.text,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'نمره کسب شده: $score٪ (${result.correctAnswers} از ${result.totalQuestions} صحیح)',
                  style: AppTypography.bodySmall.copyWith(
                    color: isDark
                        ? AppColors.textSecondaryDark
                        : AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color:
                        (passed
                                ? AppColors.masteryMastered
                                : AppColors.masteryNeedsPractice)
                            .withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        passed ? Icons.check_circle : Icons.refresh,
                        color: passed
                            ? AppColors.masteryMastered
                            : AppColors.masteryNeedsPractice,
                        size: 20,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          passed
                              ? 'سطح تسلط به "${result.newMasteryLevel.label}" ارتقا پیدا کرد. +${result.xpAwarded} XP دریافت شد!'
                              : 'برای تغییر سطح تسلط به حداقل ۷۰٪ نیاز دارید. کارت‌های میکرو-درس را مرور کنید.',
                          style: AppTypography.labelSmall.copyWith(
                            fontWeight: FontWeight.bold,
                            color: passed
                                ? AppColors.masteryMastered
                                : AppColors.masteryNeedsPractice,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext),
                child: const Text('متوجه شدم'),
              ),
            ],
          ),
        );
      },
    );
  }

  // ---------------------------------------------------------------------------
  // HELPERS
  // ---------------------------------------------------------------------------
  Color _getMasteryColor(MasteryLevel level) {
    switch (level) {
      case MasteryLevel.mastered:
        return AppColors.masteryMastered;
      case MasteryLevel.needsPractice:
        return AppColors.masteryNeedsPractice;
      case MasteryLevel.criticalWeakness:
        return AppColors.masteryCriticalWeakness;
    }
  }
}
