import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:jahat/services/download_manager/download_request.dart';
import 'package:jahat/services/download_manager/download_status.dart';

/// Represents a download task.
class DownloadTask {
  /// The download request.
  final DownloadRequest request;

  /// The status of the download.
  ValueNotifier<DownloadStatus> status = ValueNotifier(DownloadStatus.queued);

  /// The progress of the download.
  ValueNotifier<double> progress = ValueNotifier(0);

  /// Creates a [DownloadTask].
  DownloadTask(
    this.request,
  );

  /// Returns a [Future] that completes when the download is complete.
  Future<DownloadStatus> whenDownloadComplete(
      {Duration timeout = const Duration(hours: 2)}) async {
    var completer = Completer<DownloadStatus>();

    if (status.value.isCompleted) {
      completer.complete(status.value);
    }

    void listener() {
      if (status.value.isCompleted) {
        completer.complete(status.value);
        status.removeListener(listener);
      }
    }

    status.addListener(listener);

    return completer.future.timeout(timeout);
  }
}
