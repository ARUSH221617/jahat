import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/ai/remedial_model.dart';
import 'package:jahat/services/api.dart';

@immutable
class RemedialState {
  final ExamDiagnosticReport? report;
  final bool isLoading;
  final String? error;

  const RemedialState({
    this.report,
    this.isLoading = false,
    this.error,
  });

  RemedialState copyWith({
    ExamDiagnosticReport? report,
    bool? isLoading,
    String? error,
  }) {
    return RemedialState(
      report: report ?? this.report,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
    );
  }
}

class RemedialNotifier extends StateNotifier<RemedialState> {
  final ApiService _apiService;

  RemedialNotifier(this._apiService) : super(const RemedialState());

  /// Loads AI remedial report for an existing exam submission.
  Future<void> loadReportForSubmission(String submissionId) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final report = await _apiService.aiApi.analyzeExam(
        submissionId: submissionId,
        questionsAndAnswers: [],
      );
      state = state.copyWith(report: report, isLoading: false);
    } catch (_) {
      state = state.copyWith(isLoading: false);
    }
  }

  /// Analyzes an exam submission to generate personalized AI remedial cards.
  Future<void> analyzeSubmission({
    required String submissionId,
    required List<Map<String, dynamic>> questionsAndAnswers,
  }) async {
    state = state.copyWith(isLoading: true, error: null);

    try {
      final report = await _apiService.aiApi.analyzeExam(
        submissionId: submissionId,
        questionsAndAnswers: questionsAndAnswers,
      );
      state = state.copyWith(report: report, isLoading: false);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: 'خطا در تحلیل هوشمند آزمون و دریافت کارت‌های رفع اشکال',
      );
    }
  }

  void clear() {
    state = const RemedialState();
  }
}

final remedialProvider =
    StateNotifierProvider<RemedialNotifier, RemedialState>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  return RemedialNotifier(apiService);
});
