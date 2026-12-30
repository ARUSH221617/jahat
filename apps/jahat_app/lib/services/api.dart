import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/models/ai/ai_speech_model.dart' show SttOptions;
import 'package:jahat/models/learning_course_progress.dart';
import 'package:jahat/models/learning_overview.dart';
import 'package:jahat/models/lesson_action_response.dart';
import 'package:jahat/models/quiz_attempt.dart';
import 'package:jahat/models/resume_lesson_model.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/cache_service.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/utils/env.dart';
import 'package:jahat/utils/xor_cipher.dart';
import 'package:jahat/widgets/cached_network_image_view.dart';
import 'package:dio/dio.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/agent_event.dart';

import 'api/api_endpoints.dart';

// Export all modern API clients and endpoints
export 'api/api_endpoints.dart';
export 'api/core_api_client.dart';
export 'api/auth_api.dart';
export 'api/users_api.dart';
export 'api/courses_api.dart';
export 'api/roadmap_api.dart';
export 'api/exams_api.dart';
export 'api/ai_api.dart';
export 'api/media_api.dart';
export 'api/orders_api.dart';
export 'api/certificates_api.dart';
export 'api/comments_api.dart';
export 'api/analytics_api.dart';
export 'api/settings_api.dart';
export 'api/notifications_api.dart';
export 'api/health_api.dart';
export 'api/remedial_api.dart';
export 'api/chat_api.dart';
export 'api/gamification_api.dart';
export 'api/sync_api.dart';
export 'ai/ai_speech_service.dart';
export '../models/ai/ai_speech_model.dart';
export '../models/resume_lesson_model.dart';

import 'api/core_api_client.dart';
import 'api/auth_api.dart';
import 'api/users_api.dart';
import 'api/courses_api.dart';
import 'api/roadmap_api.dart';
import 'api/exams_api.dart';
import 'api/ai_api.dart';
import 'api/media_api.dart';
import 'api/orders_api.dart';
import 'api/certificates_api.dart';
import 'api/comments_api.dart';
import 'api/analytics_api.dart';
import 'api/settings_api.dart';
import 'api/notifications_api.dart';
import 'api/health_api.dart';
import 'api/remedial_api.dart';
import 'api/chat_api.dart';
import 'api/gamification_api.dart';
import 'api/sync_api.dart';

final apiServiceProvider = Provider<ApiService>((ref) {
  return ApiService(ref: ref);
});

final remedialApiProvider = Provider<RemedialApi>((ref) {
  return ref.watch(apiServiceProvider).remedial;
});

final chatApiProvider = Provider<ChatApi>((ref) {
  return ref.watch(apiServiceProvider).chat;
});

final gamificationApiProvider = Provider<GamificationApi>((ref) {
  return ref.watch(apiServiceProvider).gamification;
});

final syncApiProvider = Provider<SyncApi>((ref) {
  return ref.watch(apiServiceProvider).sync;
});

final roadmapApiProvider = Provider<RoadmapApi>((ref) {
  return ref.watch(apiServiceProvider).roadmap;
});

final examsApiProvider = Provider<ExamsApi>((ref) {
  return ref.watch(apiServiceProvider).exam;
});

final aiApiProvider = Provider<AiApi>((ref) {
  return ref.watch(apiServiceProvider).aiApi;
});

/// Central service facade providing access to Core API, AI Service, and legacy compatibility.
class ApiService {
  final Dio _dio;
  final CacheService _cacheService;

  late final CoreApiClient coreClient;
  late final AuthApi auth;
  late final UsersApi users;
  late final CoursesApi coursesApi;
  late final RoadmapApi roadmap;
  late final ExamsApi examsApi;
  late final AiApi aiApi;
  late final MediaApi media;
  late final OrdersApi ordersApi;
  late final CertificatesApi certificates;
  late final CommentsApi comments;
  late final AnalyticsApi analytics;
  late final SettingsApi settings;
  late final NotificationsApi notificationsApi;
  late final HealthApi health;
  late final RemedialApi remedial;
  late final ChatApi chat;
  late final GamificationApi gamification;
  late final SyncApi sync;

  /// Convenience getter for [examsApi].
  ExamsApi get exam => examsApi;

  CacheService get cacheService => _cacheService;
  final Map<String, Future<void>> _cacheRefreshes = {};

  /// Base URL for all API endpoints.
  static final String apiBaseUrl = Env.get(
    'API_BASE_URL',
    defaultValue: 'http://localhost:3001',
  );
  static final String apiPrefix = Env.get('API_PREFIX', defaultValue: 'api');
  static final String apiVersion = Env.get(
    'CURRENT_API_VERSION',
    defaultValue: 'v1',
  );
  static final String baseUrl = '$apiBaseUrl/$apiPrefix/$apiVersion/';

  /// Endpoint map aligned with Core API
  static const Map<String, String> endpoints = {
    // Auth
    'register': '/auth/send-otp',
    'request-otp': '/auth/send-otp',
    'verify-otp': '/auth/verify-otp',
    'verify-token': '/auth/session',
    'exchange-token': '/auth/verify-otp',
    // Notifications
    'notifications': '/notifications',
    'mark-notification-read': '/notifications/{id}/read',
    'mark-all-notifications-read': '/notifications/read-all',
    // Users
    'users': '/users',
    'userById': '/users/',
    'userMe': '/users/me',
    'userMeUpdate': '/users/me',
    'userAvatar': '/users/me',
    'userStats': '/analytics/dashboard',
    'userProgress': '/analytics/dashboard',
    'resumeLesson': '/analytics/resume-lesson',
    'userGrades': '/users/me',
    'userActivity': '/users/me',
    'userSchedule': '/users/me',
    'userAnalyticsHistory': '/analytics/dashboard',
    // Exams & Quizzes
    'exams': '/exams',
    'quizzes': '/exams',
    // Contact
    'contact': '/comments',
    // Orders
    'orders': '/orders',
    'myOrders': '/orders',
    'orderById': '/orders/',
    // Payments
    'paymentRequest': '/settings/payment/zarinpal/verify',
    'paymentsUploadReceipt': '/media/upload-url',
    'paymentsInvoice': '/orders/',
    // Documents
    'documents': '/documents',
    'documentsMe': '/documents/me',
    // Get Started Survey
    'getStartedSurvey': '/users/me',
    // Courses
    'courses': '/courses',
    'courseById': '/courses/',
    'courseEnroll': '/courses/',
    // Learning progress
    'learningCourseProgress': '/analytics/progress/course/{courseId}',
    'learningOverview': '/analytics/dashboard',
    'learningLessonStart': '/analytics/progress/lesson',
    'learningLessonComplete': '/analytics/progress/lesson',
    'learningQuizAttempts': '/exams',
    'learningLatestQuizAttempt': '/exams',
    // Lessons
    'course_sections': '/courses/{courseId}',
    'lessons': '/courses',
    'lessonById': '/courses/',
    'lessonByCourse': '/courses/',
    // AI
    'aiConversation': '/chat/stream',
    'aiChatIndex': '/chat/stream',
    'aiChatStore': '/chat/stream',
    'aiChatShow': '/chat/stream',
    'aiChatUpdate': '/chat/stream',
    'aiChatDelete': '/chat/stream',
    'aiImageGenerate': '/quiz/generate',
    'aiImageEdit': '/quiz/generate',
    'aiAudioGenerate': '/chat/stream',
    'aiAudioTranscribe': '/chat/stream',
    'aiPlacementTest': '/quiz/generate',
    // Config
    'config': '/settings/public',
  };

  static const String _learningCoursesPrefix = '/analytics/progress/course/';
  static const String _learningQuizzesPrefix = '/exams/';

  /// Default headers for API requests.
  static const Map<String, String> defaultHeaders = {
    'Content-Type': 'application/json',
  };

  /// Constructor for ApiService.
  ApiService({required Ref ref, Dio? dio, CacheService? cacheService})
    : _cacheService = cacheService ?? CacheService(),
      _dio =
          dio ??
          Dio(
            BaseOptions(
              baseUrl: baseUrl,
              headers: defaultHeaders,
              connectTimeout: const Duration(seconds: 30),
              receiveTimeout: const Duration(seconds: 60),
            ),
          ) {
    coreClient = CoreApiClient(
      customCoreDio: _dio,
      customCacheService: _cacheService,
      onUnauthorized: () {
        ref.read(authStateProvider).logout();
      },
    );
    auth = AuthApi(coreClient);
    users = UsersApi(coreClient);
    coursesApi = CoursesApi(coreClient);
    roadmap = RoadmapApi(coreClient);
    examsApi = ExamsApi(coreClient);
    aiApi = AiApi(coreClient);
    media = MediaApi(coreClient);
    ordersApi = OrdersApi(coreClient);
    certificates = CertificatesApi(coreClient);
    comments = CommentsApi(coreClient);
    analytics = AnalyticsApi(coreClient);
    settings = SettingsApi(coreClient);
    notificationsApi = NotificationsApi(coreClient);
    health = HealthApi(coreClient);
    remedial = RemedialApi(coreClient);
    chat = ChatApi(coreClient);
    gamification = GamificationApi(coreClient);
    sync = SyncApi(coreClient);

    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await AuthService.getToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          return handler.next(options);
        },
        onError: (DioException e, ErrorInterceptorHandler handler) {
          if (e.response?.statusCode == 401) {
            ref.read(authStateProvider).logout();
          }
          return handler.next(e);
        },
      ),
    );
  }

  /// Constructor for testing or headless background sync without Ref.
  ApiService.forTesting({
    Dio? dio,
    CacheService? cacheService,
    CoreApiClient? customCoreClient,
    ExamsApi? customExamsApi,
    CommentsApi? customCommentsApi,
    AnalyticsApi? customAnalyticsApi,
    RemedialApi? customRemedialApi,
    ChatApi? customChatApi,
    GamificationApi? customGamificationApi,
    SyncApi? customSyncApi,
  }) : _cacheService = cacheService ?? CacheService(),
       _dio =
           dio ??
           Dio(
             BaseOptions(
               baseUrl: baseUrl,
               headers: defaultHeaders,
               connectTimeout: const Duration(seconds: 30),
               receiveTimeout: const Duration(seconds: 60),
             ),
           ) {
    coreClient =
        customCoreClient ??
        CoreApiClient(customCoreDio: _dio, customCacheService: _cacheService);
    auth = AuthApi(coreClient);
    users = UsersApi(coreClient);
    coursesApi = CoursesApi(coreClient);
    roadmap = RoadmapApi(coreClient);
    examsApi = customExamsApi ?? ExamsApi(coreClient);
    aiApi = AiApi(coreClient);
    media = MediaApi(coreClient);
    ordersApi = OrdersApi(coreClient);
    certificates = CertificatesApi(coreClient);
    comments = customCommentsApi ?? CommentsApi(coreClient);
    analytics = customAnalyticsApi ?? AnalyticsApi(coreClient);
    settings = SettingsApi(coreClient);
    notificationsApi = NotificationsApi(coreClient);
    health = HealthApi(coreClient);
    remedial = customRemedialApi ?? RemedialApi(coreClient);
    chat = customChatApi ?? ChatApi(coreClient);
    gamification = customGamificationApi ?? GamificationApi(coreClient);
    sync = customSyncApi ?? SyncApi(coreClient);
  }

  /// Checks if the server is healthy.
  Future<bool> checkHealth() async {
    try {
      final isHealthy = await health.checkHealth();
      if (isHealthy) return true;
    } catch (e) {
      AppLogger.log.e('[ApiService.checkHealth] HealthApi error: $e');
    }

    try {
      await _fetchJson(
        endpoints['config']!,
        errorMessage: 'Failed to get config',
      );
      return true;
    } on ApiException catch (e) {
      AppLogger.log.w(
        '[ApiService.checkHealth] Config fallback ApiException: ${e.statusCode} - ${e.message}',
      );
      if (e.statusCode == 401 || e.statusCode == 200) {
        return true;
      }
      return false;
    } catch (e) {
      AppLogger.log.e('[ApiService.checkHealth] Fallback check failed: $e');
      return false;
    }
  }

  Future<CachedImageResult> getImage(List<String> pathSegments) async {
    final String imagePath = pathSegments.join('/');
    if (imagePath.isEmpty) {
      throw ArgumentError('مسیر تصویر خالی است');
    }

    final cipher = XorCipher(Env.get('XOR_CIPHER_KEY'));
    final isFileExist = await cipher.encryptedImageExists(imagePath);

    if (isFileExist) {
      final Uint8List bytes = Uint8List.fromList(
        await cipher.loadDecryptedImage(imagePath),
      );
      final metadata = await cipher.getFileMetadata(imagePath);
      final String type = metadata!['contentType'] as String? ?? 'image/jpeg';
      return CachedImageResult(bytes: bytes, contentType: type);
    }

    final Uri url = Uri.parse('${ApiService.baseUrl}images/$imagePath');

    try {
      final Response<List<int>> response = await _dio.get<List<int>>(
        url.toString(),
        options: Options(
          responseType: ResponseType.bytes,
          followRedirects: true,
          validateStatus: (status) => status != null && status < 500,
        ),
      );

      if (response.statusCode == 200 && response.data != null) {
        final String contentType =
            response.headers.value('content-type')?.split(';').first.trim() ??
            'image/jpeg';

        final Uint8List bytes = Uint8List.fromList(response.data!);

        unawaited(cipher.saveEncryptedImage(bytes, imagePath));

        return CachedImageResult(bytes: bytes, contentType: contentType);
      }

      if (response.statusCode == 404) {
        throw ApiException('تصویر یافت نشد', statusCode: 404);
      }
      if (response.statusCode == 400) {
        throw ApiException('پارامتر مسیر تصویر نامعتبر است', statusCode: 400);
      }
      throw ApiException(
        'خطای دریافت تصویر (کد ${response.statusCode})',
        statusCode: response.statusCode,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'خطا در دریافت تصویر');
    }
  }

  // AUTH
  /// Registers a new user.
  Future<Map<String, dynamic>> register(String name, String mobile) async {
    try {
      final response = await _dio.post(
        endpoints['register']!,
        data: {'name': name, 'mobile': mobile},
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Registration failed');
    }
  }

  /// Requests an OTP for the given mobile number.
  Future<Map<String, dynamic>> requestOtp(String mobile) async {
    try {
      final response = await _dio.post(
        endpoints['request-otp']!,
        data: {'mobile': mobile, 'flow': 'login'},
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'OTP request failed');
    }
  }

  /// Verifies the OTP for the given mobile number.
  Future<Map<String, dynamic>> verifyOtp(String mobile, dynamic otp) async {
    final parsedCode = otp is int ? otp : (int.tryParse(otp.toString()) ?? otp);
    try {
      final response = await _dio.post(
        endpoints['verify-otp']!,
        data: {'mobile': mobile, 'code': parsedCode, 'otp': otp},
      );
      final handled = _handleResponse(response);
      final token =
          handled['sessionToken'] ??
          handled['token'] ??
          handled['exchange_token'];
      return {...handled, 'token': ?token, 'sessionToken': ?token};
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'OTP verification failed');
    }
  }

  /// Verifies the current authentication token.
  Future<Map<String, dynamic>> verifyToken() async {
    try {
      final response = await _dio.get(endpoints['verify-token']!);
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Token verification failed');
    }
  }

  /// Exchanges a one-time use exchange_token for a JWT session token.
  Future<Map<String, dynamic>> exchangeToken(String exchangeToken) async {
    try {
      final response = await _dio.post(
        endpoints['exchange-token']!,
        data: {'exchange_token': exchangeToken},
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Exchange token failed');
    }
  }

  // USERS
  /// Fetches a list of all users.
  Future<List<dynamic>> getUsers() async {
    final data = await _getCachedJson(
      endpoints['users']!,
      errorMessage: 'Failed to get users',
    );
    return _expectList(data, 'users');
  }

  /// Fetches a user by their ID.
  Future<Map<String, dynamic>> getUserById(dynamic id) async {
    final data = await _getCachedJson(
      '${endpoints['userById']}$id',
      errorMessage: 'Failed to get user by ID',
    );
    return _expectMap(data, 'user by ID');
  }

  /// Fetches the current user's profile.
  Future<Map<String, dynamic>> getUserMe() async {
    final data = await _getCachedJson(
      endpoints['userMe']!,
      errorMessage: 'Failed to get user profile',
    );
    final map = _expectMap(data, 'user profile');
    if (map['user'] is Map<String, dynamic>) {
      final userObj = map['user'] as Map<String, dynamic>;
      return {...userObj, 'user': userObj};
    }
    return map;
  }

  /// Updates the current user's profile.
  Future<Map<String, dynamic>> updateUserMe(Map<String, dynamic> data) async {
    try {
      final response = await _dio.post(endpoints['userMeUpdate']!, data: data);
      final result = _handleResponse(response);
      await _invalidateCacheEndpoint(endpoints['userMe']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to update user profile');
    }
  }

  /// Fetches the user's statistics.
  Future<Map<String, dynamic>> getUserStats() async {
    final data = await _getCachedJson(
      endpoints['userStats']!,
      errorMessage: 'Failed to get user stats',
    );
    return _expectMap(data, 'user stats');
  }

  /// Fetches the smart resume lesson for active student.
  Future<ResumeLessonModel?> getResumeLesson() async {
    try {
      final data = await _getCachedJson(
        endpoints['resumeLesson']!,
        errorMessage: 'Failed to get resume lesson',
        ttl: const Duration(minutes: 5),
      );
      if (data is Map<String, dynamic> && data['hasActiveLesson'] == true) {
        return ResumeLessonModel.fromJson(data);
      }
      return null;
    } catch (e) {
      AppLogger.log.w('Failed to get resume lesson: $e');
      return null;
    }
  }

  /// Fetches the user's progress.
  Future<List<dynamic>> getUserProgress() async {
    try {
      final data = await _getCachedJson(
        endpoints['userProgress']!,
        errorMessage: 'Failed to get user progress',
      );
      return _expectList(data, 'user progress');
    } catch (e) {
      AppLogger.log.w('Failed to get user progress: $e');
      return const [];
    }
  }

  /// Fetches the user's grades.
  Future<List<dynamic>> getUserGrades() async {
    try {
      final data = await _getCachedJson(
        endpoints['userGrades']!,
        errorMessage: 'Failed to get user grades',
      );
      return _expectList(data, 'user grades');
    } catch (e) {
      AppLogger.log.w('Failed to get user grades: $e');
      return const [];
    }
  }

  /// Fetches the user's recent activity.
  Future<List<dynamic>> getUserActivity() async {
    try {
      final data = await _getCachedJson(
        endpoints['userActivity']!,
        errorMessage: 'Failed to get user activity',
      );
      return _expectList(data, 'user activity');
    } catch (e) {
      AppLogger.log.w('Failed to get user activity: $e');
      return const [];
    }
  }

  /// Fetches historical analytics metrics in date buckets.
  Future<List<dynamic>> getHistoricalAnalytics({
    required String metric,
    required String range,
  }) async {
    final data = await _getCachedJson(
      endpoints['userAnalyticsHistory']!,
      query: {'metric': metric, 'range': range},
      errorMessage: 'Failed to get historical analytics',
    );
    return _expectList(data, 'historical analytics');
  }

  /// Fetches the user's live class schedule.
  Future<List<dynamic>> getUserClassSchedule() async {
    final data = await _getCachedJson(
      endpoints['userSchedule']!,
      errorMessage: 'Failed to get class schedule',
    );
    return _expectList(data, 'class schedule');
  }

  /// Fetches the user's notifications.
  Future<List<dynamic>> getNotifications() async {
    try {
      final data = await _getCachedJson(
        endpoints['notifications']!,
        errorMessage: 'Failed to get notifications',
      );
      return _expectList(data, 'notifications');
    } catch (e) {
      AppLogger.log.w('Failed to get notifications: $e');
      return const [];
    }
  }

  /// Marks a specific notification as read.
  Future<void> markNotificationAsRead(dynamic notificationId) async {
    try {
      final endpoint = endpoints['mark-notification-read']!.replaceAll(
        '{id}',
        notificationId.toString(),
      );
      try {
        await _dio.patch(endpoint);
      } catch (_) {
        await _dio.put(endpoint);
      }
      await _invalidateCacheEndpoint(endpoints['notifications']!);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to mark notification as read');
    }
  }

  /// Marks all notifications as read.
  Future<void> markAllNotificationsAsRead() async {
    try {
      try {
        await _dio.post(endpoints['mark-all-notifications-read']!, data: {});
      } catch (_) {
        await _dio.put(endpoints['mark-all-notifications-read']!, data: {});
      }
      await _invalidateCacheEndpoint(endpoints['notifications']!);
    } on DioException catch (e) {
      throw ApiException.fromDioError(
        e,
        'Failed to mark all notifications as read',
      );
    }
  }

  static const String _quizzesCacheEndpoint = '/exams#quizzes';

  List<dynamic> _extractNamedList(
    dynamic data,
    String primaryKey,
    String context,
  ) {
    if (data is List) return data;
    if (data is Map) {
      final primary = data[primaryKey];
      if (primary is List) return primary;
      return const [];
    }
    return _expectList(data, context);
  }

  /// Fetches both exams and quizzes in a single GET /exams request and caches each separately.
  Future<Map<String, List<dynamic>>> refreshExamsAndQuizzes() async {
    final data = await _fetchJson(
      endpoints['exams']!,
      errorMessage: 'Failed to get exams and quizzes',
    );
    final examsList = _extractNamedList(data, 'exams', 'exams');
    final quizzesList = (data is Map && data['quizzes'] is List)
        ? data['quizzes'] as List<dynamic>
        : const <dynamic>[];

    final userId = await AuthService.getCurrentUserId();
    final examsCacheKey = CacheService.buildCacheKey(
      endpoints['exams']!,
      method: 'GET',
      baseUrl: baseUrl,
      userId: userId,
    );
    final quizzesCacheKey = CacheService.buildCacheKey(
      _quizzesCacheEndpoint,
      method: 'GET',
      baseUrl: baseUrl,
      userId: userId,
    );
    await Future.wait([
      _cacheService.upsertJson(
        cacheKey: examsCacheKey,
        endpoint: endpoints['exams']!,
        method: 'GET',
        data: examsList,
        userId: userId,
      ),
      _cacheService.upsertJson(
        cacheKey: quizzesCacheKey,
        endpoint: _quizzesCacheEndpoint,
        method: 'GET',
        data: quizzesList,
        userId: userId,
      ),
    ]);

    return {'exams': examsList, 'quizzes': quizzesList};
  }

  /// Fetches a list of exams.
  Future<List<dynamic>> getExams() async {
    final data = await _getCachedJson(
      endpoints['exams']!,
      errorMessage: 'Failed to get exams',
    );
    return _extractNamedList(data, 'exams', 'exams');
  }

  /// Reads cached exams list if available.
  Future<List<dynamic>?> getCachedExams() async {
    return _getCachedListForEndpoint(endpoints['exams']!);
  }

  /// Fetches exams from network and refreshes cache.
  Future<List<dynamic>> refreshExams() async {
    final result = await refreshExamsAndQuizzes();
    return result['exams'] ?? const [];
  }

  /// Fetches a list of quizzes.
  Future<List<dynamic>> getQuizzes() async {
    final data = await _getCachedJson(
      endpoints['quizzes']!,
      errorMessage: 'Failed to get quizzes',
    );
    return _extractNamedList(data, 'quizzes', 'quizzes');
  }

  /// Reads cached quizzes list if available.
  Future<List<dynamic>?> getCachedQuizzes() async {
    return _getCachedListForEndpoint(_quizzesCacheEndpoint);
  }

  /// Fetches quizzes from network and refreshes cache.
  Future<List<dynamic>> refreshQuizzes() async {
    final result = await refreshExamsAndQuizzes();
    return result['quizzes'] ?? const [];
  }

  // AVATAR - New methods for avatar management
  /// Fetches the user's avatar.
  Future<Map<String, dynamic>> getAvatar() async {
    final data = await _getCachedJson(
      endpoints['userAvatar']!,
      errorMessage: 'Failed to get avatar',
    );
    return _expectMap(data, 'avatar');
  }

  /// Uploads the user's avatar.
  Future<Map<String, dynamic>> uploadAvatar(dynamic fileSource) async {
    Future<FormData> makeFormData() async {
      MultipartFile multipartFile;
      if (fileSource is String) {
        final fileName = fileSource.split(RegExp(r'[\\/]')).last;
        multipartFile = await MultipartFile.fromFile(
          fileSource,
          filename: fileName.isNotEmpty ? fileName : 'avatar.jpg',
        );
      } else if (fileSource is List<int>) {
        multipartFile = MultipartFile.fromBytes(
          fileSource,
          filename: 'avatar.jpg',
        );
      } else {
        throw Exception('Invalid file source type');
      }
      return FormData.fromMap({'avatar': multipartFile});
    }

    try {
      Response<dynamic> response;
      try {
        response = await _dio.post(
          endpoints['userAvatar']!,
          data: await makeFormData(),
        );
      } catch (_) {
        response = await coreClient.coreDio.post(
          ApiEndpoints.usersMe,
          data: await makeFormData(),
        );
      }
      final result = _handleResponse(response);
      await _invalidateCacheEndpoint(endpoints['userAvatar']!);
      await _invalidateCacheEndpoint(endpoints['userMe']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to upload avatar');
    }
  }

  // CONTACT
  /// Sends a contact message.
  Future<Map<String, dynamic>> sendContact(Map<String, dynamic> data) async {
    try {
      final response = await _dio.post(endpoints['contact']!, data: data);
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to send contact message');
    }
  }

  // ORDERS
  /// Creates a new order.
  Future<Map<String, dynamic>> createOrder(Map<String, dynamic> data) async {
    try {
      final headers = <String, dynamic>{};
      final idempotencyKey = data['idempotency_key']?.toString();
      if (idempotencyKey != null && idempotencyKey.isNotEmpty) {
        headers['Idempotency-Key'] = idempotencyKey;
      }

      final response = await _dio.post(
        endpoints['orders']!,
        data: data,
        options: headers.isEmpty ? null : Options(headers: headers),
      );
      final result = _handleResponse(response);
      await _invalidateCacheEndpoint(endpoints['myOrders']!);
      await _invalidateCachePrefix(endpoints['orders']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to create order');
    }
  }

  /// Fetches the current user's orders.
  Future<List<dynamic>> getMyOrders() async {
    final data = await _getCachedJson(
      endpoints['myOrders']!,
      errorMessage: 'Failed to get my orders',
    );
    return _expectList(data, 'my orders');
  }

  /// Fetches an order by its ID.
  Future<Map<String, dynamic>> getOrderById(String orderId) async {
    final data = await _getCachedJson(
      '${endpoints['orderById']}$orderId',
      errorMessage: 'Failed to get order',
    );
    return _expectMap(data, 'order');
  }

  // PAYMENTS
  /// Requests a payment.
  Future<Map<String, dynamic>> requestPayment(double amount) async {
    try {
      final response = await _dio.post(
        endpoints['paymentRequest']!,
        data: {'amount': amount},
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to request payment');
    }
  }

  /// Uploads a receipt for an order.
  Future<Map<String, dynamic>> uploadReceipt(
    String orderId,
    FormData receiptData,
  ) async {
    try {
      final response = await _dio.post(
        endpoints['paymentsUploadReceipt']!,
        data: receiptData,
      );
      final result = _handleResponse(response);
      await _invalidateCacheEndpoint(endpoints['myOrders']!);
      await _invalidateCachePrefix(endpoints['orders']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to upload receipt');
    }
  }

  /// Fetches an invoice for an order.
  Future<Response<dynamic>> getInvoice(String orderId) async {
    try {
      final response = await _dio.get(
        '${endpoints['paymentsInvoice']}$orderId/invoice',
        options: Options(responseType: ResponseType.bytes),
      );
      return response;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to get invoice');
    }
  }

  // DOCUMENTS
  /// Fetches the user's document.
  Future<Map<String, dynamic>> getDocument() async {
    final data = await _getCachedJson(
      endpoints['documentsMe']!,
      errorMessage: 'Failed to get document',
    );
    return _expectMap(data, 'document');
  }

  /// Creates a new document.
  Future<Map<String, dynamic>> createDocument(FormData data) async {
    try {
      final response = await _dio.post(endpoints['documents']!, data: data);
      final result = _handleResponse(response);
      await _invalidateCachePrefix(endpoints['documents']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to create document');
    }
  }

  /// Updates the user's document.
  Future<Map<String, dynamic>> updateDocumentMe(FormData data) async {
    try {
      final response = await _dio.post(endpoints['documentsMe']!, data: data);
      final result = _handleResponse(response);
      await _invalidateCachePrefix(endpoints['documents']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to update document');
    }
  }

  // GET STARTED SURVEY
  /// Submits the "Get Started" survey.
  Future<Map<String, dynamic>> submitGetStartedSurvey(
    Map<String, dynamic> data,
  ) async {
    try {
      final response = await _dio.post(
        endpoints['getStartedSurvey']!,
        data: data,
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to submit survey');
    }
  }

  // COURSES
  /// Fetches a list of all courses.
  Future<List<dynamic>> getCourses() async {
    try {
      final response = await _dio.get(endpoints['courses']!);
      return (response.data is List)
          ? response.data as List<dynamic>
          : <dynamic>[];
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to get courses');
    }
  }

  /// Fetches courses enrolled / purchased by current user.
  Future<List<dynamic>> getEnrolledCourses() async {
    try {
      return await coursesApi.getEnrolledCourses();
    } catch (_) {
      return [];
    }
  }

  /// Reads cached courses list if available.
  Future<List<dynamic>?> getCachedCourses() async {
    return _getCachedListForEndpoint(endpoints['courses']!);
  }

  /// Fetches courses from network and refreshes cache.
  Future<List<dynamic>> refreshCourses() async {
    return _refreshListForEndpoint(
      endpoints['courses']!,
      errorMessage: 'Failed to get courses',
    );
  }

  Future<List<dynamic>> getCourseSections(int courseId) async {
    try {
      final response = await _dio.get(
        endpoints['course_sections']!.replaceAll(
          '{courseId}',
          courseId.toString(),
        ),
      );
      return (response.data is List)
          ? response.data as List<dynamic>
          : <dynamic>[];
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to get courses');
    }
  }

  /// Reads cached courses list if available.
  Future<List<dynamic>?> getCachedCourseSection(int courseId) async {
    return _getCachedListForEndpoint(
      endpoints['course_sections']!.replaceAll(
        '{courseId}',
        courseId.toString(),
      ),
    );
  }

  /// Fetches courses from network and refreshes cache.
  Future<List<dynamic>> refreshCourseSections(int courseId) async {
    return _refreshListForEndpoint(
      endpoints['course_sections']!.replaceAll(
        '{courseId}',
        courseId.toString(),
      ),
      errorMessage: 'Failed to get courses',
    );
  }

  /// Fetches a course by its ID.
  Future<Map<String, dynamic>> getCourseById(int id) async {
    final data = await _getCachedJson(
      '${endpoints['courseById']}$id',
      errorMessage: 'Failed to get course',
    );
    return _expectMap(data, 'course');
  }

  /// Enrolls the user in a course.
  Future<Map<String, dynamic>> enrollCourse(int id) async {
    try {
      final response = await _dio.post(
        '${endpoints['courseEnroll']}$id/enroll',
      );
      final result = _handleResponse(response);
      await _invalidateCacheEndpoint(endpoints['learningOverview']!);
      await _invalidateCachePrefix(_learningCoursesPrefix);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to enroll in course');
    }
  }

  /// Persists a successful enrollment in local sqlite-backed cache.
  Future<void> persistEnrollmentInCache(int courseId) async {
    final endpoint = endpoints['learningCourseProgress']!.replaceAll(
      '{courseId}',
      courseId.toString(),
    );
    final userId = await _cacheService.resolveUserId();
    final cacheKey = CacheService.buildCacheKey(
      endpoint,
      method: 'GET',
      baseUrl: baseUrl,
      userId: userId,
    );

    await _cacheService.upsertJson(
      cacheKey: cacheKey,
      endpoint: endpoint,
      method: 'GET',
      data: {
        'courseId': courseId,
        'enrollmentStatus': 'active',
        'completionPercent': 0,
        'completedLessons': 0,
        'totalLessons': 0,
        'quizStats': {'attempted': 0, 'averageScore': 0, 'bestScore': 0},
        'updatedAt': DateTime.now().toIso8601String(),
      },
      userId: userId,
    );
  }

  /// Invalidates cached course lists and related learning caches.
  Future<void> invalidateCourseListsCache() async {
    await _invalidateCacheEndpoint(endpoints['courses']!);
    await _invalidateCachePrefix(_learningCoursesPrefix);
  }

  // LEARNING PROGRESS
  /// Fetches the learning overview for the current user.
  Future<LearningOverview> getLearningOverview() async {
    final data = await _getCachedJson(
      endpoints['learningOverview']!,
      errorMessage: 'Failed to load learning overview',
    );
    return LearningOverview.fromJson(_expectMap(data, 'learning overview'));
  }

  /// Fetches the learning progress for a course.
  Future<LearningCourseProgress> getCourseProgress(int courseId) async {
    final endpoint = endpoints['learningCourseProgress']!.replaceAll(
      '{courseId}',
      courseId.toString(),
    );
    final data = await _getCachedJson(
      endpoint,
      errorMessage: 'Failed to load course progress',
    );
    return LearningCourseProgress.fromJson(_expectMap(data, 'course progress'));
  }

  /// Marks a lesson as started.
  Future<LessonActionResponse> startLesson(int lessonId) async {
    try {
      final endpoint = endpoints['learningLessonStart']!.replaceAll(
        '{lessonId}',
        lessonId.toString(),
      );
      final response = await _dio.post(
        endpoint,
        data: {
          'lessonId': lessonId.toString(),
          'progress': 0,
          'currentTime': 0,
          'completed': false,
        },
      );
      final result = LessonActionResponse.fromJson(
        _handleResponse(response),
        fallbackLessonId: lessonId,
      );
      await _invalidateCachePrefix(_learningCoursesPrefix);
      await _invalidateCacheEndpoint(endpoints['learningOverview']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to start lesson');
    }
  }

  /// Marks a lesson as completed.
  Future<LessonActionResponse> completeLesson(
    int lessonId, {
    int? timeSpentSeconds,
    int? confidence,
  }) async {
    try {
      final endpoint = endpoints['learningLessonComplete']!.replaceAll(
        '{lessonId}',
        lessonId.toString(),
      );
      final payload = <String, dynamic>{
        'lessonId': lessonId.toString(),
        'progress': 100,
        'currentTime': timeSpentSeconds ?? 0,
        'completed': true,
      };
      if (timeSpentSeconds != null) {
        payload['timeSpentSeconds'] = timeSpentSeconds;
      }
      if (confidence != null) {
        payload['confidence'] = confidence;
      }
      final response = await _dio.post(endpoint, data: payload);
      final result = LessonActionResponse.fromJson(
        _handleResponse(response),
        fallbackLessonId: lessonId,
      );
      await _invalidateCachePrefix(_learningCoursesPrefix);
      await _invalidateCacheEndpoint(endpoints['learningOverview']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to complete lesson');
    }
  }

  /// Starts a quiz attempt.
  Future<QuizAttempt> startQuizAttempt(Object quizId) async {
    try {
      final endpoint = endpoints['learningQuizAttempts']!.replaceAll(
        '{quizId}',
        quizId.toString(),
      );
      final response = await _dio.post(endpoint, data: {'action': 'start'});
      final result = QuizAttempt.fromJson(_handleResponse(response));
      await _invalidateCachePrefix(_learningQuizzesPrefix);
      await _invalidateCacheEndpoint(endpoints['learningOverview']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to start quiz attempt');
    }
  }

  /// Submits a quiz attempt.
  Future<QuizAttempt> submitQuizAttempt(
    Object quizId,
    String attemptToken,
    List<QuizAnswerInput> answers,
  ) async {
    try {
      final endpoint = endpoints['learningQuizAttempts']!.replaceAll(
        '{quizId}',
        quizId.toString(),
      );
      final response = await _dio.post(
        endpoint,
        data: {
          'action': 'submit',
          'attemptToken': attemptToken,
          'answers': answers.map((item) => item.toJson()).toList(),
        },
      );
      final result = QuizAttempt.fromJson(_handleResponse(response));
      await _invalidateCachePrefix(_learningQuizzesPrefix);
      await _invalidateCacheEndpoint(endpoints['learningOverview']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to submit quiz attempt');
    }
  }

  /// Fetches the latest quiz attempt.
  Future<QuizAttempt?> getLatestQuizAttempt(Object quizId) async {
    final endpoint = endpoints['learningLatestQuizAttempt']!.replaceAll(
      '{quizId}',
      quizId.toString(),
    );
    final data = await _getCachedJson(
      endpoint,
      errorMessage: 'Failed to load latest quiz attempt',
      allowNotFound: true,
    );
    if (data == null) {
      return null;
    }
    return QuizAttempt.fromJson(_expectMap(data, 'latest quiz attempt'));
  }

  /// Invalidates dashboard stats cache, typically after game/quiz sync.
  Future<void> invalidateUserStatsCache() async {
    await _invalidateCacheEndpoint(endpoints['userStats']!);
  }

  // LESSONS
  /// Fetches a list of all lessons.
  Future<List<dynamic>> getLessons() async {
    final data = await _getCachedJson(
      endpoints['lessons']!,
      errorMessage: 'Failed to get lessons',
    );
    return _expectList(data, 'lessons');
  }

  /// Fetches all lessons for a given course.
  Future<List<dynamic>> getLessonsByCourse(int courseId) async {
    final data = await _getCachedJson(
      '${endpoints['lessonByCourse']}$courseId',
      errorMessage: 'Failed to get lessons by course',
    );
    return _expectList(data, 'lessons by course');
  }

  /// Fetches a lesson by its ID.
  Future<Map<String, dynamic>> getLessonById(int id) async {
    final data = await _getCachedJson(
      '${endpoints['lessonById']}$id',
      errorMessage: 'Failed to get lesson',
    );
    return _expectMap(data, 'lesson');
  }

  /// Creates a new lesson.
  Future<Map<String, dynamic>> createLesson(Map<String, dynamic> data) async {
    try {
      final response = await _dio.post(endpoints['lessons']!, data: data);
      final result = _handleResponse(response);
      await _invalidateCachePrefix(endpoints['lessons']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to create lesson');
    }
  }

  /// Updates a lesson.
  Future<Map<String, dynamic>> updateLesson(
    int id,
    Map<String, dynamic> data,
  ) async {
    try {
      final response = await _dio.put(
        '${endpoints['lessonById']}$id',
        data: data,
      );
      final result = _handleResponse(response);
      await _invalidateCachePrefix(endpoints['lessons']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to update lesson');
    }
  }

  /// Deletes a lesson.
  Future<Map<String, dynamic>> deleteLesson(int id) async {
    try {
      final response = await _dio.delete('${endpoints['lessonById']}$id');
      final result = _handleResponse(response);
      await _invalidateCachePrefix(endpoints['lessons']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to delete lesson');
    }
  }

  // AI
  /// Fetches AI chat sessions for the authenticated user.
  Future<Map<String, dynamic>> getAiChats({
    int page = 1,
    int limit = 20,
  }) async {
    final data = await _getCachedJson(
      endpoints['aiChatIndex']!,
      query: {'page': page, 'limit': limit},
      errorMessage: 'Failed to fetch chat sessions',
    );
    return _expectMap(data, 'chat sessions');
  }

  /// Creates a new AI chat session.
  Future<Map<String, dynamic>> createAiChat({
    String? title,
    Map<String, dynamic>? metadata,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (title != null) {
        payload['title'] = title;
      }
      if (metadata != null) {
        payload['metadata'] = metadata;
      }
      final response = await _dio.post(
        endpoints['aiChatStore']!,
        data: payload.isEmpty ? null : payload,
      );
      final result = _handleResponse(response);
      await _invalidateCachePrefix(endpoints['aiChatIndex']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to create chat session');
    }
  }

  /// Fetches a single AI chat session with messages.
  Future<Map<String, dynamic>> getAiChat(String sessionUid) async {
    final data = await _getCachedJson(
      '${endpoints['aiChatShow']}$sessionUid',
      errorMessage: 'Failed to load chat session',
    );
    return _expectMap(data, 'chat session');
  }

  /// Updates a chat session.
  Future<Map<String, dynamic>> updateAiChat(
    String sessionUid, {
    String? title,
    Map<String, dynamic>? metadata,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (title != null) {
        payload['title'] = title;
      }
      if (metadata != null) {
        payload['metadata'] = metadata;
      }
      final response = await _dio.put(
        '${endpoints['aiChatUpdate']}$sessionUid',
        data: payload,
      );
      final result = _handleResponse(response);
      await _invalidateCachePrefix(endpoints['aiChatIndex']!);
      return result;
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to update chat session');
    }
  }

  /// Deletes a chat session.
  Future<bool> deleteAiChat(String sessionUid) async {
    try {
      final response = await _dio.delete(
        '${endpoints['aiChatDelete']}$sessionUid',
      );
      if (response.statusCode == 204) {
        await _invalidateCachePrefix(endpoints['aiChatIndex']!);
        return true;
      }
      if (response.statusCode == 200 || response.statusCode == 201) {
        await _invalidateCachePrefix(endpoints['aiChatIndex']!);
        return true;
      }
      throw ApiException(
        'API request failed with status code: ${response.statusCode}',
        statusCode: response.statusCode,
        responseBody: response.data,
      );
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to delete chat session');
    }
  }

  /// Uploads a recorded audio file to the Core API and returns its public URL.
  Future<String> uploadVoiceFile(String localPath) async {
    try {
      final file = File(localPath);
      if (!await file.exists()) return '';
      final fileName = localPath.split(RegExp(r'[\\/]')).last;
      final formData = FormData.fromMap({
        'file': await MultipartFile.fromFile(
          localPath,
          filename: fileName.isNotEmpty ? fileName : 'voice_message.m4a',
        ),
      });
      final response = await _dio.post('/api/v1/chat/upload', data: formData);
      final result = _handleResponse(response);
      final url =
          result['url']?.toString() ?? result['mediaUrl']?.toString() ?? '';
      return url;
    } catch (e) {
      debugPrint('[ApiService] uploadVoiceFile error: $e');
      return '';
    }
  }

  /// Records a completed dialogue turn (user message + AI assistant response)
  /// into the corresponding chat room session.
  Future<Map<String, dynamic>> saveAiChatTurn({
    required String sessionId,
    required String userMessage,
    required String assistantMessage,
    String? mode,
    String? mediaUrl,
    int? audioDurationSec,
    List<double>? waveformSamples,
    int? fileSizeBytes,
  }) async {
    try {
      final response = await _dio.post(
        '${ApiEndpoints.chatRooms}/$sessionId/turn',
        data: {
          'userMessage': userMessage,
          'assistantMessage': assistantMessage,
          'type': mediaUrl != null ? 'VOICE' : 'TEXT',
          'mediaUrl': ?mediaUrl,
          'audioDurationSec': ?audioDurationSec,
          'waveformSamples': ?waveformSamples,
          'fileSizeBytes': ?fileSizeBytes,
          'metadata': {'mode': mode ?? 'voice', 'source': 'roadmap_pet'},
        },
      );
      return _handleResponse(response);
    } catch (_) {
      try {
        await chat.sendMessage(
          sessionId,
          text: userMessage,
          type: mediaUrl != null ? 'voice' : 'text',
          mediaUrl: mediaUrl,
          audioDurationSec: audioDurationSec,
          waveformSamples: waveformSamples,
        );
        return <String, dynamic>{};
      } catch (_) {
        return <String, dynamic>{};
      }
    }
  }

  /// Calls the AI text endpoint.
  Future<Map<String, dynamic>> callAiText({
    required List<Map<String, String>> messages,
    String? presetId,
    String? provider,
    String? model,
    String? sessionId,
    int? historyPage,
    int? historyLimit,
  }) async {
    try {
      final payload = <String, dynamic>{'mode': 'text', 'messages': messages};
      if (presetId != null) {
        payload['presetId'] = presetId;
      }
      if (provider != null) {
        payload['provider'] = provider;
      }
      if (model != null) {
        payload['model'] = model;
      }
      if (sessionId != null) {
        payload['sessionId'] = sessionId;
      }
      if (historyPage != null) {
        payload['historyPage'] = historyPage;
      }
      if (historyLimit != null) {
        payload['historyLimit'] = historyLimit;
      }

      final response = await _dio.post(
        endpoints['aiConversation']!,
        data: payload,
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to call AI text endpoint');
    }
  }

  /// Calls the AI JSON endpoint with a schema.
  Future<Map<String, dynamic>> callAiJson({
    required List<Map<String, String>> messages,
    required Map<String, dynamic> schema,
  }) async {
    try {
      final response = await _dio.post(
        endpoints['aiConversation']!,
        data: {'mode': 'json', 'messages': messages, 'schema': schema},
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to call AI JSON endpoint');
    }
  }

  /// Calls the AI tools endpoint.
  Future<Map<String, dynamic>> callAiTools({
    required List<Map<String, String>> messages,
    String? toolsAllowedPresetId,
  }) async {
    try {
      final payload = <String, dynamic>{'tool_use': true, 'messages': messages};
      if (toolsAllowedPresetId != null) {
        payload['toolsAllowedPresetId'] = toolsAllowedPresetId;
      }
      final response = await _dio.post(
        endpoints['aiConversation']!,
        data: payload,
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to call AI tools endpoint');
    }
  }

  /// Calls the AI image generation endpoint.
  Future<Map<String, dynamic>> generateAiImage({
    required String prompt,
    String size = '1024x1024',
  }) async {
    try {
      final response = await _dio.post(
        endpoints['aiImageGenerate']!,
        data: {'prompt': prompt, 'size': size},
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to generate AI image');
    }
  }

  /// Calls the AI image edit endpoint.
  Future<Map<String, dynamic>> editAiImage({
    required String prompt,
    required String imageBase64,
    String? maskBase64,
  }) async {
    try {
      final payload = <String, dynamic>{
        'prompt': prompt,
        'imageBase64': imageBase64,
      };
      if (maskBase64 != null) {
        payload['maskBase64'] = maskBase64;
      }
      final response = await _dio.post(
        endpoints['aiImageEdit']!,
        data: payload,
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to edit AI image');
    }
  }

  /// Calls the AI audio generation endpoint.
  Future<Map<String, dynamic>> generateAiAudio({
    required String text,
    String voice = 'alloy',
    String format = 'mp3',
  }) async {
    try {
      final response = await _dio.post(
        endpoints['aiAudioGenerate']!,
        data: {'text': text, 'voice': voice, 'format': format},
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to generate AI audio');
    }
  }

  /// Calls the AI audio transcription endpoint.
  Future<Map<String, dynamic>> transcribeAiAudio({
    required String filePath,
    String? language,
  }) async {
    Future<FormData> makeFormData() async => FormData.fromMap({
      'file': await MultipartFile.fromFile(filePath, filename: 'recording.m4a'),
      'language': ?language,
    });

    try {
      try {
        final response = await _dio.post(
          endpoints['aiAudioTranscribe']!,
          data: await makeFormData(),
        );
        return _handleResponse(response);
      } catch (_) {
        final result = await aiApi.transcribeAudio(
          filePath: filePath,
          options: language == null
              ? const SttOptions()
              : SttOptions(language: language),
        );
        return result.toJson();
      }
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to transcribe audio');
    }
  }

  /// Sends a message stream to the AI text endpoint (SSE).
  Stream<AgentEvent> sendAiTextStream(
    List<dynamic> messages, {
    String? presetId,
    String? provider,
    String? model,
    String? sessionId,
    int? historyPage,
    int? historyLimit,
    String? systemPrompt,
    List<Map<String, dynamic>>? tools,
    CancelToken? cancelToken,
  }) async* {
    final payload = <String, dynamic>{
      'stream': true,
      'mode': 'text',
      'messages': messages,
    };
    if (presetId != null) {
      payload['presetId'] = presetId;
    }
    if (provider != null) {
      payload['provider'] = provider;
    }
    if (model != null) {
      payload['model'] = model;
    }
    if (sessionId != null) {
      payload['sessionId'] = sessionId;
    }
    if (historyPage != null) {
      payload['historyPage'] = historyPage;
    }
    if (historyLimit != null) {
      payload['historyLimit'] = historyLimit;
    }
    if (systemPrompt != null) {
      payload['systemPrompt'] = systemPrompt;
    }
    if (tools != null) {
      payload['tools'] = tools;
      payload['tool_use'] = true;
    }

    try {
      dynamic rawResponse;
      try {
        rawResponse = await _dio.post(
          endpoints['aiConversation']!,
          data: payload,
          cancelToken: cancelToken,
          options: Options(
            responseType: ResponseType.stream,
            headers: {
              'Accept': 'text/event-stream',
              'Cache-Control': 'no-cache',
            },
          ),
        );
      } on DioException catch (dioErr) {
        if (CancelToken.isCancel(dioErr)) {
          return;
        }
        // Fallback to direct AI service if core API returned error or 404
        rawResponse = await coreClient.aiDio.post(
          ApiEndpoints.aiChatStream,
          data: payload,
          cancelToken: cancelToken,
          options: Options(
            responseType: ResponseType.stream,
            headers: {
              'Accept': 'text/event-stream',
              'Cache-Control': 'no-cache',
            },
          ),
        );
      } catch (_) {
        // Fallback to direct AI service if core API returned error or 404
        rawResponse = await coreClient.aiDio.post(
          ApiEndpoints.aiChatStream,
          data: payload,
          cancelToken: cancelToken,
          options: Options(
            responseType: ResponseType.stream,
            headers: {
              'Accept': 'text/event-stream',
              'Cache-Control': 'no-cache',
            },
          ),
        );
      }

      final ResponseBody responseBody = rawResponse.data as ResponseBody;
      final Stream<Uint8List> stream = responseBody.stream;

      // Buffer to handle split chunks
      String buffer = '';

      await for (final chunk in stream.cast<List<int>>().transform(
        utf8.decoder,
      )) {
        buffer += chunk;

        // Process complete SSE blocks (terminated by double newline)
        while (buffer.contains('\n\n')) {
          final index = buffer.indexOf('\n\n');
          final messageBlock = buffer.substring(0, index);
          buffer = buffer.substring(index + 2); // Advance past the \n\n

          yield* _parseSseBlock(messageBlock);
        }
      }
    } on DioException catch (e) {
      if (CancelToken.isCancel(e)) {
        return;
      }
      yield AgentEvent(
        type: AgentEventType.error,
        data: {'error': 'Connection failed: ${e.message}'},
      );
    } catch (e) {
      yield AgentEvent(
        type: AgentEventType.error,
        data: {'error': 'An unexpected error occurred: $e'},
      );
    }
  }

  /// Backwards-compatible wrapper for legacy call sites.
  Stream<AgentEvent> sendAIConversationStream(
    List<dynamic> messages, {
    String? presetId,
    String? provider,
    String? model,
    String? sessionId,
    int? historyPage,
    int? historyLimit,
  }) => sendAiTextStream(
    messages,
    presetId: presetId,
    provider: provider,
    model: model,
    sessionId: sessionId,
    historyPage: historyPage,
    historyLimit: historyLimit,
  );

  Stream<AgentEvent> _parseSseBlock(String block) async* {
    final lines = block.split('\n');
    String? eventType;
    final dataLines = <String>[];

    for (final line in lines) {
      final trimmedLine = line.trim();
      if (trimmedLine.startsWith('event:')) {
        eventType = trimmedLine.substring(6).trim();
      } else if (trimmedLine.startsWith('data:')) {
        dataLines.add(trimmedLine.substring(5).trim());
      }
    }

    final jsonData = dataLines.isNotEmpty ? dataLines.join('\n') : null;

    if (eventType != null && jsonData != null) {
      try {
        final parsedData = jsonDecode(jsonData);
        final Map<String, dynamic> parsedMap =
            parsedData is Map<String, dynamic>
            ? parsedData
            : (parsedData is Map
                  ? Map<String, dynamic>.from(parsedData)
                  : <String, dynamic>{'value': parsedData});

        switch (eventType) {
          case 'token':
          case 'chunk':
            yield AgentEvent(type: AgentEventType.chunk, data: parsedMap);
            break;
          case 'tool_call':
            yield AgentEvent(type: AgentEventType.toolCall, data: parsedMap);
            break;
          case 'tool_result':
            yield AgentEvent(type: AgentEventType.toolResult, data: parsedMap);
            break;
          case 'done':
            yield AgentEvent(type: AgentEventType.done, data: parsedMap);
            break;
          case 'error':
            yield AgentEvent(type: AgentEventType.error, data: parsedMap);
            break;
          default:
            // Ignore unknown events
            break;
        }
      } catch (e) {
        // Handle JSON parse error within the stream if necessary
        // In production, consider logging this to a monitoring service instead of print
      }
    }
  }

  /// Submits the answers for a placement test.
  Future<Map<String, dynamic>> submitPlacementTest(
    List<dynamic> answers,
  ) async {
    try {
      final response = await _dio.post(
        endpoints['aiPlacementTest']!,
        data: {'answers': answers},
      );
      return _handleResponse(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Failed to submit placement test');
    }
  }

  // CONFIG
  /// Fetches the application configuration.
  Future<Map<String, dynamic>> getConfig() async {
    final data = await _getCachedJson(
      endpoints['config']!,
      errorMessage: 'Failed to get config',
    );
    return _expectMap(data, 'config');
  }

  Future<dynamic> _getCachedJson(
    String endpoint, {
    Map<String, dynamic>? query,
    Duration ttl = CacheService.defaultTtl,
    bool cacheable = true,
    bool allowNotFound = false,
    required String errorMessage,
  }) async {
    if (!cacheable || _isCoursesListEndpoint(endpoint)) {
      try {
        return await _fetchJson(
          endpoint,
          query: query,
          errorMessage: errorMessage,
        );
      } on ApiException catch (e) {
        if (allowNotFound && e.statusCode == 404) {
          return null;
        }
        rethrow;
      }
    }

    final userId = await AuthService.getCurrentUserId();
    final cacheKey = CacheService.buildCacheKey(
      endpoint,
      method: 'GET',
      baseUrl: baseUrl,
      query: query,
      userId: userId,
    );

    final cached = await _cacheService.getCachedJson(cacheKey);
    if (cached != null) {
      if (cached.isExpired) {
        _refreshCacheInBackground(
          cacheKey: cacheKey,
          endpoint: endpoint,
          query: query,
          ttl: ttl,
          userId: userId,
          errorMessage: errorMessage,
          allowNotFound: allowNotFound,
        );
      }
      return cached.data;
    }

    return await _fetchAndCacheJson(
      cacheKey: cacheKey,
      endpoint: endpoint,
      query: query,
      ttl: ttl,
      userId: userId,
      errorMessage: errorMessage,
      allowNotFound: allowNotFound,
    );
  }

  Future<List<dynamic>?> _getCachedListForEndpoint(String endpoint) async {
    final userId = await AuthService.getCurrentUserId();
    final cacheKey = CacheService.buildCacheKey(
      endpoint,
      method: 'GET',
      baseUrl: baseUrl,
      userId: userId,
    );

    final cached = await _cacheService.getCachedJson(cacheKey);
    if (cached == null) {
      return null;
    }
    final data = cached.data;
    if (data is List) {
      return data;
    }
    return null;
  }

  Future<List<dynamic>> _refreshListForEndpoint(
    String endpoint, {
    required String errorMessage,
  }) async {
    final data = await _fetchJson(endpoint, errorMessage: errorMessage);
    final list = _expectList(data, endpoint);

    final userId = await AuthService.getCurrentUserId();
    final cacheKey = CacheService.buildCacheKey(
      endpoint,
      method: 'GET',
      baseUrl: baseUrl,
      userId: userId,
    );
    await _cacheService.upsertJson(
      cacheKey: cacheKey,
      endpoint: endpoint,
      method: 'GET',
      data: list,
      userId: userId,
    );

    return list;
  }

  Future<dynamic> _fetchAndCacheJson({
    required String cacheKey,
    required String endpoint,
    Map<String, dynamic>? query,
    required Duration ttl,
    dynamic userId,
    required String errorMessage,
    bool allowNotFound = false,
  }) async {
    try {
      final data = await _fetchJson(
        endpoint,
        query: query,
        errorMessage: errorMessage,
      );
      await _cacheService.upsertJson(
        cacheKey: cacheKey,
        endpoint: endpoint,
        method: 'GET',
        data: data,
        query: query,
        ttl: ttl,
        userId: userId,
      );
      return data;
    } on ApiException catch (e) {
      if (allowNotFound && e.statusCode == 404) {
        await _cacheService.deleteByKey(cacheKey);
        return null;
      }
      rethrow;
    }
  }

  Future<dynamic> _fetchJson(
    String endpoint, {
    Map<String, dynamic>? query,
    required String errorMessage,
  }) async {
    try {
      final response = await _dio.get(endpoint, queryParameters: query);
      return _handleResponseDynamic(response);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, errorMessage);
    }
  }

  void _refreshCacheInBackground({
    required String cacheKey,
    required String endpoint,
    Map<String, dynamic>? query,
    required Duration ttl,
    dynamic userId,
    required String errorMessage,
    bool allowNotFound = false,
  }) {
    if (_cacheRefreshes.containsKey(cacheKey)) {
      return;
    }

    final refresh = () async {
      try {
        await _fetchAndCacheJson(
          cacheKey: cacheKey,
          endpoint: endpoint,
          query: query,
          ttl: ttl,
          userId: userId,
          errorMessage: errorMessage,
          allowNotFound: allowNotFound,
        );
      } catch (_) {
        // Keep stale cache on refresh failures.
      }
    }();

    _cacheRefreshes[cacheKey] = refresh;
    unawaited(
      refresh.whenComplete(() {
        _cacheRefreshes.remove(cacheKey);
      }),
    );
  }

  Future<void> _invalidateCacheEndpoint(String endpoint) async {
    try {
      final userId = await AuthService.getCurrentUserId();
      await _cacheService.invalidateEndpoint(endpoint, userId: userId);
    } catch (_) {
      // Ignore cache invalidation failures.
    }
  }

  Future<void> _invalidateCachePrefix(String prefix) async {
    try {
      final userId = await AuthService.getCurrentUserId();
      await _cacheService.invalidateEndpointPrefix(prefix, userId: userId);
    } catch (_) {
      // Ignore cache invalidation failures.
    }
  }

  Map<String, dynamic> _expectMap(dynamic data, String context) {
    if (data is Map<String, dynamic>) {
      return data;
    }
    if (data is Map) {
      return Map<String, dynamic>.from(data);
    }
    throw FormatException('Unexpected response format for $context');
  }

  List<dynamic> _expectList(dynamic data, String context) {
    if (data == null) {
      return const [];
    }
    if (data is List) {
      return data;
    }
    if (data is Map) {
      for (final key in [
        'items',
        'courses',
        'notifications',
        'exams',
        'users',
        'lessons',
        'submissions',
        'certificates',
        'comments',
        'data',
        'history',
        'devices',
        'quizzes',
        'progress',
        'grades',
        'activities',
        'activity',
        'recentOrders',
        'orders',
        'lessonProgress',
        'records',
        'results',
        'scores',
        'schedule',
        'chapters',
      ]) {
        if (data[key] is List) {
          return data[key] as List<dynamic>;
        }
      }

      if (data['user'] is Map) {
        final userMap = data['user'] as Map;
        for (final key in [
          'progress',
          'lessonProgress',
          'grades',
          'activities',
          'activity',
          'certificates',
          'orders',
          'submissions',
        ]) {
          if (userMap[key] is List) {
            return userMap[key] as List<dynamic>;
          }
        }
      }

      // Safe fallback for map responses without throwing FormatException
      return const [];
    }
    return const [];
  }

  bool _isCoursesListEndpoint(String endpoint) {
    return endpoint == endpoints['courses'] || endpoint == '/courses';
  }

  /// Handles the API response and returns the data.
  /// Throws an [ApiException] for unsuccessful responses (status code not 200/201).
  dynamic _handleResponseDynamic(Response<dynamic> response) {
    if (response.statusCode == 200 || response.statusCode == 201) {
      if (response.data is String) {
        return jsonDecode(response.data as String);
      }
      return response.data;
    } else {
      throw ApiException(
        'API request failed with status code: ${response.statusCode}',
        statusCode: response.statusCode,
        responseBody: response.data,
      );
    }
  }

  /// Handles the API response and returns the data.
  /// Throws an [ApiException] for unsuccessful responses (status code not 200/201).
  Map<String, dynamic> _handleResponse(Response<dynamic> response) {
    if (response.statusCode == 200 || response.statusCode == 201) {
      if (response.data is String) {
        return jsonDecode(response.data as String) as Map<String, dynamic>;
      }
      return response.data as Map<String, dynamic>;
    } else {
      throw ApiException(
        'API request failed with status code: ${response.statusCode}',
        statusCode: response.statusCode,
        responseBody: response.data,
      );
    }
  }

  /// Fetches data from the specified endpoint.
  ///
  /// Returns a Future that resolves to a Map containing the response data
  /// if the request is successful.
  ///
  /// Throws an [ApiException] if the request fails.
  Future<Map<String, dynamic>> getData(String endpoint) async {
    final data = await _getCachedJson(
      endpoint,
      cacheable: !_isCoursesListEndpoint(endpoint),
      errorMessage: 'Failed to fetch data from $endpoint',
    );
    return _expectMap(data, 'data');
  }
}

/// Custom exception class for API related errors.
class ApiException implements Exception {
  final String message;
  final int? statusCode;
  final dynamic responseBody;

  ApiException(this.message, {this.statusCode, this.responseBody});

  /// Creates an [ApiException] from a [DioException].
  factory ApiException.fromDioError(
    DioException dioError,
    String defaultMessage,
  ) {
    String message = defaultMessage;
    int? statusCode;
    dynamic responseBody;

    switch (dioError.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        message =
            'Connection timed out. Please check your internet connection.';
        break;
      case DioExceptionType.badResponse:
        statusCode = dioError.response?.statusCode;
        responseBody = dioError.response?.data;
        message =
            _getErrorMessageFromResponse(responseBody) ??
            'Request failed with status code: $statusCode';
        break;
      case DioExceptionType.cancel:
        message = 'Request was cancelled.';
        break;
      case DioExceptionType.connectionError:
        message = 'Failed to connect to the server. Please check your internet connection or try again later.';
        break;
      case DioExceptionType.unknown:
      default:
        final details = dioError.message;
        message = details == null || details.trim().isEmpty
            ? 'An unexpected error occurred.'
            : 'An unexpected error occurred: $details';
        break;
    }
    return ApiException(
      message,
      statusCode: statusCode,
      responseBody: responseBody,
    );
  }

  /// Extracts error message from the response body, if available.
  static String? _getErrorMessageFromResponse(dynamic responseBody) {
    if (responseBody is Map && responseBody.containsKey('message')) {
      return responseBody['message']?.toString();
    }
    return null;
  }

  @override
  String toString() {
    return 'ApiException: $message${statusCode != null ? ' (Status Code: $statusCode)' : ''}';
  }
}
