import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/services/logger/logger.dart';

/// Live device network availability. `true` = online.
///
/// Falls back to `true` whenever the platform plugin is unavailable (tests,
/// unsupported desktop targets) so the UI never blocks on a missing channel.
class ConnectivityNotifier extends AppNotifier<bool> {
  StreamSubscription<List<ConnectivityResult>>? _sub;

  @override
  bool build() {
    refOrNull?.onDispose(_stop);
    Future.microtask(_start);
    return true;
  }

  Future<void> _start() async {
    try {
      final connectivity = Connectivity();
      state = _hasLink(await connectivity.checkConnectivity());
      _sub = connectivity.onConnectivityChanged.listen(
        (results) => state = _hasLink(results),
        onError: (Object e) {
          AppLogger.log.w('[Connectivity] stream error: $e');
        },
      );
    } catch (e) {
      AppLogger.log.w('[Connectivity] unavailable, assuming online: $e');
    }
  }

  void _stop() {
    unawaited(_sub?.cancel());
    _sub = null;
  }

  static bool _hasLink(List<ConnectivityResult> results) =>
      results.any((r) => r != ConnectivityResult.none);
}

/// `true` when the device has a network link.
final connectivityProvider = NotifierProvider<ConnectivityNotifier, bool>(
  ConnectivityNotifier.new,
);

