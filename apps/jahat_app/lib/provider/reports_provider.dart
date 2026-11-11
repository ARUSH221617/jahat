import 'dart:async' show unawaited;

import 'package:jahat/models/report_analytics.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

class ReportsProvider extends Notifier<ReportsState> {
  late ApiService _apiService;

  @override
  ReportsState build() {
    _apiService = ref.watch(apiServiceProvider);
    Future.microtask(() => refreshData());
    return const ReportsState();
  }

  Future<void> changeRange(AnalyticsRange range) async {
    if (state.range == range) {
      return;
    }
    state = state.copyWith(range: range);
    await refreshData();
  }

  Future<void> refreshData() async {
    state = state.copyWith(isLoading: true, clearError: true);

    try {
      final results = await Future.wait([
        _fetchPerformance(),
        _fetchAttendance(),
        _fetchExamTrend(),
      ]);

      state = state.copyWith(
        performanceTrend: results[0] as List<PerformanceTrendPoint>,
        attendanceTrend: results[1] as List<AttendanceTrendPoint>,
        examTrend: results[2] as List<ExamTrendPoint>,
      );
    } catch (e, stack) {
      state = state.copyWith(error: e.toString());
      unawaited(
        AppLogger.reportError(
          '[ReportsProvider] Error fetching report data',
          stack,
        ),
      );
    } finally {
      state = state.copyWith(isLoading: false);
    }
  }

  Future<List<PerformanceTrendPoint>> _fetchPerformance() async {
    try {
      final data = await _apiService.getHistoricalAnalytics(
        metric: 'performance',
        range: state.range.apiValue,
      );
      return data
          .map(
            (json) =>
                PerformanceTrendPoint.fromJson(json as Map<String, dynamic>),
          )
          .toList()
        ..sort((a, b) => a.bucketDate.compareTo(b.bucketDate));
    } catch (e) {
      AppLogger.log.e('Failed to fetch performance trend: $e');
      return [];
    }
  }

  Future<List<AttendanceTrendPoint>> _fetchAttendance() async {
    try {
      final data = await _apiService.getHistoricalAnalytics(
        metric: 'attendance',
        range: state.range.apiValue,
      );
      return data
          .map(
            (json) =>
                AttendanceTrendPoint.fromJson(json as Map<String, dynamic>),
          )
          .toList()
        ..sort((a, b) => a.bucketDate.compareTo(b.bucketDate));
    } catch (e) {
      AppLogger.log.e('Failed to fetch attendance trend: $e');
      return [];
    }
  }

  Future<List<ExamTrendPoint>> _fetchExamTrend() async {
    try {
      final data = await _apiService.getHistoricalAnalytics(
        metric: 'exam_performance',
        range: state.range.apiValue,
      );
      return data
          .map((json) => ExamTrendPoint.fromJson(json as Map<String, dynamic>))
          .toList()
        ..sort((a, b) => a.bucketDate.compareTo(b.bucketDate));
    } catch (e) {
      AppLogger.log.e('Failed to fetch exam trend: $e');
      return [];
    }
  }
}

final reportsProviderNotifier = NotifierProvider<ReportsProvider, ReportsState>(
  ReportsProvider.new,
);

@immutable
class ReportsState {
  final bool isLoading;
  final String? error;
  final AnalyticsRange range;
  final List<PerformanceTrendPoint> performanceTrend;
  final List<AttendanceTrendPoint> attendanceTrend;
  final List<ExamTrendPoint> examTrend;

  const ReportsState({
    this.isLoading = false,
    this.error,
    this.range = AnalyticsRange.monthly,
    this.performanceTrend = const [],
    this.attendanceTrend = const [],
    this.examTrend = const [],
  });

  ReportsState copyWith({
    bool? isLoading,
    String? error,
    bool clearError = false,
    AnalyticsRange? range,
    List<PerformanceTrendPoint>? performanceTrend,
    List<AttendanceTrendPoint>? attendanceTrend,
    List<ExamTrendPoint>? examTrend,
  }) {
    return ReportsState(
      isLoading: isLoading ?? this.isLoading,
      error: clearError ? null : (error ?? this.error),
      range: range ?? this.range,
      performanceTrend: performanceTrend ?? this.performanceTrend,
      attendanceTrend: attendanceTrend ?? this.attendanceTrend,
      examTrend: examTrend ?? this.examTrend,
    );
  }
}
