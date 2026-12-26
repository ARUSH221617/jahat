import 'dart:convert';

import 'package:jahat/services/logger/logger.dart';

import 'app_log_buffer.dart';

class StartupAuditService {
  final Map<String, Stopwatch> _phaseTimers = {};

  void phaseStarted(String phase, {Map<String, Object?> context = const {}}) {
    _phaseTimers[phase] = Stopwatch()..start();
    _logEvent(status: 'started', phase: phase, context: context);
  }

  void phasePassed(String phase, {Map<String, Object?> context = const {}}) {
    final stopwatch = _phaseTimers.remove(phase);
    stopwatch?.stop();

    _logEvent(
      status: 'passed',
      phase: phase,
      durationMs: stopwatch?.elapsedMilliseconds,
      context: context,
    );
  }

  Future<void> phaseFailed(
    String phase, {
    required Object error,
    StackTrace? stackTrace,
    String reasonCode = 'startup_phase_failed',
    Map<String, Object?> context = const {},
  }) async {
    final stopwatch = _phaseTimers.remove(phase);
    stopwatch?.stop();

    final payload = {
      'event': 'startup_phase',
      'status': 'failed',
      'phase': phase,
      'reason_code': reasonCode,
      'error_type': error.runtimeType.toString(),
      if (stopwatch != null) 'duration_ms': stopwatch.elapsedMilliseconds,
      if (context.isNotEmpty) 'context': context,
      'ts': DateTime.now().toIso8601String(),
    };

    AppLogger.diagnostics.record(
      AppLogSource.startup,
      '$phase failed (${error.runtimeType})',
      level: AppLogLevel.error,
    );
    await AppLogger.reportError(
      Exception('Startup phase failed ($phase): ${error.runtimeType}'),
      stackTrace,
      jsonEncode(payload),
    );
  }

  void _logEvent({
    required String status,
    required String phase,
    int? durationMs,
    Map<String, Object?> context = const {},
  }) {
    final duration = durationMs == null ? '' : ' (${durationMs}ms)';
    AppLogger.diagnostics.record(
      AppLogSource.startup,
      '$phase $status$duration',
    );
    final payload = {
      'event': 'startup_phase',
      'status': status,
      'phase': phase,
      'duration_ms': ?durationMs,
      if (context.isNotEmpty) 'context': context,
      'ts': DateTime.now().toIso8601String(),
    };

    AppLogger.log.i(jsonEncode(payload));
  }
}
