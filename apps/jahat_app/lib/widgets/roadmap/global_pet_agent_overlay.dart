import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/config/routes/app_routes.dart';
import 'package:jahat/provider/pet_agent_provider.dart';
import 'package:jahat/widgets/ai/tinyasr_download_sheet.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';

/// Global Pet Agent overlay mounted above the root Navigator in MaterialApp.builder.
///
/// In the normal app flow the Pet Agent is NOT rendered. Holding the pet icon in
/// the bottom navigation bar sets [petAgentRevealedProvider] and the live agent
/// appears in place; an active voice conversation/recording keeps it mounted
/// across page navigation until the user fully closes it.
class GlobalPetAgentOverlay extends ConsumerStatefulWidget {
  const GlobalPetAgentOverlay({super.key});

  @override
  ConsumerState<GlobalPetAgentOverlay> createState() =>
      _GlobalPetAgentOverlayState();
}

class _GlobalPetAgentOverlayState extends ConsumerState<GlobalPetAgentOverlay> {
  @override
  Widget build(BuildContext context) {
    // When a revealed/ongoing agent goes back to idle, dismiss the reveal so
    // the normal app flow returns to having no Pet Agent on screen.
    ref.listen<bool>(petAgentProvider.select((s) => s.isVoiceActive), (
      previous,
      next,
    ) {
      if ((previous ?? false) && !next) {
        ref.read(petAgentRevealedProvider.notifier).state = false;
      }
    });

    ref.listen<String?>(
      petAgentProvider.select((s) => s.pendingModelDownloadLang),
      (previous, next) {
        if (next != null && next.isNotEmpty) {
          ref.read(petAgentProvider.notifier).clearPendingModelDownload();
          final navContext = rootNavigatorKey.currentContext;
          if (navContext != null && navContext.mounted) {
            unawaited(
              showTinyAsrDownloadSheet(navContext, suggestedLanguage: next),
            );
          }
        }
      },
    );

    return Overlay(
      initialEntries: [
        OverlayEntry(
          builder: (context) => const Positioned.fill(
            child: Material(
              type: MaterialType.transparency,
              child: _GlobalPetAgentContent(),
            ),
          ),
        ),
      ],
    );
  }
}

class _GlobalPetAgentContent extends ConsumerWidget {
  const _GlobalPetAgentContent();

  /// Calculates the safe vertical resting offset based on the active screen layout:
  /// - Chat rooms with input & attachment bars: 132.0
  /// - Screens with bottom navigation bar (CurvedNavigationBar): 96.0
  /// - Fullscreen & lesson player pages without bottom bar: 24.0
  static double _calculateBaseBottomOffset(String route) {
    if (route.startsWith('/chat/') ||
        route.startsWith('/chat-room') ||
        (route.startsWith('/chat') && route.length > '/chat'.length)) {
      return 132.0;
    }

    if (route.startsWith('/player') ||
        route.startsWith('/interactive-player') ||
        route.startsWith('/exam/') ||
        route.startsWith('/exam-') ||
        route == '/voice-overlay' ||
        route == '/' ||
        route == '/login') {
      return 24.0;
    }

    return 96.0;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final currentRoute = ref.watch(currentRoutePathProvider);
    final authState = ref.watch(authStateProvider);
    final revealed = ref.watch(petAgentRevealedProvider);
    final isVoiceActive = ref.watch(
      petAgentProvider.select((s) => s.isVoiceActive),
    );

    // Hidden in the normal app flow. Only shown while revealed via the bottom
    // navigation pet dock long-press, or while a conversation/recording is live.
    if (!revealed && !isVoiceActive) {
      return const SizedBox.shrink();
    }

    if (!authState.isLoggedIn ||
        currentRoute == '/' ||
        currentRoute == '/login' ||
        currentRoute == '/voice-overlay' ||
        currentRoute == '/gamification' ||
        currentRoute == '/gamification/pet' ||
        currentRoute.isEmpty) {
      return const SizedBox.shrink();
    }

    final double baseBottomOffset = _calculateBaseBottomOffset(currentRoute);
    final double keyboardHeight = MediaQuery.of(context).viewInsets.bottom;
    final double bottomOffset = baseBottomOffset + keyboardHeight;

    return RoadmapPetAgent(bottom: bottomOffset, left: 16);
  }
}
