import 'dart:io' show Platform;

import 'package:win32/win32.dart' as win32;

void minimizeForegroundWindow() {
  if (!Platform.isWindows) return;
  try {
    final hwnd = win32.GetForegroundWindow();
    if (!hwnd.isNull) {
      win32.ShowWindow(hwnd, win32.SW_MINIMIZE);
    }
  } catch (_) {}
}
