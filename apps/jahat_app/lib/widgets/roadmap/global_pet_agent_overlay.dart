import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';

/// Global persistent Pet Agent overlay mounted above the root Navigator in MaterialApp.builder.
///
/// Ensures the interactive Hodhod Pet Agent is always visible everywhere across the entire application,
/// and that ongoing voice conversations and background audio recording persist
/// seamlessly across page navigation without interruption.
///
/// Automatically detects pages with a bottom navigation bar, chat rooms with input bars,
/// and software keyboards, smoothly animating Hodhod so it never overlaps or covers
/// bottom navigation items, chat menus, or input areas.
class GlobalPetAgentOverlay extends StatelessWidget {
  const GlobalPetAgentOverlay({super.key});

  @override
  Widget build(BuildContext context) {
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
    // 1. Inside a specific chat room:
    // Features a bottom input bar (height ~56-64px), an attachment menu button on the left,
    // and a scroll-to-bottom FAB at bottom 68. Hodhod smoothly moves up to 132.0
    // so it never covers the input area, attachment menu, or scroll button!
    if (route.startsWith('/chat/') ||
        route.startsWith('/chat-room') ||
        (route.startsWith('/chat') && route.length > '/chat'.length)) {
      return 132.0;
    }

    // 2. Screens without bottom navigation bar and without input bar (e.g. video player, exam arena)
    if (route.startsWith('/player') ||
        route.startsWith('/interactive-player') ||
        route.startsWith('/exam/') ||
        route.startsWith('/exam-') ||
        route == '/voice-overlay' ||
        route == '/' ||
        route == '/login') {
      return 24.0;
    }

    // 3. All main hub screens with bottom navigation bar (CurvedNavigationBar height ~65-75px):
    // /dashboard, /roadmap, /learn, /chat (list), /gamification, /profile, /settings, /exams, etc.
    return 96.0;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final currentRoute = ref.watch(currentRoutePathProvider);
    final authState = ref.watch(authStateProvider);

    // Never show global pet overlay on welcome, login, or when unauthenticated,
    // nor on standalone OS background overlay page or the mascot sanctuary page.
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

    // Respond smoothly to soft keyboard when typing in text fields
    final double keyboardHeight = MediaQuery.of(context).viewInsets.bottom;
    final double bottomOffset = baseBottomOffset + keyboardHeight;

    return RoadmapPetAgent(bottom: bottomOffset, left: 16);
  }
}
