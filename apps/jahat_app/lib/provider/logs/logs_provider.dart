import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/services/logger/app_log_buffer.dart';
import 'package:jahat/services/logger/logger.dart';

final logsProvider = Provider<AppLogBuffer>((ref) => AppLogger.diagnostics);
