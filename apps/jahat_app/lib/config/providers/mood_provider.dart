import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

/// Tracks the current active route path for mood derivation.
final currentRoutePathProvider = StateProvider<String>((ref) => '/');

/// Route-derived default mood provider according to §2.4.
final routeMoodProvider = Provider<JahatMood>((ref) {
  final path = ref.watch(currentRoutePathProvider);

  if (path.startsWith('/player') ||
      path.startsWith('/exam/boss') ||
      path.startsWith('/exam/final')) {
    return JahatMood.arena;
  }

  if (path.startsWith('/exam/result')) {
    return JahatMood.study;
  }

  if (path.startsWith('/pet') ||
      path.startsWith('/gamification') ||
      path.startsWith('/skill-tree') ||
      path.startsWith('/leaderboard')) {
    return JahatMood.world;
  }

  if (path.startsWith('/remedial') ||
      path.startsWith('/chat') ||
      path.startsWith('/roadmap')) {
    return JahatMood.study;
  }

  return JahatMood.study;
});

/// Explicit override provider — e.g. level-up or boss dialogs inside study routes.
final moodOverrideProvider = StateProvider<JahatMood?>((ref) => null);

/// Resolves the currently active mood.
final activeMoodProvider = Provider<JahatMood>((ref) {
  return ref.watch(moodOverrideProvider) ?? ref.watch(routeMoodProvider);
});
