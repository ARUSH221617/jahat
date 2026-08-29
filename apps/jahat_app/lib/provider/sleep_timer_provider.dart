import 'dart:async';
import 'dart:io';

import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A notifier that manages a sleep timer.
class SleepTimerNotifier extends StateNotifier<Duration?> {
  /// Creates a [SleepTimerNotifier].
  SleepTimerNotifier() : super(null);

  Timer? _timer;

  /// Sets a sleep timer for the given [duration].
  void setSleepTimer(Duration duration) {
    state = duration;

    _timer = Timer(duration, () {
      //! This can be a reason  for app termination in iOS AppStore
      exit(0);
    });
  }

  /// Cancels the sleep timer.
  void cancelSleepTimer() {
    state = null;
    _timer?.cancel();
  }
}

/// A provider for the [SleepTimerNotifier].
final sleepTimerProvider = StateNotifierProvider<SleepTimerNotifier, Duration?>(
  (ref) => SleepTimerNotifier(),
);
