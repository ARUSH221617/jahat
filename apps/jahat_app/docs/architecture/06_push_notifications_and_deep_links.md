# 06. Push Notifications & Deep Links

This document describes the notification pipeline in `jahat`, covering Firebase Cloud Messaging (FCM), local notifications, background notification handlers, deep link routing, and navigation dispatching.

---

## 1. Notification Subsystem Architecture

```
                  +--------------------------------+
                  |  Firebase Cloud Messaging      |
                  |          (FCM Token)           |
                  +---------------+----------------+
                                  |
                                  v
+---------------------------------+---------------------------------+
|                    NotificationService                            |
|    - Handles Foreground Messages                                  |
|    - Schedules Local Notifications                                |
|    - Registers Android Channels                                   |
+---------------------------------+---------------------------------+
                                  |
                                  v
+---------------------------------+---------------------------------+
|                 PushNotificationRouter                            |
|    - Parses JSON Notification Payload                             |
|    - Maps Notification Type to GoRouter Path                      |
+---------------------------------+---------------------------------+
                                  |
                                  v
+---------------------------------+---------------------------------+
|                   GoRouter Route Dispatch                         |
|     (e.g., Navigate to `/exams/:id` or `/dashboard`)              |
+-------------------------------------------------------------------+
```

---

## 2. Firebase & Local Notification Handling

### Background Handler (`lib/main.dart`)
Must be declared as a top-level function outside any class scope:

```dart
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  AppLogger.log.d("Handling background notification: ${message.messageId}");
}
```

### Foreground Handler (`lib/services/notification_service.dart`)
When the application is in the foreground, FCM messages do not show status bar alerts automatically. `NotificationService` intercepts the payload and triggers a local notification via `flutter_local_notifications`.

---

## 3. Payload Navigation Router (`PushNotificationRouter`)

`PushNotificationRouter` translates data payloads inside push notifications into valid app route paths.

### Route Mapping Matrix

| Notification Type (`type`) | Extra Payload Keys | Target Route Path |
|---|---|---|
| `new_exam` | `exam_id` | `/exams/:exam_id` |
| `class_reminder` | `schedule_id` | `/class-schedule` |
| `homework_assigned` | `homework_id` | `/homeworks` |
| `system_announcement` | — | `/notifications` |
| Unknown / Fallback | — | `/notifications` |

### Guard Mechanism
`PushNotificationRouter` validates every target route path before executing navigation to prevent malicious or malformed push payloads from executing unauthorized deep link transitions.
