import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/config/theme/mood_presets.dart';

/// Scoped widget that overrides the [JahatMood] for its widget subtree.
/// Automatically applies the corresponding [JahatMoodTheme] via [Theme.of(context)].
class MoodScope extends ConsumerStatefulWidget {
  final JahatMood mood;
  final Widget child;

  const MoodScope({
    super.key,
    required this.mood,
    required this.child,
  });

  @override
  ConsumerState<MoodScope> createState() => _MoodScopeState();
}

class _MoodScopeState extends ConsumerState<MoodScope> {
  StateController<JahatMood?>? _notifier;
  JahatMood? _previousOverride;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _notifier = ref.read(moodOverrideProvider.notifier);
      _previousOverride = ref.read(moodOverrideProvider);
      _notifier?.state = widget.mood;
    });
  }

  @override
  void didUpdateWidget(covariant MoodScope oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.mood != widget.mood) {
      _notifier?.state = widget.mood;
    }
  }

  @override
  void dispose() {
    final notifier = _notifier;
    final previous = _previousOverride;
    if (notifier != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        try {
          notifier.state = previous;
        } catch (_) {}
      });
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final moodTheme = switch (widget.mood) {
      JahatMood.study => isDark ? moodStudyDark : moodStudyLight,
      JahatMood.arena => isDark ? moodArenaDark : moodArenaLight,
      JahatMood.world => isDark ? moodWorldDark : moodWorldLight,
    };

    final currentTheme = Theme.of(context);

    // Provide the theme extension down the widget tree with smooth lerp
    return Theme(
      data: currentTheme.copyWith(
        extensions: [
          moodTheme,
        ],
      ),
      child: widget.child,
    );
  }
}
