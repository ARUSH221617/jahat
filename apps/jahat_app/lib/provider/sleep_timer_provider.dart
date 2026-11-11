import 'dart:async';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';

/// A notifier that manages a sleep timer.
class SleepTimerNotifier extends AppNotifier<Duration?> {
  Timer? _timer;

  @override
  Duration? build() => null;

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
final sleepTimerProvider = NotifierProvider<SleepTimerNotifier, Duration?>(
  SleepTimerNotifier.new,
);
