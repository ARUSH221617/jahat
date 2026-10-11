import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter_foreground_task/flutter_foreground_task.dart';

@pragma('vm:entry-point')
void startWakeWordCallback() {
  FlutterForegroundTask.setTaskHandler(WakeWordTaskHandler());
}

/// Foreground task handler keeping background wake word listener alive on Android.
class WakeWordTaskHandler extends TaskHandler {
  // ponytail: background speech recognizer stub, full continuous mic stream in native service
  @override
  Future<void> onStart(DateTime timestamp, TaskStarter starter) async {}

  @override
  void onRepeatEvent(DateTime timestamp) {}

  @override
  Future<void> onDestroy(DateTime timestamp, bool isDestroyed) async {}

  @override
  void onReceiveData(Object data) {
    if (data is Map && data['action'] == 'wake_detected') {
      FlutterForegroundTask.launchApp();
    }
  }

  @override
  void onNotificationButtonPressed(String id) {}

  @override
  void onNotificationPressed() {
    FlutterForegroundTask.launchApp();
  }

  @override
  void onNotificationDismissed() {}
}

/// Helper functions to start/stop the Android foreground service.
class WakeWordBackgroundService {
  WakeWordBackgroundService._();

  static bool get isSupported => !kIsWeb && Platform.isAndroid;

  static Future<void> init() async {
    if (!isSupported) return;

    FlutterForegroundTask.init(
      androidNotificationOptions: AndroidNotificationOptions(
        channelId: 'jahat_wake_channel',
        channelName: 'سرویس صوتی جهت',
        channelDescription: 'آماده‌باش صوتی برای شنیدن «جهت بیدار»',
        channelImportance: NotificationChannelImportance.LOW,
        priority: NotificationPriority.LOW,
      ),
      iosNotificationOptions: const IOSNotificationOptions(
        showNotification: false,
        playSound: false,
      ),
      foregroundTaskOptions: ForegroundTaskOptions(
        eventAction: ForegroundTaskEventAction.repeat(5000),
        autoRunOnBoot: false,
        autoRunOnMyPackageReplaced: false,
        allowWakeLock: true,
        allowWifiLock: false,
      ),
    );
  }

  static Future<bool> start() async {
    if (!isSupported) return false;
    try {
      final isRunning = await FlutterForegroundTask.isRunningService;
      if (isRunning) return true;

      final res = await FlutterForegroundTask.startService(
        serviceId: 256,
        notificationTitle: 'جهت‌یار هوشمند',
        notificationText: 'در حال آماده‌باش برای شنیدن «جهت بیدار»',
        callback: startWakeWordCallback,
      );
      return res is ServiceRequestSuccess;
    } catch (_) {
      return false;
    }
  }

  static Future<bool> stop() async {
    if (!isSupported) return false;
    try {
      final res = await FlutterForegroundTask.stopService();
      return res is ServiceRequestSuccess;
    } catch (_) {
      return false;
    }
  }

  static Future<bool> isRunning() async {
    if (!isSupported) return false;
    try {
      return await FlutterForegroundTask.isRunningService;
    } catch (_) {
      return false;
    }
  }
}
