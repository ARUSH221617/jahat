import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

/// Tracks the current active route path for mood derivation.
class CurrentRoutePathNotifier extends Notifier<String> {
  @override
  String build() => '/';

  @override
  set state(String value) => super.state = value;
}

final currentRoutePathProvider =
    NotifierProvider<CurrentRoutePathNotifier, String>(
      CurrentRoutePathNotifier.new,
    );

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
class MoodOverrideNotifier extends Notifier<JahatMood?> {
  @override
  JahatMood? build() => null;

  @override
  set state(JahatMood? value) => super.state = value;
}

final moodOverrideProvider = NotifierProvider<MoodOverrideNotifier, JahatMood?>(
  MoodOverrideNotifier.new,
);

/// Resolves the currently active mood.
final activeMoodProvider = Provider<JahatMood>((ref) {
  return ref.watch(moodOverrideProvider) ?? ref.watch(routeMoodProvider);
});
