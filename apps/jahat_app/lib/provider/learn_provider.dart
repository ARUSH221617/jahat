import 'dart:async' show unawaited;
import 'dart:convert';

import 'package:jahat/models/exam_api_model.dart';
import 'package:jahat/models/learning_course_progress.dart';
import 'package:jahat/models/learning_overview.dart';
import 'package:jahat/models/order.dart';
import 'package:jahat/models/quiz_api_model.dart';
import 'package:jahat/models/quiz_attempt.dart';
import 'package:jahat/models/section.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/legacy.dart';

enum LessonProgressStatus { notStarted, inProgress, completed }

enum EnrollFlowState { idle, creatingOrder, paying, success, failure }

class EnrollFailureContext {
  final String message;
  final String? orderId;
  final String? paymentUrl;

  const EnrollFailureContext({
    required this.message,
    this.orderId,
    this.paymentUrl,
  });
}

class LearnProvider extends ChangeNotifier {
  final ApiService _apiService;
  final DatabaseService _databaseService;

  bool _isLoading = false;
  bool _isRefreshing = false;
  bool _isOverviewLoading = false;
  bool _refreshInFlight = false;
  String? _error;
  String? _overviewError;

  List<ExamApiModel> _exams = [];
  List<QuizApiModel> _quizzes = [];
  LearningOverview? _overview;
  final Map<int, LearningCourseProgress> _courseProgressById = {};
  final Set<int> _loadingCourseProgress = {};
  final Map<int, LessonProgressStatus> _lessonStatusById = {};
  final Map<String, QuizAttempt> _latestQuizAttemptById = {};
  final Map<String, String> _activeQuizAttemptTokens = {};
  final Map<int, EnrollFlowState> _enrollFlowByCourseId = {};
  final Map<int, EnrollFailureContext> _enrollFailureByCourseId = {};
  final Map<int, String> _idempotencyKeyByCourseId = {};
  final Map<int, String> _orderIdByCourseId = {};

  bool get isLoading => _isLoading;
  bool get isRefreshing => _isRefreshing;
  bool get isOverviewLoading => _isOverviewLoading;
  String? get error => _error;
  String? get overviewError => _overviewError;
  List<ExamApiModel> get exams => _exams;
  List<QuizApiModel> get quizzes => _quizzes;
  LearningOverview? get overview => _overview;

  LearnProvider(this._apiService, {DatabaseService? databaseService})
    : _databaseService = databaseService ?? DatabaseService() {
    refreshData();
  }

  Future<void> refreshData() async {
    if (_refreshInFlight) {
      return;
    }
    _refreshInFlight = true;
    _error = null;

    final hasCache = await _loadCachedLists();
    _isLoading = !hasCache;
    _isRefreshing = hasCache;
    notifyListeners();

    try {
      final payload = await _apiService.refreshExamsAndQuizzes();
      final rawExams = payload['exams'] ?? const <dynamic>[];
      final rawQuizzes = payload['quizzes'] ?? const <dynamic>[];
      _exams = rawExams
          .whereType<Map<dynamic, dynamic>>()
          .map((json) => ExamApiModel.fromJson(Map<String, dynamic>.from(json)))
          .toList();
      _quizzes = rawQuizzes
          .whereType<Map<dynamic, dynamic>>()
          .map((json) => QuizApiModel.fromJson(Map<String, dynamic>.from(json)))
          .toList();
    } catch (e, stack) {
      unawaited(
        AppLogger.reportError(
          '[LearnProvider] Error fetching exams and quizzes',
          stack,
        ),
      );
      if (!hasCache) {
        _error = e.toString();
      }
    } finally {
      _isRefreshing = false;
      _isLoading = false;
      _refreshInFlight = false;
      notifyListeners();
    }
  }

  Future<void> refreshOverview() async {
    _isOverviewLoading = true;
    _overviewError = null;
    notifyListeners();

    try {
      _overview = await _apiService.getLearningOverview();
    } catch (e, stack) {
      _overviewError = e.toString();
      unawaited(
        AppLogger.reportError('[LearnProvider] Error fetching overview', stack),
      );
    } finally {
      _isOverviewLoading = false;
      notifyListeners();
    }
  }

  Future<bool> _loadCachedLists() async {
    bool hadCache = false;

    try {
      final cachedExams = await _apiService.getCachedExams();
      if (cachedExams != null) {
        _exams = cachedExams
            .map((json) => ExamApiModel.fromJson(json as Map<String, dynamic>))
            .toList();
        hadCache = true;
      }
    } catch (_) {
      // Ignore cache read failures.
    }

    try {
      final cachedQuizzes = await _apiService.getCachedQuizzes();
      if (cachedQuizzes != null) {
        _quizzes = cachedQuizzes
            .map((json) => QuizApiModel.fromJson(json as Map<String, dynamic>))
            .toList();
        hadCache = true;
      }
    } catch (_) {
      // Ignore cache read failures.
    }

    if (hadCache) {
      notifyListeners();
    }

    return hadCache;
  }

  bool isCourseProgressLoading(int courseId) =>
      _loadingCourseProgress.contains(courseId);

  LearningCourseProgress? courseProgress(int courseId) =>
      _courseProgressById[courseId];

  LessonProgressStatus lessonStatus(int lessonId) =>
      _lessonStatusById[lessonId] ?? LessonProgressStatus.notStarted;

  QuizAttempt? latestQuizAttempt(Object quizId) =>
      _latestQuizAttemptById[quizId.toString()];

  String? activeQuizAttemptToken(Object quizId) =>
      _activeQuizAttemptTokens[quizId.toString()];

  EnrollFlowState enrollFlowState(int courseId) =>
      _enrollFlowByCourseId[courseId] ?? EnrollFlowState.idle;

  EnrollFailureContext? enrollFailure(int courseId) =>
      _enrollFailureByCourseId[courseId];

  bool isEnrolling(int courseId) {
    final state = enrollFlowState(courseId);
    return state == EnrollFlowState.creatingOrder ||
        state == EnrollFlowState.paying;
  }

  Future<void> loadCourseProgress(int courseId) async {
    if (_loadingCourseProgress.contains(courseId)) {
      return;
    }
    _loadingCourseProgress.add(courseId);
    notifyListeners();

    try {
      final progress = await _apiService.getCourseProgress(courseId);
      _courseProgressById[courseId] = progress;
    } catch (e, stack) {
      _error = e.toString();
      unawaited(
        AppLogger.reportError(
          '[LearnProvider] Error fetching course progress',
          stack,
        ),
      );
    } finally {
      _loadingCourseProgress.remove(courseId);
      notifyListeners();
    }
  }

  Future<bool> enrollInCourse(int courseId) async {
    if (isEnrolling(courseId)) {
      return false;
    }

    final idempotencyKey =
        _idempotencyKeyByCourseId[courseId] ??
        'course-$courseId-${DateTime.now().millisecondsSinceEpoch}';
    _idempotencyKeyByCourseId[courseId] = idempotencyKey;
    _enrollFailureByCourseId.remove(courseId);
    _enrollFlowByCourseId[courseId] = EnrollFlowState.creatingOrder;
    notifyListeners();

    try {
      final orderResponse = await _apiService.createOrder({
        'type': 'course_enrollment',
        'course_id': courseId,
        'idempotency_key': idempotencyKey,
      });

      final orderId = _readOrderId(orderResponse);
      if (orderId == null || orderId.isEmpty) {
        throw Exception('Order ID missing from createOrder response');
      }
      _orderIdByCourseId[courseId] = orderId;
      await _upsertLocalOrder(orderResponse, courseId, orderId);

      _enrollFlowByCourseId[courseId] = EnrollFlowState.paying;
      notifyListeners();

      final paymentResponse = await _apiService.requestPayment(
        _readAmount(orderResponse),
      );
      final paymentUrl = _readPaymentUrl(paymentResponse);

      final paymentConfirmed = await _waitForPaymentConfirmation(orderId);
      if (!paymentConfirmed) {
        _enrollFlowByCourseId[courseId] = EnrollFlowState.failure;
        _enrollFailureByCourseId[courseId] = EnrollFailureContext(
          message: 'پرداخت تایید نشد. لطفا دوباره تلاش کنید.',
          orderId: orderId,
          paymentUrl: paymentUrl,
        );
        notifyListeners();
        return false;
      }

      await _apiService.enrollCourse(courseId);
      await _apiService.persistEnrollmentInCache(courseId);
      await _apiService.invalidateCourseListsCache();

      _courseProgressById[courseId] = LearningCourseProgress(
        courseId: courseId,
        enrollmentStatus: 'active',
        completionPercent: 0,
        completedLessons: 0,
        totalLessons: _courseProgressById[courseId]?.totalLessons ?? 0,
        quizStats: const QuizStats(attempted: 0, averageScore: 0, bestScore: 0),
        updatedAt: DateTime.now().toIso8601String(),
      );

      await loadCourseProgress(courseId);
      await refreshOverview();

      _enrollFlowByCourseId[courseId] = EnrollFlowState.success;
      _enrollFailureByCourseId.remove(courseId);
      _idempotencyKeyByCourseId.remove(courseId);
      notifyListeners();
      return true;
    } catch (e, stack) {
      _error = e.toString();
      _enrollFlowByCourseId[courseId] = EnrollFlowState.failure;
      _enrollFailureByCourseId[courseId] = EnrollFailureContext(
        message: 'خطا در ثبت نام دوره: ${e.toString()}',
        orderId: _orderIdByCourseId[courseId],
      );
      unawaited(
        AppLogger.reportError(
          '[LearnProvider] Error enrolling in course',
          stack,
        ),
      );
      notifyListeners();
      return false;
    }
  }

  Future<bool> retryEnroll(int courseId) async {
    return enrollInCourse(courseId);
  }

  void cancelEnroll(int courseId) {
    _enrollFlowByCourseId[courseId] = EnrollFlowState.idle;
    _enrollFailureByCourseId.remove(courseId);
    _idempotencyKeyByCourseId.remove(courseId);
    notifyListeners();
  }

  Future<bool> startLesson(int lessonId, {required int courseId}) async {
    final previousStatus =
        _lessonStatusById[lessonId] ?? LessonProgressStatus.notStarted;
    _lessonStatusById[lessonId] = LessonProgressStatus.inProgress;
    notifyListeners();

    try {
      await _apiService.startLesson(lessonId);
      await loadCourseProgress(courseId);
      return true;
    } catch (e, stack) {
      _lessonStatusById[lessonId] = previousStatus;
      _error = e.toString();
      unawaited(
        AppLogger.reportError('[LearnProvider] Error starting lesson', stack),
      );
      notifyListeners();
      return false;
    }
  }

  Future<bool> completeLesson(
    int lessonId, {
    required int courseId,
    int? timeSpentSeconds,
    int? confidence,
  }) async {
    final previousStatus =
        _lessonStatusById[lessonId] ?? LessonProgressStatus.notStarted;
    _lessonStatusById[lessonId] = LessonProgressStatus.completed;
    notifyListeners();

    try {
      await _apiService.completeLesson(
        lessonId,
        timeSpentSeconds: timeSpentSeconds,
        confidence: confidence,
      );
      await loadCourseProgress(courseId);
      await refreshOverview();
      return true;
    } catch (e, stack) {
      _lessonStatusById[lessonId] = previousStatus;
      _error = e.toString();
      unawaited(
        AppLogger.reportError('[LearnProvider] Error completing lesson', stack),
      );
      notifyListeners();
      return false;
    }
  }

  Future<void> loadLatestQuizAttempt(Object quizId) async {
    final key = quizId.toString();
    try {
      final latest = await _apiService.getLatestQuizAttempt(quizId);
      if (latest != null) {
        _latestQuizAttemptById[key] = latest;
        _activeQuizAttemptTokens[key] = latest.attemptToken;
      }
    } catch (e, stack) {
      _error = e.toString();
      unawaited(
        AppLogger.reportError(
          '[LearnProvider] Error loading latest quiz attempt',
          stack,
        ),
      );
    } finally {
      notifyListeners();
    }
  }

  Future<String?> startQuizAttempt(Object quizId) async {
    final key = quizId.toString();
    try {
      final attempt = await _apiService.startQuizAttempt(quizId);
      _latestQuizAttemptById[key] = attempt;
      _activeQuizAttemptTokens[key] = attempt.attemptToken;
      notifyListeners();
      return attempt.attemptToken;
    } catch (e, stack) {
      _error = e.toString();
      unawaited(
        AppLogger.reportError(
          '[LearnProvider] Error starting quiz attempt',
          stack,
        ),
      );
      notifyListeners();
      return null;
    }
  }

  Future<QuizAttempt?> submitQuizAttempt(
    Object quizId,
    String attemptToken,
    List<QuizAnswerInput> answers,
  ) async {
    final key = quizId.toString();
    try {
      final attempt = await _apiService.submitQuizAttempt(
        quizId,
        attemptToken,
        answers,
      );
      _latestQuizAttemptById[key] = attempt;
      _activeQuizAttemptTokens[key] = attempt.attemptToken;
      notifyListeners();
      return attempt;
    } catch (e, stack) {
      _error = e.toString();
      unawaited(
        AppLogger.reportError(
          '[LearnProvider] Error submitting quiz attempt',
          stack,
        ),
      );
      notifyListeners();
      return null;
    }
  }

  // Unused legacy helpers removed; refreshData uses single-fetch refreshExamsAndQuizzes().

  String? _readOrderId(Map<String, dynamic> payload) {
    return payload['order_id']?.toString() ??
        payload['orderId']?.toString() ??
        payload['id']?.toString();
  }

  double _readAmount(Map<String, dynamic> payload) {
    final raw = payload['total'] ?? payload['amount'] ?? 0;
    if (raw is num) {
      return raw.toDouble();
    }
    return double.tryParse(raw.toString()) ?? 0;
  }

  String? _readPaymentUrl(Map<String, dynamic> payload) {
    return payload['payment_url']?.toString() ?? payload['url']?.toString();
  }

  Future<bool> _waitForPaymentConfirmation(String orderId) async {
    for (var attempt = 0; attempt < 3; attempt++) {
      try {
        final order = await _apiService.getOrderById(orderId);
        final status = order['status']?.toString().toLowerCase();
        if (status == 'paid' || status == 'completed' || status == 'success') {
          return true;
        }
      } catch (_) {
        // Keep polling to tolerate delayed callback/webhook propagation.
      }
      await Future<void>.delayed(const Duration(seconds: 1));
    }
    return false;
  }

  Future<void> _upsertLocalOrder(
    Map<String, dynamic> response,
    int courseId,
    String orderId,
  ) async {
    await _databaseService.database;
    final dao = _databaseService.orderDao;
    final existing = await dao.getOrderByOrderId(orderId);
    final userId = (await _apiService.cacheService.resolveUserId()) ?? 0;
    final now = DateTime.now();

    final order = Order(
      id: existing?.id,
      orderId: orderId,
      userId: userId,
      cartItems: jsonEncode([
        {'type': 'course', 'course_id': courseId},
      ]),
      shippingInfo: '{}',
      paymentMethod: response['payment_method']?.toString() ?? 'online',
      total: _readAmount(response).toStringAsFixed(2),
      status: response['status']?.toString() ?? 'created',
      receiptUrl: null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    );

    if (existing == null) {
      await dao.insertOrder(order);
    } else {
      await dao.updateOrder(order);
    }
  }

  Future<List<CourseSectionModel>> fetchCourseSections(int courseId) async {
    try {
      final cachedCourseSection = await _apiService.getCachedCourseSection(
        courseId,
      );
      if (cachedCourseSection != null) {
        return cachedCourseSection
            .map(
              (json) =>
                  CourseSectionModel.fromJson(json as Map<String, dynamic>),
            )
            .toList();
      }
    } catch (_) {
      // Ignore cache read failures.
    }

    final data = await _apiService.refreshCourseSections(courseId);
    return data.map((json) {
      final map = json as Map<String, dynamic>;
      final sections = map['sections'];
      return CourseSectionModel.fromJson(
        sections is Map<String, dynamic> ? sections : map,
      );
    }).toList();
  }
}

final learnProviderNotifier = ChangeNotifierProvider<LearnProvider>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  return LearnProvider(apiService);
});
