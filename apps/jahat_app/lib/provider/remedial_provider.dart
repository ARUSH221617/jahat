import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/ai/remedial_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';

@immutable
class RemedialState {
  final ExamDiagnosticReport? report;
  final bool isLoading;
  final String? error;
  final bool isSyncing;
  final ReassessmentQuizResult? lastQuizResult;

  const RemedialState({
    this.report,
    this.isLoading = false,
    this.error,
    this.isSyncing = false,
    this.lastQuizResult,
  });

  RemedialState copyWith({
    ExamDiagnosticReport? report,
    bool? isLoading,
    String? error,
    bool? isSyncing,
    ReassessmentQuizResult? lastQuizResult,
  }) {
    return RemedialState(
      report: report ?? this.report,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
      isSyncing: isSyncing ?? this.isSyncing,
      lastQuizResult: lastQuizResult ?? this.lastQuizResult,
    );
  }

  String? get errorMessage => error;
  List<TopicMastery> get topicMasteries => report?.topics ?? const [];
  List<WeaknessHeatmapItem> get heatmapItems =>
      report?.heatmapItems ?? const [];
  List<RemedialAction> get actions => report?.actions ?? const [];
  double get predictedScore => report?.predictedScore ?? 0.0;
}

class RemedialNotifier extends StateNotifier<RemedialState> {
  final ApiService? _apiService;
  final RemedialApi? _remedialApi;
  final DatabaseService? _dbService;

  RemedialNotifier({
    ApiService? apiService,
    RemedialApi? remedialApi,
    this._dbService,
  }) : _apiService = apiService,
       _remedialApi = remedialApi ?? apiService?.remedial,
       super(const RemedialState());

  /// Sets the report directly (useful for testing or initial routing).
  void setReport(ExamDiagnosticReport report) {
    state = state.copyWith(report: report, isLoading: false, error: null);
  }

  /// Fetches global AI remedial dashboard data.
  /// Follows offline-first architecture:
  /// 1. Tries remedialApi.getDashboard()
  /// 2. On success: caches report into remedialDao and updates state.
  /// 3. On failure/offline: falls back to remedialDao.getCachedDashboard().
  Future<void> fetchDashboard({bool forceRefresh = false}) async {
    state = state.copyWith(isLoading: true, error: null);

    // 1. Try real API via RemedialApi
    if (_remedialApi != null) {
      try {
        final dashboardData = await _remedialApi.getDashboard();
        final report = ExamDiagnosticReport.fromJson(dashboardData);
        state = state.copyWith(report: report, isLoading: false);
        try {
          await _dbService?.remedialDao.cacheDashboard(report);
        } catch (_) {}
        return;
      } catch (e) {
        debugPrint(
          '[RemedialNotifier] getDashboard API error: $e, falling back to local DAO',
        );
      }
    }

    // 2. Fall back to local SQLite DAO cache
    try {
      final cached = await _dbService?.remedialDao.getCachedDashboard();
      if (cached != null) {
        state = state.copyWith(report: cached, isLoading: false);
        return;
      }
    } catch (_) {}

    // 3. No cache available
    state = state.copyWith(
      isLoading: false,
      error: 'داده‌های کارنامه هوشمند در دسترس نیست.',
    );
  }

  /// Requests a reassessment session from AI Remedial backend and updates state.
  Future<Map<String, dynamic>?> requestReassessment({
    required String topicId,
    String? submissionId,
  }) async {
    final subId =
        submissionId ?? state.report?.submissionId ?? 'dashboard_default';
    state = state.copyWith(isLoading: true, error: null);

    try {
      Map<String, dynamic>? result;
      if (_remedialApi != null) {
        result = await _remedialApi.requestReassessment(
          conceptId: topicId,
          targetConcept: subId,
        );
      }
      state = state.copyWith(isLoading: false);
      return result;
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: 'خطا در درخواست سنجش مجدد: $e',
      );
      return null;
    }
  }

  /// Returns quiz questions for a topic.
  List<ReassessmentQuizQuestion> getQuizForTopic(String topicId) {
    final questions = state.report?.reassessmentQuestions
        .where((q) => q.topicId == topicId)
        .toList();
    if (questions != null && questions.isNotEmpty) {
      return questions;
    }
    return const [];
  }

  /// Loads AI remedial report for an existing exam submission.
  /// Checks local SQLite cache first for instant offline access.
  Future<void> loadReportForSubmission(
    String submissionId, {
    bool forceRefresh = false,
  }) async {
    state = state.copyWith(isLoading: true, error: null);

    // 1. Try local SQLite cache
    if (!forceRefresh && _dbService != null) {
      try {
        final cached = await _dbService.remedialDao.getPlan(submissionId);
        if (cached != null) {
          state = state.copyWith(report: cached, isLoading: false);
          return;
        }
      } catch (_) {}
    }

    // 2. Fetch fresh report from AI backend
    try {
      ExamDiagnosticReport? report;
      if (_apiService != null) {
        report = await _apiService.aiApi.analyzeExam(
          submissionId: submissionId,
          questionsAndAnswers: [],
        );
      }

      if (report == null) {
        state = state.copyWith(
          isLoading: false,
          error: 'گزارش تحلیلی برای این آزمون یافت نشد.',
        );
        return;
      }

      // Merge with any offline completed interventions or saved topic masteries
      final offlineCompletions =
          await _dbService?.remedialDao.getOfflineCompletedInterventions() ??
          <String>{};
      final savedMasteries =
          await _dbService?.remedialDao.getTopicMasteries() ?? <TopicMastery>[];

      final updatedActions = report.actions.map((act) {
        if (offlineCompletions.contains(act.id)) {
          return act.copyWith(isCompleted: true);
        }
        return act;
      }).toList();

      final updatedMasteries = List<TopicMastery>.from(report.topicMasteries);
      for (final saved in savedMasteries) {
        final idx = updatedMasteries.indexWhere(
          (m) => m.topicId == saved.topicId,
        );
        if (idx >= 0) {
          updatedMasteries[idx] = saved;
        } else {
          updatedMasteries.add(saved);
        }
      }

      final mergedReport = report.copyWith(
        actions: updatedActions,
        topicMasteries: updatedMasteries,
      );

      state = state.copyWith(report: mergedReport, isLoading: false);

      // Persist to local database
      await _dbService?.remedialDao.savePlan(mergedReport);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: 'خطا در بارگذاری گزارش آزمون: $e',
      );
    }
  }

  /// Analyzes an exam submission to generate personalized AI remedial cards.
  Future<void> analyzeSubmission({
    required String submissionId,
    required List<Map<String, dynamic>> questionsAndAnswers,
  }) async {
    state = state.copyWith(isLoading: true, error: null);

    try {
      ExamDiagnosticReport? report;
      if (_apiService != null) {
        report = await _apiService.aiApi.analyzeExam(
          submissionId: submissionId,
          questionsAndAnswers: questionsAndAnswers,
        );
      }
      if (report != null) {
        state = state.copyWith(report: report, isLoading: false);
        await _dbService?.remedialDao.savePlan(report);
      } else {
        state = state.copyWith(
          isLoading: false,
          error: 'پاسخی از هوش مصنوعی دریافت نشد.',
        );
      }
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: 'خطا در تحلیل هوشمند آزمون و دریافت کارت‌های رفع اشکال',
      );
    }
  }

  /// Marks an intervention card as completed, both in local state and offline SQLite.
  Future<void> completeIntervention(String actionId) async {
    final currentReport = state.report;
    if (currentReport == null) return;

    final updatedActions = currentReport.actions.map((action) {
      if (action.id == actionId) {
        return action.copyWith(isCompleted: true);
      }
      return action;
    }).toList();

    // Also update any microLessons with matching actionId or topicId
    final updatedMicroLessons = currentReport.microLessons.map((lesson) {
      if (lesson.id == actionId) {
        return lesson.copyWith(isCompleted: true);
      }
      return lesson;
    }).toList();

    final updatedReport = currentReport.copyWith(
      actions: updatedActions,
      microLessons: updatedMicroLessons,
    );

    state = state.copyWith(report: updatedReport);

    // Save offline completion tracking
    try {
      await _dbService?.remedialDao.markInterventionCompleted(actionId);
      await _dbService?.remedialDao.savePlan(updatedReport);
    } catch (_) {}
  }

  /// Schedules a study session intervention for a specific future time.
  Future<void> scheduleStudySession(String actionId, DateTime time) async {
    final currentReport = state.report;
    if (currentReport == null) return;

    final updatedActions = currentReport.actions.map((action) {
      if (action.id == actionId) {
        return action.copyWith(scheduledAt: time);
      }
      return action;
    }).toList();

    final updatedReport = currentReport.copyWith(actions: updatedActions);
    state = state.copyWith(report: updatedReport);

    try {
      await _dbService?.remedialDao.scheduleIntervention(actionId, time);
      await _dbService?.remedialDao.savePlan(updatedReport);
    } catch (_) {}
  }

  /// Submits answers to a reassessment quiz for a topic.
  /// Evaluates correctness, awards XP, and updates topic mastery in real time.
  Future<ReassessmentQuizResult> submitReassessmentQuiz(
    String topicId,
    Map<String, dynamic> answers,
  ) async {
    final currentReport = state.report;
    final allQuestions = currentReport?.reassessmentQuestions ?? [];

    // Filter questions matching this topic, or all if none specifically match
    List<ReassessmentQuizQuestion> targetQuestions = allQuestions
        .where((q) => q.topicId == topicId)
        .toList();
    if (targetQuestions.isEmpty) {
      targetQuestions = getQuizForTopic(topicId);
    }

    int correctCount = 0;
    for (final q in targetQuestions) {
      final ans = answers[q.id];
      final chosenIdx = ans is int ? ans : int.tryParse(ans?.toString() ?? '');
      if (chosenIdx != null && chosenIdx == q.correctOptionIndex) {
        correctCount++;
      }
    }

    final totalCount = targetQuestions.isNotEmpty
        ? targetQuestions.length
        : answers.length;
    final scorePercent = totalCount > 0
        ? (correctCount / totalCount) * 100.0
        : 0.0;
    final isPassed = scorePercent >= 70.0;

    // Determine current/old mastery level
    MasteryLevel oldMastery = MasteryLevel.criticalWeakness;
    final existingMastery = currentReport?.topicMasteries
        .where((m) => m.topicId == topicId)
        .firstOrNull;
    if (existingMastery != null) {
      oldMastery = existingMastery.masteryLevel;
    } else {
      final heatmap = currentReport?.heatmapItems
          .where((h) => h.topicId == topicId)
          .firstOrNull;
      if (heatmap != null) {
        oldMastery = heatmap.masteryLevel;
      }
    }

    // Determine new mastery level
    final MasteryLevel newMastery;
    final double newMasteryScore;
    if (scorePercent >= 85.0) {
      newMastery = MasteryLevel.mastered;
      newMasteryScore = 90.0;
    } else if (scorePercent >= 70.0) {
      newMastery = MasteryLevel.needsPractice;
      newMasteryScore = 75.0;
    } else {
      newMastery = oldMastery;
      newMasteryScore = scorePercent;
    }

    final quizResult = ReassessmentQuizResult(
      topicId: topicId,
      totalQuestions: totalCount,
      correctAnswers: correctCount,
      scorePercent: scorePercent,
      passed: isPassed,
      xpAwarded: isPassed ? 50 : 10,
      submittedAt: DateTime.now(),
      oldMasteryLevel: oldMastery,
      newMasteryLevel: newMastery,
      newMasteryScore: newMasteryScore,
    );

    // Update state & mastery in real time
    if (currentReport != null) {
      final updatedMasteries = List<TopicMastery>.from(
        currentReport.topicMasteries,
      );
      final idx = updatedMasteries.indexWhere((m) => m.topicId == topicId);
      final updatedMastery = (idx >= 0)
          ? updatedMasteries[idx].copyWith(
              masteryLevel: newMastery,
              masteryScore: newMasteryScore,
              isPassedReassessment: isPassed,
              reassessmentScore: scorePercent,
            )
          : TopicMastery(
              topicId: topicId,
              topicName: topicId,
              masteryLevel: newMastery,
              masteryScore: newMasteryScore,
              lastUpdated: DateTime.now(),
              isPassedReassessment: isPassed,
              reassessmentScore: scorePercent,
            );

      if (idx >= 0) {
        updatedMasteries[idx] = updatedMastery;
      } else {
        updatedMasteries.add(updatedMastery);
      }

      // Real-time Weakness Heatmap update
      final updatedHeatmaps = List<WeaknessHeatmapItem>.from(
        currentReport.heatmapItems,
      );
      final heatIdx = updatedHeatmaps.indexWhere((h) => h.topicId == topicId);
      if (heatIdx >= 0) {
        updatedHeatmaps[heatIdx] = updatedHeatmaps[heatIdx].copyWith(
          masteryLevel: newMastery,
          scorePercentage: newMasteryScore,
        );
      }

      // Mark quiz actions for this topic completed if passed
      final updatedActions = currentReport.actions.map((act) {
        if (act.topicId == topicId &&
            (act.type == RemedialActionType.quiz ||
                act.type == RemedialActionType.practice)) {
          if (isPassed) {
            return act.copyWith(isCompleted: true);
          }
        }
        return act;
      }).toList();

      // Recalculate predicted score on passing
      double? updatedPredicted = currentReport.predictedScore;
      if (isPassed && updatedPredicted != null) {
        updatedPredicted = (updatedPredicted + 6.5).clamp(0.0, 100.0);
      }

      final updatedReport = currentReport.copyWith(
        topicMasteries: updatedMasteries,
        heatmapItems: updatedHeatmaps,
        actions: updatedActions,
        predictedScore: updatedPredicted,
      );

      state = state.copyWith(report: updatedReport, lastQuizResult: quizResult);

      // Persist mastery & plan locally
      try {
        await _dbService?.remedialDao.saveTopicMastery(updatedMastery);
        await _dbService?.remedialDao.savePlan(updatedReport);
      } catch (_) {}
    } else {
      state = state.copyWith(lastQuizResult: quizResult);
    }

    return quizResult;
  }

  void clear() {
    state = const RemedialState();
  }
}

final remedialProvider = StateNotifierProvider<RemedialNotifier, RemedialState>(
  (ref) {
    final apiService = ref.watch(apiServiceProvider);
    final remedialApi = ref.watch(remedialApiProvider);
    final dbService = DatabaseService();
    return RemedialNotifier(
      apiService: apiService,
      remedialApi: remedialApi,
      dbService: dbService,
    );
  },
);
