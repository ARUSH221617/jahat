import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/utils/toast.dart';

/// A service that protects application screens against screenshots and screen recordings.
class ScreenGuardService {
  static final ScreenGuardService _instance = ScreenGuardService._();

  /// Singleton instance of [ScreenGuardService].
  static ScreenGuardService get instance => _instance;

  ScreenGuardService._();

  static const MethodChannel _channel = MethodChannel('jahat/screen_guard');

  bool _enabled = false;
  bool _initialized = false;
  bool _handlerAttached = false;

  /// Custom callback invoked when a screenshot event is detected.
  void Function()? onScreenshot;

  /// Custom callback invoked when screen recording starts or stops.
  void Function(bool active)? onScreenRecording;

  /// Whether screen guard protection is currently active.
  bool get isEnabled => _enabled;

  /// Whether the service has been initialized.
  bool get isInitialized => _initialized;

  /// Initializes the service and attaches method channel callbacks.
  ///
  /// If [autoEnable] is `true`, enables screen protection.
  /// If [autoEnable] is `false`, explicitly calls [disable] to clear any
  /// platform-level protection flags (e.g. FLAG_SECURE) set during launch.
  Future<void> initialize({bool autoEnable = true}) async {
    if (_initialized) return;
    _initialized = true;

    _attachHandler();

    if (autoEnable) {
      await enable();
    } else {
      await disable();
    }
  }

  /// For testing only: resets internal state.
  @visibleForTesting
  void resetForTesting() {
    _initialized = false;
    _enabled = false;
    onScreenshot = null;
    onScreenRecording = null;
  }

  void _attachHandler() {
    if (_handlerAttached) return;
    _handlerAttached = true;

    _channel.setMethodCallHandler((MethodCall call) async {
      switch (call.method) {
        case 'onScreenshot':
          AppLogger.log.w('ScreenGuard: Screenshot attempt detected.');
          if (onScreenshot != null) {
            onScreenshot?.call();
          } else if (_enabled) {
            unawaited(
              AppNotifier.showToast(
                'عکس‌برداری و ضبط صفحه از محتوای این بخش مجاز نیست.',
                type: NoticeType.warning,
              ),
            );
          }
          break;
        case 'onScreenRecording':
          final isActive = call.arguments == true;
          AppLogger.log.w(
            'ScreenGuard: Screen recording event: active=$isActive',
          );
          if (onScreenRecording != null) {
            onScreenRecording?.call(isActive);
          } else if (isActive && _enabled) {
            unawaited(
              AppNotifier.showToast(
                'ضبط ویدیو از محتوای این بخش مجاز نیست.',
                type: NoticeType.warning,
              ),
            );
          }
          break;
      }
    });
  }

  /// Enables screenshot and screen recording protection.
  Future<void> enable() async {
    _attachHandler();
    try {
      await _channel.invokeMethod<void>('enable');
      _enabled = true;
      AppLogger.log.i('ScreenGuard: Protection enabled.');
    } on MissingPluginException {
      // Platform does not support native screen guard (e.g. Web or Linux).
      _enabled = false;
    } catch (e, st) {
      _enabled = false;
      AppLogger.log.w(
        'ScreenGuard: Failed to enable screen protection: $e',
        error: e,
        stackTrace: st,
      );
      rethrow;
    }
  }

  /// Disables screenshot and screen recording protection.
  Future<void> disable() async {
    try {
      await _channel.invokeMethod<void>('disable');
      _enabled = false;
      AppLogger.log.i('ScreenGuard: Protection disabled.');
    } on MissingPluginException {
      _enabled = false;
    } catch (e, st) {
      AppLogger.log.w(
        'ScreenGuard: Failed to disable screen protection: $e',
        error: e,
        stackTrace: st,
      );
      rethrow;
    }
  }

  /// Enables or disables protection dynamically.
  Future<void> set({required bool enabled}) => enabled ? enable() : disable();
}

/// Riverpod provider for accessing [ScreenGuardService].
final screenGuardServiceProvider = Provider<ScreenGuardService>((ref) {
  return ScreenGuardService.instance;
});
