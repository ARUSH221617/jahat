import 'package:flutter/material.dart';

/// A utility class for showing various types of toasts and snackbars.
class Toast {
  static const Duration _defaultDuration = Duration(seconds: 3);

  // SnackBar Types
  /// Shows a success snackbar.
  static void showSuccess(
    BuildContext context,
    String message, {
    Duration duration = _defaultDuration,
  }) {
    _showMaterialSnackBar(
      context,
      message,
      icon: Icons.check_circle,
      backgroundColor: Colors.green.shade700,
      duration: duration,
    );
  }

  /// Shows an error snackbar.
  static void showError(
    BuildContext context,
    String message, {
    Duration duration = _defaultDuration,
  }) {
    _showMaterialSnackBar(
      context,
      message,
      icon: Icons.error_outline,
      backgroundColor: Colors.red.shade700,
      duration: duration,
    );
  }

  /// Shows an info snackbar.
  static void showInfo(
    BuildContext context,
    String message, {
    Duration duration = _defaultDuration,
  }) {
    _showMaterialSnackBar(
      context,
      message,
      icon: Icons.info_outline,
      backgroundColor: Colors.blue.shade700,
      duration: duration,
    );
  }

  // Interactive SnackBar
  static void showActionSnackBar(
    BuildContext context,
    String message, {
    required String actionLabel,
    required VoidCallback onAction,
    Duration duration = _defaultDuration,
    IconData icon = Icons.notification_important,
  }) {
    final snackBar = SnackBar(
      backgroundColor: Colors.purple.shade700,
      content: _buildSnackBarContent(icon, message),
      duration: duration,
      action: SnackBarAction(
        label: actionLabel,
        textColor: Colors.white,
        onPressed: () {
          ScaffoldMessenger.of(context).hideCurrentSnackBar();
          onAction();
        },
      ),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
      ),
    );
    _showSnackBar(context, snackBar);
  }

  // Material Banner Implementation
  static void showBanner(
    BuildContext context,
    String message, {
    String? actionLabel,
    VoidCallback? onAction,
    Duration duration = _defaultDuration,
  }) {
    final banner = MaterialBanner(
      content: Text(message),
      backgroundColor: Colors.amber.shade100,
      leading: const Icon(Icons.warning_amber_rounded, color: Colors.black87),
      actions: [
        if (actionLabel != null && onAction != null)
          TextButton(
            child: Text(actionLabel),
            onPressed: () {
              ScaffoldMessenger.of(context).hideCurrentMaterialBanner();
              onAction();
            },
          ),
      ],
    );

    ScaffoldMessenger.of(context)
      ..hideCurrentMaterialBanner()
      ..showMaterialBanner(banner);

    if (duration != Duration.zero) {
      Future.delayed(duration, () {
        if (context.mounted) {
          ScaffoldMessenger.of(context).hideCurrentMaterialBanner();
        }
      });
    }
  }

  // Dialog Implementations
  static void showConfirmDialog(
    BuildContext context, {
    required String title,
    required String content,
    String confirmText = 'OK',
    String cancelText = 'Cancel',
    required VoidCallback onConfirm,
    Color? primaryColor,
  }) {
    final color = primaryColor ?? Theme.of(context).primaryColor;

    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(content),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(cancelText, style: TextStyle(color: color)),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              onConfirm();
            },
            child: Text(confirmText, style: TextStyle(color: color)),
          ),
        ],
      ),
    );
  }

  // Persistent Bottom Sheet Implementation
  static PersistentBottomSheetController showPersistentSheet(
    BuildContext context, {
    required Widget content,
    Color backgroundColor = Colors.white,
    double elevation = 4.0,
    bool showDragHandle = true,
    bool isDismissible = true,
    ShapeBorder? shape,
  }) {
    final bottomSheet = Scaffold.of(context).showBottomSheet(
      (BuildContext context) => Container(
        decoration: ShapeDecoration(
          color: backgroundColor,
          shape: shape ??
              const RoundedRectangleBorder(
                borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
              ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (showDragHandle)
              Container(
                margin: const EdgeInsets.only(top: 12, bottom: 8),
                height: 4,
                width: 40,
                decoration: BoxDecoration(
                  color: Colors.grey[400],
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                child: content,
              ),
            ),
          ],
        ),
      ),
      backgroundColor: Colors.transparent,
      elevation: elevation,
      enableDrag: isDismissible,
    );

    return bottomSheet;
  }

  // Modal Bottom Sheet Implementation
  static Future<T?> showModalSheet<T>({
    required BuildContext context,
    required WidgetBuilder builder,
    Color backgroundColor = Colors.white,
    bool isDismissible = true,
    bool enableDrag = true,
    bool isScrollControlled = false,
    ShapeBorder? shape,
    bool useSafeArea = true,
  }) {
    return showModalBottomSheet<T>(
      context: context,
      isScrollControlled: isScrollControlled,
      isDismissible: isDismissible,
      enableDrag: enableDrag,
      backgroundColor: backgroundColor,
      shape: shape ??
          const RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
          ),
      builder: (context) => SafeArea(
        top: false,
        child: Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.of(context).viewInsets.bottom,
          ),
          child: Builder(builder: builder),
        ),
      ),
      useSafeArea: useSafeArea,
    );
  }

  // Base SnackBar Implementation
  static void _showMaterialSnackBar(
    BuildContext context,
    String message, {
    required IconData icon,
    required Color backgroundColor,
    Duration duration = _defaultDuration,
  }) {
    final snackBar = SnackBar(
      backgroundColor: backgroundColor,
      content: _buildSnackBarContent(icon, message),
      duration: duration,
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
      ),
    );
    _showSnackBar(context, snackBar);
  }

  static Widget _buildSnackBarContent(IconData icon, String message) {
    return Row(
      children: [
        Icon(icon, color: Colors.white),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            message,
            style: const TextStyle(color: Colors.white),
          ),
        ),
      ],
    );
  }

  static void _showSnackBar(BuildContext context, SnackBar snackBar) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(snackBar);
  }
}
