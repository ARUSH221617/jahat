import 'dart:async';

import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';

class MascotControllerState {
  final MascotState currentState;
  final String? activeBubble;
  final MascotDockPosition dockPosition;

  const MascotControllerState({
    required this.currentState,
    this.activeBubble,
    this.dockPosition = MascotDockPosition.dockCorner,
  });

  MascotControllerState copyWith({
    MascotState? currentState,
    String? activeBubble,
    bool clearBubble = false,
    MascotDockPosition? dockPosition,
  }) {
    return MascotControllerState(
      currentState: currentState ?? this.currentState,
      activeBubble: clearBubble ? null : (activeBubble ?? this.activeBubble),
      dockPosition: dockPosition ?? this.dockPosition,
    );
  }
}

class MascotController extends AppNotifier<MascotControllerState> {
  final List<MascotState> _queue = [];
  Timer? _autoExitTimer;
  Timer? _bubbleTimer;

  @override
  MascotControllerState build() {
    try {
      ref.onDispose(() {
        _autoExitTimer?.cancel();
        _bubbleTimer?.cancel();
      });
    } catch (_) {}
    return const MascotControllerState(currentState: MascotState.idle);
  }

  /// Reacts to an incoming state transition following §4.4 conflict rules.
  void react(
    MascotState next, {
    String? speechText,
    Duration? autoExitDuration,
  }) {
    final current = state.currentState;

    // If incoming state is lower priority than current (higher priority number)
    if (!next.hasHigherPriorityThan(current) && next != current) {
      if (next.isQueueable && _queue.length < 2) {
        _queue.add(next);
      }
      return;
    }

    _autoExitTimer?.cancel();
    _applyState(
      next,
      speechText: speechText,
      autoExitDuration: autoExitDuration,
    );
  }

  void setDockPosition(MascotDockPosition position) {
    if (state.dockPosition != position) {
      state = state.copyWith(dockPosition: position);
    }
  }

  /// Wakes the mascot from sleeping/idle state upon "جهت بیدار" trigger.
  void wakeUpFromVoice({String text = 'بیدارم رفیق! بگو گوش می‌دم...'}) {
    react(
      MascotState.greeting,
      speechText: text,
      autoExitDuration: const Duration(seconds: 4),
    );
  }

  void speak(String text, {Duration duration = const Duration(seconds: 4)}) {
    _bubbleTimer?.cancel();
    state = state.copyWith(activeBubble: text);
    _bubbleTimer = Timer(duration, () {
      state = state.copyWith(clearBubble: true);
    });
  }

  void dismissBubble() {
    _bubbleTimer?.cancel();
    state = state.copyWith(clearBubble: true);
  }

  /// Force-resets mascot to idle, clearing bubble, queue and auto-exit timers.
  /// Used when pet voice assist is cancelled so Hodhod returns to default pose.
  void resetToIdle() {
    _autoExitTimer?.cancel();
    _bubbleTimer?.cancel();
    _queue.clear();
    state = MascotControllerState(
      currentState: MascotState.idle,
      activeBubble: null,
      dockPosition: state.dockPosition,
    );
  }

  void onAnimationComplete() {
    _autoExitTimer?.cancel();
    if (_queue.isNotEmpty) {
      final next = _queue.removeAt(0);
      _applyState(next);
    } else {
      state = state.copyWith(currentState: MascotState.idle);
    }
  }

  void _applyState(
    MascotState next, {
    String? speechText,
    Duration? autoExitDuration,
  }) {
    state = state.copyWith(currentState: next, activeBubble: speechText);

    if (speechText != null) {
      _bubbleTimer?.cancel();
      _bubbleTimer = Timer(const Duration(seconds: 4), () {
        state = state.copyWith(clearBubble: true);
      });
    }

    // Auto exit timer if not looping
    if (!next.isLooping) {
      final exitDuration = autoExitDuration ?? _defaultDurationFor(next);
      _autoExitTimer = Timer(exitDuration, onAnimationComplete);
    }
  }

  Duration _defaultDurationFor(MascotState s) {
    return switch (s) {
      MascotState.evolving => const Duration(seconds: 5),
      MascotState.defeated => const Duration(milliseconds: 2500),
      MascotState.celebrating => const Duration(milliseconds: 3500),
      MascotState.hurt => const Duration(milliseconds: 1200),
      MascotState.worried => const Duration(milliseconds: 1500),
      MascotState.excited => const Duration(milliseconds: 2000),
      MascotState.happy => const Duration(milliseconds: 1500),
      MascotState.greeting => const Duration(seconds: 2),
      _ => const Duration(seconds: 2),
    };
  }

  void dispose() {
    _autoExitTimer?.cancel();
    _bubbleTimer?.cancel();
  }
}
