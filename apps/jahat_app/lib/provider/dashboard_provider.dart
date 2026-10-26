import 'dart:async' show unawaited;

import 'package:jahat/models/notification.dart';
import 'package:jahat/models/user_activity.dart';
import 'package:jahat/models/user_grade.dart';
import 'package:jahat/models/user_progress.dart';
import 'package:jahat/models/user_stats.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

class DashboardProvider extends Notifier<DashboardState> {
  late ApiService _apiService;

  @override
  DashboardState build() {
    _apiService = ref.watch(apiServiceProvider);
    Future.microtask(() => refreshData());
    return const DashboardState();
  }

  Future<void> refreshData() async {
    state = state.copyWith(isLoading: true, isLoadingResume: true, error: null);

    try {
      final token = await AuthService.getToken();
      if (token == null) {
        AppLogger.log.w(
          '[DashboardProvider] No token found during refreshData',
        );
      }

      final results = await Future.wait([
        _fetchStats(),
        _fetchNotifications(),
        _fetchProgress(),
        _fetchGrades(),
        _fetchActivity(),
        _fetchResumeLesson(),
      ]);

      state = state.copyWith(
        stats: results[0] as UserStats?,
        notifications: results[1] as List<Notification>?,
        progress: results[2] as List<UserProgress>?,
        grades: results[3] as List<UserGrade>?,
        activities: results[4] as List<UserActivity>?,
        resumeLesson: results[5] as ResumeLessonModel?,
      );
    } catch (e, stack) {
      state = state.copyWith(error: e.toString());
      unawaited(
        AppLogger.reportError('[DashboardProvider] Error fetching data', stack),
      );
    } finally {
      state = state.copyWith(isLoading: false, isLoadingResume: false);
    }
  }

  Future<UserStats?> _fetchStats() async {
    try {
      final data = await _apiService.getUserStats();
      return UserStats.fromJson(data);
    } catch (e) {
      AppLogger.log.e('Failed to fetch stats: $e');
      return null;
    }
  }

  Future<List<Notification>> _fetchNotifications() async {
    try {
      final data = await _apiService.getNotifications();
      return data
          .whereType<Map<dynamic, dynamic>>()
          .map((json) => Notification.fromJson(Map<String, dynamic>.from(json)))
          .toList();
    } catch (e) {
      AppLogger.log.e('Failed to fetch notifications: $e');
      return [];
    }
  }

  Future<List<UserProgress>> _fetchProgress() async {
    try {
      final data = await _apiService.getUserProgress();
      return data
          .whereType<Map<dynamic, dynamic>>()
          .map((json) => UserProgress.fromJson(Map<String, dynamic>.from(json)))
          .toList();
    } catch (e) {
      AppLogger.log.e('Failed to fetch progress: $e');
      return [];
    }
  }

  Future<List<UserGrade>> _fetchGrades() async {
    try {
      final data = await _apiService.getUserGrades();
      return data
          .whereType<Map<dynamic, dynamic>>()
          .map((json) => UserGrade.fromJson(Map<String, dynamic>.from(json)))
          .toList();
    } catch (e) {
      AppLogger.log.e('Failed to fetch grades: $e');
      return [];
    }
  }

  Future<List<UserActivity>> _fetchActivity() async {
    try {
      final data = await _apiService.getUserActivity();
      return data
          .whereType<Map<dynamic, dynamic>>()
          .map((json) => UserActivity.fromJson(Map<String, dynamic>.from(json)))
          .toList();
    } catch (e) {
      AppLogger.log.e('Failed to fetch activity: $e');
      return [];
    }
  }

  Future<ResumeLessonModel?> _fetchResumeLesson() async {
    try {
      return await _apiService.getResumeLesson();
    } catch (e) {
      AppLogger.log.e('Failed to fetch resume lesson: $e');
      return null;
    }
  }
}

final dashboardProviderNotifier =
    NotifierProvider<DashboardProvider, DashboardState>(DashboardProvider.new);

@immutable
class DashboardState {
  final bool isLoading;
  final bool isLoadingResume;
  final String? error;
  final UserStats? stats;
  final ResumeLessonModel? resumeLesson;
  final List<Notification> notifications;
  final List<UserProgress> progress;
  final List<UserGrade> grades;
  final List<UserActivity> activities;

  const DashboardState({
    this.isLoading = false,
    this.isLoadingResume = false,
    this.error,
    this.stats,
    this.resumeLesson,
    this.notifications = const [],
    this.progress = const [],
    this.grades = const [],
    this.activities = const [],
  });

  DashboardState copyWith({
    bool? isLoading,
    bool? isLoadingResume,
    String? error,
    UserStats? stats,
    ResumeLessonModel? resumeLesson,
    List<Notification>? notifications,
    List<UserProgress>? progress,
    List<UserGrade>? grades,
    List<UserActivity>? activities,
  }) {
    return DashboardState(
      isLoading: isLoading ?? this.isLoading,
      isLoadingResume: isLoadingResume ?? this.isLoadingResume,
      error: error ?? this.error,
      stats: stats ?? this.stats,
      resumeLesson: resumeLesson ?? this.resumeLesson,
      notifications: notifications ?? this.notifications,
      progress: progress ?? this.progress,
      grades: grades ?? this.grades,
      activities: activities ?? this.activities,
    );
  }
}
