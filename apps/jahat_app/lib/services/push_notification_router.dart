import 'package:jahat/services/logger/logger.dart';
import 'package:go_router/go_router.dart';

/// Supported push notification intents.
enum NotificationIntent {
  newExam,
  classReminder,
  homework,
  unknown,
}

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
  /// - `type`: one of `new_exam`, `class_reminder`, `homework`
  /// - `routePath`: optional route path (e.g. `/exam/12`)
  /// - `routeName`: optional route name for observability
  /// - entity identifiers such as `examId`, `classId`, `homeworkId`
  factory NotificationNavigationPayload.fromData(Map<String, dynamic> data) {
    final normalized = data.map(
      (key, value) => MapEntry(key, value?.toString() ?? ''),
    );

    final type = normalized['type'] ?? normalized['notificationType'] ?? '';
    final examId = normalized['examId'];
    final classId = normalized['classId'];
    final homeworkId = normalized['homeworkId'];

    final intent = switch (type) {
      'new_exam' => NotificationIntent.newExam,
      'class_reminder' => NotificationIntent.classReminder,
      'homework' => NotificationIntent.homework,
      _ => NotificationIntent.unknown,
    };

    final fallbackPath = switch (intent) {
      NotificationIntent.newExam when examId != null && examId.isNotEmpty =>
        '/exam/$examId',
      NotificationIntent.classReminder
          when classId != null && classId.isNotEmpty =>
        '/class_schedule?classId=$classId',
      NotificationIntent.homework
          when homeworkId != null && homeworkId.isNotEmpty =>
        '/homeworks?homeworkId=$homeworkId',
      NotificationIntent.newExam => '/exams',
      NotificationIntent.classReminder => '/class_schedule',
      NotificationIntent.homework => '/homeworks',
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
        if (classId != null && classId.isNotEmpty) 'classId': classId,
        if (homeworkId != null && homeworkId.isNotEmpty)
          'homeworkId': homeworkId,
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

  Future<void> initialize() async {
    if (_initialized) return;
    _initialized = true;
  }

  /// Flushes pending payload when router is ready.
  void tryHandlePending(GoRouter router) {
    final payload = _pendingPayload;
    if (payload == null) return;

    final destination = resolveDestination(payload);
    _pendingPayload = null;
    router.go(destination);
    AppLogger.log.i('FCM navigation handled: $destination');
  }

  String resolveDestination(NotificationNavigationPayload payload) {
    final path = payload.routePath;
    const allowedPrefixes = <String>[
      '/exam/',
      '/exams',
      '/class_schedule',
      '/homeworks',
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

    if (payload.intent == NotificationIntent.classReminder &&
        !path.startsWith('/class_schedule')) {
      return '/class_schedule';
    }

    if (payload.intent == NotificationIntent.homework &&
        !path.startsWith('/homeworks')) {
      return '/homeworks';
    }

    return path;
  }
}
