import 'dart:async';
import 'dart:io';
import 'dart:isolate';

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:logger/logger.dart';
import 'package:path/path.dart';
import 'package:path_provider/path_provider.dart';
import 'package:jahat/utils/platform.dart';

import 'app_log_buffer.dart';
import 'crash_reporter.dart';

/// A logger for the application.
class AppLogger {
  static final diagnostics = AppLogBuffer();
  static final crashReporter = CrashReporter();

  /// The logger instance.
  static Logger? _log;

  /// The log file.
  static File? logFile;

  /// Initializes the logger.
  static void initialize(bool verbose) {
    _log = Logger(
      level: kDebugMode || (verbose && kReleaseMode) ? Level.all : Level.info,
    );
  }

  static Logger get log {
    return _log ??= Logger(level: kDebugMode ? Level.all : Level.info);
  }

  static R? runZoned<R>(R Function() body) {
    return runZonedGuarded<R>(
      () {
        WidgetsFlutterBinding.ensureInitialized();

        FlutterError.onError = (details) {
          _reportUnhandled('flutter', details.exception, details.stack);
        };

        PlatformDispatcher.instance.onError = (error, stackTrace) {
          _reportUnhandled('platform', error, stackTrace);
          return true;
        };

        if (!kIsWeb) {
          Isolate.current.addErrorListener(
            RawReceivePort((pair) {
              final isolateError = pair as List<dynamic>;
              final rawStack = isolateError.last;
              final stack = rawStack is StackTrace
                  ? rawStack
                  : (rawStack != null
                        ? StackTrace.fromString(rawStack.toString())
                        : null);
              _reportUnhandled(
                'isolate',
                RemoteError(isolateError.first.toString(), rawStack.toString()),
                stack,
              );
            }).sendPort,
          );
        }

        if (!kIsWeb) {
          getLogsPath().then((value) => logFile = value);
        }

        return body();
      },
      (error, stackTrace) {
        _reportUnhandled('zone', error, stackTrace);
      },
    );
  }

  static void _reportUnhandled(
    String source,
    Object error,
    StackTrace? stackTrace,
  ) {
    unawaited(
      crashReporter.capture(source, error, stackTrace).catchError((Object _) {
        log.w('Could not store local crash report.');
      }),
    );
    unawaited(reportError(error, stackTrace));
  }

  static Future<File> getLogsPath() async {
    if (kIsWeb) {
      // For web, return a dummy file since file system access isn't available
      // In reality, web doesn't support direct file system access
      return File('.alc_logs');
    }

    String dir;

    if (kIsLinux) {
      final fallbackDir = (await getApplicationDocumentsDirectory()).path;
      dir = resolveLinuxLogsDirectory(
        Platform.environment,
        fallbackDirectory: fallbackDir,
      );
    } else if (kIsAndroid) {
      dir = (await getExternalStorageDirectory())?.path ?? '';
    } else if (kIsMacOS) {
      dir = join((await getLibraryDirectory()).path, 'Logs');
    } else {
      // Fallback for Windows and iOS (if not overridden above) or other platforms
      // Note: iOS usually uses Documents or Library/Caches. getApplicationDocumentsDirectory is safe default.
      dir = (await getApplicationDocumentsDirectory()).path;
    }

    // Ensure dir is not empty
    if (dir.isEmpty) {
      // Fallback if platform specific method failed or returned null
      dir = (await getApplicationDocumentsDirectory()).path;
    }

    final file = File(join(dir, '.alc_logs'));
    if (!await file.exists()) {
      await file.create(recursive: true);
    }
    return file;
  }

  static Future<void> reportError(
    dynamic error, [
    StackTrace? stackTrace,
    message = '',
  ]) async {
    diagnostics.record(
      AppLogSource.runtime,
      'Reported ${error.runtimeType}',
      level: AppLogLevel.error,
    );
    log.e(message, error: error, stackTrace: stackTrace);

    if (kReleaseMode && !kIsWeb) {
      // Only write to log file if not on web
      if (logFile != null) {
        await logFile!.writeAsString(
          '[${DateTime.now()}]---------------------\n'
          '$error\n$stackTrace\n'
          '----------------------------------------\n',
          mode: FileMode.writeOnlyAppend,
        );
      }
    }
  }

  @visibleForTesting
  static String resolveLinuxLogsDirectory(
    Map<String, String> environment, {
    required String fallbackDirectory,
  }) {
    // path_provider seems does not support XDG_STATE_HOME,
    // which is the specification to store application logs on Linux.
    // See https://specifications.freedesktop.org/basedir-spec/basedir-spec-latest.html
    // Checked on 2025: path_provider still does not support XDG_STATE_HOME.
    final xdgStateHomeRaw = environment['XDG_STATE_HOME']?.trim() ?? '';
    if (xdgStateHomeRaw.isNotEmpty && isAbsolute(xdgStateHomeRaw)) {
      return join(xdgStateHomeRaw, 'alc');
    }

    final homeRaw = environment['HOME']?.trim() ?? '';
    if (homeRaw.isNotEmpty && isAbsolute(homeRaw)) {
      return join(homeRaw, '.local', 'state', 'alc');
    }

    return absolute(fallbackDirectory);
  }
}

base class AppLoggerProviderObserver extends ProviderObserver {
  const AppLoggerProviderObserver();

  @override
  void providerDidFail(
    ProviderObserverContext context,
    Object error,
    StackTrace stackTrace,
  ) {
    AppLogger.reportError(error, stackTrace);
  }
}
