import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:win32/win32.dart' as win32;

import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';

/// Full-screen transparent overlay presenting ONLY the Pet Agent's bottom voice area
/// when wake-word "جهت بیدار" is detected while the app is closed or running in background.
///
/// Dismissing this overlay minimizes or exits the application, ensuring the main app
/// remains closed and is never opened or navigated into.
class PetVoiceOverlayPage extends ConsumerWidget {
  const PetVoiceOverlayPage({super.key});

  /// Minimizes or closes app back to background without showing normal app screens.
  static void dismissAndReturnToBackground(BuildContext context) {
    if (context.canPop()) {
      context.pop();
    }

    if (!kIsWeb && Platform.isAndroid) {
      SystemNavigator.pop();
    } else if (!kIsWeb && Platform.isWindows) {
      try {
        final hwnd = win32.GetForegroundWindow();
        if (!hwnd.isNull) {
          win32.ShowWindow(hwnd, win32.SW_MINIMIZE);
        }
      } catch (_) {}
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      backgroundColor: Colors.black.withValues(alpha: 0.35),
      body: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => dismissAndReturnToBackground(context),
        child: Stack(
          children: [
            // Safe area dismiss button at top-left
            SafeArea(
              child: Align(
                alignment: Alignment.topLeft,
                child: Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: IconButton.filled(
                    style: IconButton.styleFrom(
                      backgroundColor: Colors.black54,
                      foregroundColor: Colors.white,
                    ),
                    icon: const Icon(Icons.close_rounded, size: 22),
                    tooltip: 'بستن',
                    onPressed: () => dismissAndReturnToBackground(context),
                  ),
                ),
              ),
            ),

            // Exact bottom voice area of Pet Agent
            GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () {}, // absorb taps inside bottom voice area
              child: RoadmapPetAgent(
                bottom: 24,
                left: 16,
                autoStartVoice: true,
                isStandaloneOverlay: true,
                onDismiss: () => dismissAndReturnToBackground(context),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
