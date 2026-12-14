import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest_all.dart' as tz;
import 'package:timezone/timezone.dart' as tz;
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/services/logger/logger.dart';

// Global instance of FlutterLocalNotificationsPlugin
final FlutterLocalNotificationsPlugin flutterLocalNotificationsPlugin =
    FlutterLocalNotificationsPlugin();

/// A service for handling notifications.
class NotificationService {
  static final NotificationService _instance = NotificationService._internal();

  /// Returns the singleton instance of [NotificationService].
  factory NotificationService() => _instance;
  NotificationService._internal();

  final FlutterLocalNotificationsPlugin _notifications =
      flutterLocalNotificationsPlugin;

  /// Optional callback invoked when a notification is tapped by the user.
  void Function(String? payload)? onNotificationTapped;

  /// Initializes the notification service.
  Future<void> initialize() async {
    // Initialize timezone
    tz.initializeTimeZones();
    tz.setLocalLocation(tz.getLocation('Asia/Tehran'));

    // Android settings
    const AndroidInitializationSettings androidSettings =
        AndroidInitializationSettings('ic_launcher');

    const windowsSettings = WindowsInitializationSettings(
      appName: 'ALC',
      appUserModelId: 'ir.arush.alc',
      guid: '061f1ed3-c0fb-4183-80df-0b8b31bbd143',
    );

    // iOS settings
    const DarwinInitializationSettings iosSettings =
        DarwinInitializationSettings(
          requestSoundPermission: true,
          requestBadgePermission: true,
          requestAlertPermission: true,
        );

    // Initialize
    const InitializationSettings initSettings = InitializationSettings(
      android: androidSettings,
      iOS: iosSettings,
      windows: windowsSettings,
    );

    await _notifications.initialize(
      initSettings,
      onDidReceiveNotificationResponse: (NotificationResponse response) {
        // Handle notification tap
        AppLogger.log.i('Notification tapped: ${response.payload}');
        onNotificationTapped?.call(response.payload);
      },
    );

    // Request permissions
    if (!kIsWeb && Platform.isIOS) {
      await _notifications
          .resolvePlatformSpecificImplementation<
            IOSFlutterLocalNotificationsPlugin
          >()
          ?.requestPermissions(alert: true, badge: true, sound: true);
    }

    if (!kIsWeb && Platform.isAndroid) {
      final androidPlugin = _notifications
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      await androidPlugin?.requestNotificationsPermission();
    }

    AppLogger.log.i('Notification service initialized');
  }

  /// Shows a notification.
  Future<void> showNotification({
    required String title,
    required String body,
    String? payload,
  }) async {
    const AndroidNotificationDetails androidDetails =
        AndroidNotificationDetails(
          'alc_channel',
          'ALC Notifications',
          channelDescription: 'اعلان‌های برنامه',
          importance: Importance.high,
          priority: Priority.high,
          icon: 'ic_launcher',
          color: Color(
            0xFF1976D2,
          ), // Optional: tint color for the icon (your blue)
          largeIcon: DrawableResourceAndroidBitmap(
            'ic_launcher',
          ), // Optional: shows app icon
        );

    const WindowsNotificationDetails windowsDetails =
        WindowsNotificationDetails();

    const DarwinNotificationDetails iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentBadge: true,
      presentSound: true,
    );

    const NotificationDetails details = NotificationDetails(
      android: androidDetails,
      iOS: iosDetails,
      windows: windowsDetails,
    );

    await _notifications.show(
      DateTime.now().millisecondsSinceEpoch.remainder(100000),
      title,
      body,
      details,
      payload: payload,
    );
  }

  /// Schedules a notification.
  Future<void> scheduleNotification({
    required String title,
    required String body,
    required DateTime scheduledDate,
    String? payload,
  }) async {
    const AndroidNotificationDetails androidDetails =
        AndroidNotificationDetails(
          'scheduled_channel',
          'Scheduled Notifications',
          channelDescription: 'اعلان‌های زمان‌بندی شده',
          importance: Importance.high,
          priority: Priority.high,
          icon: 'ic_launcher',
          color: Color(0xFF1976D2), // Optional: your blue color
          largeIcon: DrawableResourceAndroidBitmap('ic_launcher'), // Optional
        );

    const DarwinNotificationDetails iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentBadge: true,
      presentSound: true,
    );

    const NotificationDetails details = NotificationDetails(
      android: androidDetails,
      iOS: iosDetails,
    );

    await _notifications.zonedSchedule(
      DateTime.now().millisecondsSinceEpoch.remainder(100000),
      title,
      body,
      tz.TZDateTime.from(scheduledDate, tz.local),
      details,
      androidScheduleMode: AndroidScheduleMode.exactAllowWhileIdle,
      payload: payload,
    );
  }

  /// Cancels a notification with the given [id].
  Future<void> cancelNotification(int id) async {
    await _notifications.cancel(id);
  }

  /// Cancels all notifications.
  Future<void> cancelAllNotifications() async {
    await _notifications.cancelAll();
  }
}

/// A provider for the [NotificationService].
final notificationServiceProvider = Provider<NotificationService>((ref) {
  return NotificationService();
});
