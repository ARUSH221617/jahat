import 'dart:convert';

import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/services/logger/logger.dart';

/// A provider that streams the logs from the log file.
final logsProvider = StreamProvider.autoDispose((ref) async* {
  final file = await AppLogger.getLogsPath();
  final stream = file.openRead().transform(utf8.decoder);
  await for (final line in stream) {
    yield line;
  }
});
