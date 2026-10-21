import 'dart:convert';

import 'package:jahat/services/logger/logger.dart';
import 'package:go_router/go_router.dart';
import 'package:jahat/services/notification_service.dart';

/// Supported push notification intents.
enum NotificationIntent { newExam, roadmap, remedial, chat, player, unknown }

/// Parsed payload used for safe navigation.
class NotificationNavigationPayload {
  final NotificationIntent intent;
  final String routePath;
  final Map<String, String> entityIds;
  final String? routeName;

  const NotificationNavigationPayload({
    required this.intent,
    required this.routePath,
    required this.entityIds,
    this.routeName,
  });

  /// Defines canonical payload schema.
  ///
  /// Expected data keys:
  /// - `type`: one of `new_exam`, `roadmap`, `remedial`, `chat`, `player`
  /// - `routePath`: optional route path (e.g. `/exam/12`)
  /// - `routeName`: optional route name for observability
  /// - entity identifiers such as `examId`, `courseId`, `submissionId`, `lessonId`, `roomId`
  factory NotificationNavigationPayload.fromData(Map<String, dynamic> data) {
    final normalized = data.map(
      (key, value) => MapEntry(key, value?.toString() ?? ''),
    );

    final type = normalized['type'] ?? normalized['notificationType'] ?? '';
    final examId = normalized['examId'];
    final courseId = normalized['courseId'];
    final submissionId = normalized['submissionId'];
    final lessonId = normalized['lessonId'];
    final roomId = normalized['roomId'];

    final intent = switch (type) {
      'new_exam' => NotificationIntent.newExam,
      'roadmap' ||
      'roadmap_update' ||
      'class_reminder' => NotificationIntent.roadmap,
      'remedial' || 'homework' => NotificationIntent.remedial,
      'chat' => NotificationIntent.chat,
      'player' => NotificationIntent.player,
      _ => NotificationIntent.unknown,
    };

    final fallbackPath = switch (intent) {
      NotificationIntent.newExam when examId != null && examId.isNotEmpty =>
        '/exam/$examId',
      NotificationIntent.newExam => '/exams',
      NotificationIntent.roadmap when courseId != null && courseId.isNotEmpty =>
        '/roadmap/$courseId',
      NotificationIntent.roadmap => '/roadmap',
      NotificationIntent.remedial
          when submissionId != null && submissionId.isNotEmpty =>
        '/remedial/$submissionId',
      NotificationIntent.remedial => '/remedial',
      NotificationIntent.chat when roomId != null && roomId.isNotEmpty =>
        '/chat/$roomId',
      NotificationIntent.chat => '/chat',
      NotificationIntent.player when lessonId != null && lessonId.isNotEmpty =>
        '/player/$lessonId',
      NotificationIntent.player => '/roadmap',
      NotificationIntent.unknown => '/notifications',
    };

    final routePath = normalized['routePath'];
    final safePath = (routePath != null && routePath.startsWith('/'))
        ? routePath
        : fallbackPath;

    return NotificationNavigationPayload(
      intent: intent,
      routePath: safePath,
      routeName: normalized['routeName'],
      entityIds: {
        if (examId != null && examId.isNotEmpty) 'examId': examId,
        if (courseId != null && courseId.isNotEmpty) 'courseId': courseId,
        if (submissionId != null && submissionId.isNotEmpty)
          'submissionId': submissionId,
        if (lessonId != null && lessonId.isNotEmpty) 'lessonId': lessonId,
        if (roomId != null && roomId.isNotEmpty) 'roomId': roomId,
      },
    );
  }
}

/// Coordinates FCM message handlers and GoRouter navigation.
class PushNotificationRouter {
  PushNotificationRouter._();

  static final PushNotificationRouter instance = PushNotificationRouter._();

  bool _initialized = false;
  NotificationNavigationPayload? _pendingPayload;
  GoRouter? _activeRouter;

  /// Initializes push notification routing and binds tap callbacks.
  Future<void> initialize({GoRouter? router}) async {
    if (router != null) {
      _activeRouter = router;
    }
    if (_initialized) return;
    _initialized = true;

    NotificationService().onNotificationTapped = (payload) {
      if (payload != null && payload.isNotEmpty) {
        handleNotificationPayloadString(payload);
      }
    };
  }

  /// Sets or updates the active GoRouter instance.
  void setRouter(GoRouter router) {
    _activeRouter = router;
  }

  /// Parses a raw payload string (JSON or path) and triggers navigation.
  void handleNotificationPayloadString(String payloadStr) {
    try {
      if (payloadStr.startsWith('{') && payloadStr.endsWith('}')) {
        final decoded = jsonDecode(payloadStr);
        if (decoded is Map<String, dynamic>) {
          handleNotificationTap(
            NotificationNavigationPayload.fromData(decoded),
          );
          return;
        }
      }
    } catch (_) {}

    final payload = NotificationNavigationPayload(
      intent: NotificationIntent.unknown,
      routePath: payloadStr.startsWith('/') ? payloadStr : '/$payloadStr',
      entityIds: const {},
    );
    handleNotificationTap(payload);
  }

  /// Registers notification tap and navigates immediately if router is active.
  void handleNotificationTap(NotificationNavigationPayload payload) {
    _pendingPayload = payload;
    if (_activeRouter != null) {
      tryHandlePending(_activeRouter!);
    }
  }

  /// Flushes pending payload when router is ready.
  void tryHandlePending(GoRouter router) {
    _activeRouter = router;
    final payload = _pendingPayload;
    if (payload == null) return;

    final destination = resolveDestination(payload);
    _pendingPayload = null;
    router.go(destination);
    AppLogger.log.i('FCM navigation handled: $destination');
  }

  /// Resolves the destination route ensuring only valid, allowed routes are targeted.
  String resolveDestination(NotificationNavigationPayload payload) {
    final path = payload.routePath;
    const allowedPrefixes = <String>[
      '/roadmap',
      '/player/',
      '/chat',
      '/remedial',
      '/exam/',
      '/exams',
      '/dashboard',
      '/notifications',
    ];

    final isAllowed = allowedPrefixes.any((prefix) => path.startsWith(prefix));
    if (!isAllowed) {
      return '/notifications';
    }

    if (payload.intent == NotificationIntent.newExam &&
        !path.startsWith('/exam/') &&
        !path.startsWith('/exams')) {
      return '/exams';
    }

    if (payload.intent == NotificationIntent.roadmap &&
        !path.startsWith('/roadmap')) {
      return '/roadmap';
    }

    if (payload.intent == NotificationIntent.remedial &&
        !path.startsWith('/remedial')) {
      return '/remedial';
    }

    if (payload.intent == NotificationIntent.chat &&
        !path.startsWith('/chat/')) {
      return '/chat';
    }

    if (payload.intent == NotificationIntent.player &&
        !path.startsWith('/player/')) {
      return '/roadmap';
    }

    return path;
  }
}
