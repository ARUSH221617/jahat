import 'dart:async' show unawaited;

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:fluttertoast/fluttertoast.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme.dart' as theme_provider;

/// The type of notice to display.
enum NoticeType {
  /// A success notice.
  success,

  /// An error notice.
  error,

  /// An info notice.
  info,

  /// A warning notice.
  warning,
}

/// The kind of dialog to display.
enum DialogKind {
  /// A success dialog.
  success,

  /// An error dialog.
  error,

  /// An info dialog.
  info,

  /// A warning dialog.
  warning,

  /// A quiz dialog.
  quiz,
}

/// A utility class for showing various types of notifications.
class AppNotifier {
  AppNotifier._();

  static final FlutterLocalNotificationsPlugin _localNotifications =
      FlutterLocalNotificationsPlugin();

  // --------- TOASTS (In-App) ---------

  /// Simple toast with Material 3 styling
  static Future<void> showToast(
    String message, {
    NoticeType type = NoticeType.info,
    ToastGravity gravity = ToastGravity.BOTTOM,
    Toast? length,
  }) async {
    final color = _getColorForNotice(type);
    await Fluttertoast.cancel();
    await Fluttertoast.showToast(
      msg: message,
      gravity: gravity,
      toastLength: length ?? Toast.LENGTH_SHORT,
      backgroundColor: color.backgroundColor,
      textColor: color.textColor,
      fontSize: 14,
    );
  }

  /// Material 3 styled fancy toast
  static Future<void> showToastFancy(
    BuildContext context, {
    required String message,
    NoticeType type = NoticeType.info,
    ToastGravity gravity = ToastGravity.BOTTOM,
    Duration duration = const Duration(seconds: 3),
    VoidCallback? onTap,
  }) async {
    final fToast = FToast();
    fToast.init(context);
    final colors = _getColorForNotice(type);
    final icon = _getIconForNotice(type);

    // Add haptic feedback for important notices
    if (type == NoticeType.error || type == NoticeType.warning) {
      unawaited(HapticFeedback.lightImpact());
    }

    fToast.showToast(
      gravity: gravity,
      toastDuration: duration,
      child: _M3ToastCard(
        backgroundColor: colors.backgroundColor,
        containerColor: colors.containerColor,
        icon: icon,
        text: message,
        onTap: onTap,
      ),
    );
  }

  // --------- SNACKBARS (Material 3) ---------

  /// Material 3 styled snackbar
  static void showSnackBar(
    BuildContext context, {
    required String message,
    NoticeType type = NoticeType.info,
    Duration duration = const Duration(seconds: 4),
    String? actionLabel,
    VoidCallback? onAction,
  }) {
    final colors = _getColorForNotice(type);
    final icon = _getIconForNotice(type);

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            Icon(icon, color: colors.textColor, size: 20),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                message,
                style: TextStyle(
                  color: colors.textColor,
                  fontSize: 14,
                  fontFamily: 'IRANSans',
                ),
              ),
            ),
          ],
        ),
        backgroundColor: colors.backgroundColor,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        margin: const EdgeInsets.all(16),
        action: actionLabel != null
            ? SnackBarAction(
                label: actionLabel,
                textColor: colors.actionColor,
                onPressed: onAction ?? () {},
              )
            : null,
        duration: duration,
      ),
    );
  }

  // --------- DIALOGS (Material 3) ---------

  /// Material 3 styled dialog
  static Future<bool?> showTypedDialog(
    BuildContext context, {
    required DialogKind type,
    String? title,
    required String message,
    String confirmText = 'تأیید',
    String cancelText = 'انصراف',
    bool showCancel = false,
    bool barrierDismissible = true,
    bool destructive = false,
  }) {
    final colors = _getDialogColors(type);
    final icon = _getDialogIcon(type);
    final effectiveTitle = title ?? _getDefaultTitle(type);

    return showDialog<bool>(
      context: context,
      barrierDismissible: barrierDismissible,
      builder: (ctx) {
        return AlertDialog(
          backgroundColor: theme_provider.M3Theme.surface,
          surfaceTintColor: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          title: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: colors.containerColor,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(icon, color: colors.iconColor, size: 24),
              ),
              const SizedBox(width: 12),
              Flexible(
                child: Text(
                  effectiveTitle,
                  style: TextStyle(
                    color: theme_provider.M3Theme.onSurface,
                    fontSize: 20,
                    fontWeight: FontWeight.w500,
                    fontFamily: 'IRANYekan',
                  ),
                ),
              ),
            ],
          ),
          content: Text(
            message,
            style: TextStyle(
              color: theme_provider.M3Theme.onSurface,
              fontSize: 14,
              fontFamily: 'IRANSans',
            ),
          ),
          actionsPadding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
          actions: [
            if (showCancel)
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(false),
                style: TextButton.styleFrom(
                  foregroundColor: theme_provider.M3Theme.onSurface,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 8,
                  ),
                ),
                child: Text(
                  cancelText,
                  style: const TextStyle(fontFamily: 'IRANSans'),
                ),
              ),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              style: FilledButton.styleFrom(
                backgroundColor: destructive
                    ? theme_provider.M3Theme.error
                    : colors.iconColor,
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
              ),
              child: Text(
                confirmText,
                style: const TextStyle(fontFamily: 'IRANSans'),
              ),
            ),
          ],
        );
      },
    );
  }

  /// Material 3 styled quiz dialog
  static Future<int?> showQuizDialog(
    BuildContext context, {
    required String title,
    required String question,
    required List<String> options,
    int? initialSelected,
    bool barrierDismissible = true,
    String confirmText = 'ارسال',
    String cancelText = 'انصراف',
  }) {
    int? selected = initialSelected;

    return showDialog<int?>(
      context: context,
      barrierDismissible: barrierDismissible,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setState) {
            return AlertDialog(
              backgroundColor: theme_provider.M3Theme.surface,
              surfaceTintColor: Colors.transparent,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(20),
              ),
              title: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: theme_provider.M3Theme.warningContainer,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Icon(
                      Icons.quiz_outlined,
                      color: theme_provider.M3Theme.warning,
                      size: 24,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Flexible(
                    child: Text(
                      title,
                      style: TextStyle(
                        color: theme_provider.M3Theme.onSurface,
                        fontSize: 20,
                        fontWeight: FontWeight.w500,
                        fontFamily: 'IRANYekan',
                      ),
                    ),
                  ),
                ],
              ),
              content: SingleChildScrollView(
                child: RadioGroup<int>(
                  groupValue: selected,
                  onChanged: (v) => setState(() => selected = v),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        question,
                        style: const TextStyle(
                          fontSize: 14,
                          fontFamily: 'IRANSans',
                        ),
                      ),
                      const SizedBox(height: 16),
                      ...List.generate(options.length, (i) {
                        final isSelected = selected == i;
                        return Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          decoration: BoxDecoration(
                            color: isSelected
                                ? theme_provider.M3Theme.primaryContainer
                                : theme_provider
                                      .M3Theme
                                      .surfaceContainerHighest,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: isSelected
                                  ? theme_provider.M3Theme.primary
                                  : theme_provider.M3Theme.outlineVariant,
                              width: isSelected ? 2 : 1,
                            ),
                          ),
                          child: ListTile(
                            contentPadding: const EdgeInsets.symmetric(
                              horizontal: 16,
                              vertical: 8,
                            ),
                            title: Text(
                              options[i],
                              style: TextStyle(
                                fontSize: 14,
                                fontFamily: 'IRANSans',
                                color: isSelected
                                    ? theme_provider.M3Theme.primary
                                    : theme_provider.M3Theme.onSurface,
                              ),
                            ),
                            leading: Radio<int>(
                              value: i,
                              activeColor: theme_provider.M3Theme.primary,
                            ),
                            onTap: () => setState(() => selected = i),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        );
                      }),
                    ],
                  ),
                ),
              ),
              actionsPadding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(ctx).pop(null),
                  style: TextButton.styleFrom(
                    foregroundColor: theme_provider.M3Theme.onSurface,
                  ),
                  child: Text(
                    cancelText,
                    style: const TextStyle(fontFamily: 'IRANSans'),
                  ),
                ),
                FilledButton(
                  onPressed: selected == null
                      ? null
                      : () => Navigator.of(ctx).pop(selected),
                  style: FilledButton.styleFrom(
                    backgroundColor: theme_provider.M3Theme.primary,
                  ),
                  child: Text(
                    confirmText,
                    style: const TextStyle(fontFamily: 'IRANSans'),
                  ),
                ),
              ],
            );
          },
        );
      },
    );
  }

  // --------- LOCAL NOTIFICATIONS ---------

  /// Show local notification
  static Future<void> showLocalNotification({
    required String title,
    required String body,
    NoticeType type = NoticeType.info,
    String? payload,
  }) async {
    _getColorForNotice(type);

    const AndroidNotificationDetails androidDetails =
        AndroidNotificationDetails(
          'app_notifications',
          'اعلان‌های برنامه',
          channelDescription: 'اعلان‌های مهم برنامه',
          importance: Importance.high,
          priority: Priority.high,
          icon: 'ic_launcher',
          playSound: true,
          enableVibration: true,
        );

    const DarwinNotificationDetails iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentBadge: true,
      presentSound: true,
    );

    const NotificationDetails platformDetails = NotificationDetails(
      android: androidDetails,
      iOS: iosDetails,
    );

    await _localNotifications.show(
      DateTime.now().millisecondsSinceEpoch.remainder(100000),
      title,
      body,
      platformDetails,
      payload: payload,
    );
  }

  // --------- PRIVATE HELPERS ---------

  static ({
    Color backgroundColor,
    Color containerColor,
    Color textColor,
    Color actionColor,
  })
  _getColorForNotice(NoticeType type) {
    switch (type) {
      case NoticeType.success:
        return (
          backgroundColor: theme_provider.M3Theme.success,
          containerColor: theme_provider.M3Theme.successContainer,
          textColor: Colors.white,
          actionColor: theme_provider.M3Theme.successContainer,
        );
      case NoticeType.error:
        return (
          backgroundColor: theme_provider.M3Theme.error,
          containerColor: theme_provider.M3Theme.errorContainer,
          textColor: Colors.white,
          actionColor: theme_provider.M3Theme.errorContainer,
        );
      case NoticeType.info:
        return (
          backgroundColor: theme_provider.M3Theme.info,
          containerColor: theme_provider.M3Theme.infoContainer,
          textColor: Colors.white,
          actionColor: theme_provider.M3Theme.infoContainer,
        );
      case NoticeType.warning:
        return (
          backgroundColor: theme_provider.M3Theme.warning,
          containerColor: theme_provider.M3Theme.warningContainer,
          textColor: Colors.black87,
          actionColor: Colors.black87,
        );
    }
  }

  static ({Color iconColor, Color containerColor}) _getDialogColors(
    DialogKind type,
  ) {
    switch (type) {
      case DialogKind.success:
        return (
          iconColor: theme_provider.M3Theme.success,
          containerColor: theme_provider.M3Theme.successContainer,
        );
      case DialogKind.error:
        return (
          iconColor: theme_provider.M3Theme.error,
          containerColor: theme_provider.M3Theme.errorContainer,
        );
      case DialogKind.info:
        return (
          iconColor: theme_provider.M3Theme.primary,
          containerColor: theme_provider.M3Theme.primaryContainer,
        );
      case DialogKind.warning:
        return (
          iconColor: theme_provider.M3Theme.warning,
          containerColor: theme_provider.M3Theme.warningContainer,
        );
      case DialogKind.quiz:
        return (
          iconColor: theme_provider.M3Theme.warning,
          containerColor: theme_provider.M3Theme.warningContainer,
        );
    }
  }

  static IconData _getIconForNotice(NoticeType type) {
    switch (type) {
      case NoticeType.success:
        return Icons.check_circle_outline;
      case NoticeType.error:
        return Icons.error_outline;
      case NoticeType.info:
        return Icons.info_outline;
      case NoticeType.warning:
        return Icons.warning_amber_outlined;
    }
  }

  static IconData _getDialogIcon(DialogKind type) {
    switch (type) {
      case DialogKind.success:
        return Icons.check_circle_outline;
      case DialogKind.error:
        return Icons.error_outline;
      case DialogKind.info:
        return Icons.info_outline;
      case DialogKind.warning:
        return Icons.warning_amber_outlined;
      case DialogKind.quiz:
        return Icons.quiz_outlined;
    }
  }

  static String _getDefaultTitle(DialogKind type) {
    switch (type) {
      case DialogKind.success:
        return 'موفقیت';
      case DialogKind.error:
        return 'خطا';
      case DialogKind.info:
        return 'اطلاعات';
      case DialogKind.warning:
        return 'هشدار';
      case DialogKind.quiz:
        return 'سؤال';
    }
  }
}

// Material 3 Toast Card Widget
class _M3ToastCard extends StatelessWidget {
  const _M3ToastCard({
    required this.backgroundColor,
    required this.containerColor,
    required this.icon,
    required this.text,
    this.onTap,
  });

  final Color backgroundColor;
  final Color containerColor;
  final IconData icon;
  final String text;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: BoxDecoration(
            color: backgroundColor,
            borderRadius: BorderRadius.circular(12),
            boxShadow: [
              BoxShadow(
                blurRadius: 8,
                color: Colors.black.withValues(alpha: 0.1),
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: containerColor.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Icon(icon, color: Colors.white, size: 20),
              ),
              const SizedBox(width: 12),
              Flexible(
                child: Text(
                  text,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 14,
                    fontFamily: 'IRANSans',
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// Provider for easy access
final appNotifierProvider = Provider<AppNotifier>((ref) {
  return AppNotifier._();
});
