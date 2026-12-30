import 'dart:io' show File;

import 'package:jahat/utils/env.dart';

/// Centralized API configuration and endpoints for Core API and AI Service
/// aligned with `packages/api-contracts/openapi.json`.
class ApiEndpoints {
  // Base URLs
  static String get coreBaseUrl {
    final raw = Env.get('API_BASE_URL', defaultValue: 'http://localhost:3001');
    return raw.endsWith('/') ? raw.substring(0, raw.length - 1) : raw;
  }

  static String get aiBaseUrl {
    final raw = Env.get('AI_BASE_URL', defaultValue: 'http://localhost:3002');
    return raw.endsWith('/') ? raw.substring(0, raw.length - 1) : raw;
  }

  static String get mediaBaseUrl {
    final raw = Env.get(
      'MEDIA_BASE_URL',
      defaultValue: Env.get(
        'MAIN_SITE_URL',
        defaultValue: 'http://localhost:3000',
      ),
    );
    return raw.endsWith('/') ? raw.substring(0, raw.length - 1) : raw;
  }

  /// Resolves relative API and media URLs to fully-qualified endpoints.
  /// If an absolute URL points to an internal media route (`/api/media/` or `/media/`)
  /// but has a different host than the client's configured [mediaBaseUrl]
  /// (e.g. backend returned a different host while client runs on emulator or LAN),
  /// it dynamically aligns the URL with [mediaBaseUrl].
  static String resolveUrl(String url) {
    if (url.isEmpty) return url;
    if (url.startsWith('file://')) {
      return url;
    }
    if (url.startsWith('//')) {
      return 'https:$url';
    }
    try {
      if (File(url).existsSync()) {
        return url;
      }
    } catch (_) {}

    final uri = Uri.tryParse(url);
    if (uri != null) {
      final path = uri.path;

      // Handle internal media routes (/api/media/ or /media/)
      if (path.startsWith('/api/media/') || path.startsWith('/media/')) {
        final configuredMediaUri = Uri.tryParse(mediaBaseUrl);
        final configuredHost = configuredMediaUri?.host.toLowerCase() ?? '';
        final urlHost = uri.hasScheme ? uri.host.toLowerCase() : '';

        // If it's a relative URL, OR its host differs from configured mediaBaseUrl
        if (!uri.hasScheme ||
            urlHost.isEmpty ||
            (configuredHost.isNotEmpty && urlHost != configuredHost)) {
          final cleanPath = path.startsWith('/') ? path : '/$path';
          final query = uri.hasQuery ? '?${uri.query}' : '';
          return '$mediaBaseUrl$cleanPath$query';
        }
        return url;
      }

      // Handle internal core-api routes (/api/v1/)
      if (path.startsWith('/api/v1/')) {
        final configuredCoreUri = Uri.tryParse(coreBaseUrl);
        final configuredHost = configuredCoreUri?.host.toLowerCase() ?? '';
        final urlHost = uri.hasScheme ? uri.host.toLowerCase() : '';

        if (!uri.hasScheme ||
            urlHost.isEmpty ||
            (configuredHost.isNotEmpty && urlHost != configuredHost)) {
          final cleanPath = path.startsWith('/') ? path : '/$path';
          final query = uri.hasQuery ? '?${uri.query}' : '';
          return '$coreBaseUrl$cleanPath$query';
        }
        return url;
      }
    }

    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }

    if (url.startsWith('/api/media/') || url.startsWith('/media/')) {
      return '$mediaBaseUrl${url.startsWith('/') ? '' : '/'}$url';
    }
    return '$coreBaseUrl${url.startsWith('/') ? '' : '/'}$url';
  }

  static String get wsChatUrl {
    final configured = Env.get('WS_CHAT_URL');
    if (configured.isNotEmpty) return configured;
    final core = coreBaseUrl;
    final wsPrefix = core.startsWith('https://') ? 'wss://' : 'ws://';
    final host = core.replaceFirst(RegExp(r'^https?://'), '');
    return '$wsPrefix$host/ws/chat';
  }

  static const String corePrefix = '/api/v1';
  static const String aiPrefix = '/ai/v1';

  // ----------------------------------------------------
  // AUTHENTICATION
  // ----------------------------------------------------
  static const String authSendOtp = '$corePrefix/auth/send-otp';
  static const String authVerifyOtp = '$corePrefix/auth/verify-otp';
  static const String authLogout = '$corePrefix/auth/logout';
  static const String authSession = '$corePrefix/auth/session';

  // ----------------------------------------------------
  // USERS & DEVICES
  // ----------------------------------------------------
  static const String usersMe = '$corePrefix/users/me';
  static const String usersList = '$corePrefix/users';
  static String userRole(String id) => '$corePrefix/users/$id/role';
  static const String devices = '$corePrefix/devices';

  // ----------------------------------------------------
  // COURSES & CURRICULUM
  // ----------------------------------------------------
  static const String courses = '$corePrefix/courses';
  static String courseDetail(String idOrSlug) =>
      '$corePrefix/courses/$idOrSlug';
  static String courseCurriculum(String id) =>
      '$corePrefix/courses/$id/curriculum';
  static String courseEnroll(String id) => '$corePrefix/courses/$id/enroll';
  static String lessonStream(String lessonId) =>
      '$corePrefix/lessons/$lessonId/stream';

  // ----------------------------------------------------
  // VISUAL ROADMAP & CANVAS NODES
  // ----------------------------------------------------
  static String courseRoadmap(String courseId) =>
      '$corePrefix/courses/$courseId/roadmap';
  static String courseRoadmapProgress(String courseId) =>
      '$corePrefix/courses/$courseId/roadmap/progress';
  static String roadmapAutoGenerate(String courseId) =>
      '$corePrefix/courses/$courseId/roadmap/auto-generate';
  static String roadmapPublish(String courseId) =>
      '$corePrefix/courses/$courseId/roadmap/publish';
  static String roadmapNode(String courseId, String nodeId) =>
      '$corePrefix/courses/$courseId/roadmap/nodes/$nodeId';
  static String roadmapNodeComplete(String courseId, String nodeId) =>
      '$corePrefix/courses/$courseId/roadmap/nodes/$nodeId/complete';

  // ----------------------------------------------------
  // EXAMS & BOSS BATTLES
  // ----------------------------------------------------
  static const String exams = '$corePrefix/exams';
  static String examDetail(String id) => '$corePrefix/exams/$id';
  static String examStart(String id) => '$corePrefix/exams/$id/start';
  static String examSubmit(String id) => '$corePrefix/exams/$id/submit';
  static const String examSubmissions = '$corePrefix/exams/submissions';
  static String examSubmissionDetail(String id) =>
      '$corePrefix/exams/submissions/$id';
  static String examSubmissionExits(String id) =>
      '${examSubmissionDetail(id)}/exits';
  static String lessonQuizzes(String lessonId) =>
      '$corePrefix/exams/lessons/$lessonId/quizzes';
  static String quizSubmit(String quizId) =>
      '$corePrefix/exams/quizzes/$quizId/submit';

  // ----------------------------------------------------
  // POSTS & BLOG
  // ----------------------------------------------------
  static const String posts = '$corePrefix/posts';
  static String postDetail(String slugOrId) => '$corePrefix/posts/$slugOrId';
  static const String postCategories = '$corePrefix/posts/categories';
  static const String postTags = '$corePrefix/posts/tags';

  // ----------------------------------------------------
  // AI SERVICE
  // ----------------------------------------------------
  static const String aiChatStream = '$aiPrefix/chat/stream';
  static const String aiQuizGenerate = '$aiPrefix/quiz/generate';
  static const String aiExamAnalyze = '$aiPrefix/exam/analyze';
  static const String aiTts = '$aiPrefix/audio/tts';
  static const String aiStt = '$aiPrefix/audio/stt';
  static const String aiSttModels = '$corePrefix/ai/stt/models';
  static const String aiHealth = '$aiPrefix/health';

  // ----------------------------------------------------
  // MEDIA & UPLOADS
  // ----------------------------------------------------
  static const String mediaUploadUrl = '$corePrefix/media/upload-url';
  static const String mediaAssets = '$corePrefix/media/assets';
  static String mediaAsset(String id) => '$corePrefix/media/assets/$id';
  static String mediaKey(String assetId) =>
      '$corePrefix/media/key?assetId=$assetId';

  // ----------------------------------------------------
  // ORDERS & PAYMENTS
  // ----------------------------------------------------
  static const String orders = '$corePrefix/orders';
  static String orderDetail(String id) => '$corePrefix/orders/$id';
  static const String couponsValidate = '$corePrefix/coupons/validate';
  static const String zarinpalVerify =
      '$corePrefix/settings/payment/zarinpal/verify';

  // ----------------------------------------------------
  // CERTIFICATES
  // ----------------------------------------------------
  static const String certificatesMe = '$corePrefix/certificates/me';
  static String certificateVerify(String certificateNo) =>
      '$corePrefix/certificates/verify/$certificateNo';

  // ----------------------------------------------------
  // COMMENTS
  // ----------------------------------------------------
  static const String comments = '$corePrefix/comments';

  // ----------------------------------------------------
  // ANALYTICS & STUDY PROGRESS
  // ----------------------------------------------------
  static const String progressLesson = '$corePrefix/analytics/progress/lesson';
  static String progressCourse(String courseId) =>
      '$corePrefix/analytics/progress/course/$courseId';
  static const String analyticsDashboard = '$corePrefix/analytics/dashboard';
  static const String resumeLesson = '$corePrefix/analytics/resume-lesson';

  // ----------------------------------------------------
  // SETTINGS & MCP
  // ----------------------------------------------------
  static const String settingsPublic = '$corePrefix/settings/public';

  // ----------------------------------------------------
  // NOTIFICATIONS
  // ----------------------------------------------------
  static const String notifications = '$corePrefix/notifications';
  static String notificationRead(String id) =>
      '$corePrefix/notifications/$id/read';
  static const String notificationsReadAll =
      '$corePrefix/notifications/read-all';

  // ----------------------------------------------------
  // REMEDIAL & DIAGNOSTICS
  // ----------------------------------------------------
  static const String remedialDashboard = '$corePrefix/remedial/dashboard';
  static const String remedialReassess = '$corePrefix/remedial/reassess';

  // ----------------------------------------------------
  // CHAT & MESSAGING
  // ----------------------------------------------------
  static const String chatRooms = '$corePrefix/chat/rooms';
  static String chatRoomMessages(String roomId) =>
      '$corePrefix/chat/rooms/$roomId/messages';
  static String chatMessageRead(String messageId) =>
      '$corePrefix/chat/messages/$messageId/read';
  static const String chatUserLookup = '$corePrefix/chat/users/lookup';
  static const String chatContacts = '$corePrefix/chat/contacts';
  static const String chatContactsSync = '$corePrefix/chat/contacts/sync';

  // ----------------------------------------------------
  // GAMIFICATION & PET COMPANION
  // ----------------------------------------------------
  static const String gamificationProfile = '$corePrefix/gamification/profile';
  static const String gamificationAchievements =
      '$corePrefix/gamification/achievements';
  static const String gamificationAchievementsCheck =
      '$corePrefix/gamification/achievements/check';
  static const String gamificationPet = '$corePrefix/gamification/pet';
  static const String gamificationPetInteract =
      '$corePrefix/gamification/pet/interact';

  // ----------------------------------------------------
  // OFFLINE SYNC
  // ----------------------------------------------------
  static const String syncBatch = '$corePrefix/sync/batch';
  static const String syncStatus = '$corePrefix/sync/status';

  // ----------------------------------------------------
  // HEALTH CHECKS
  // ----------------------------------------------------
  static const String health = '$corePrefix/health';
  static const String healthReady = '$corePrefix/health/ready';
  static const String healthLive = '$corePrefix/health/live';
}
