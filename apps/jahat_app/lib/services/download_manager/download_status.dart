/// The status of a download.
enum DownloadStatus {
  /// The download is queued.
  queued,

  /// The download is in progress.
  downloading,

  /// The download is complete.
  completed,

  /// The download has failed.
  failed,

  /// The download is paused.
  paused,

  /// The download is canceled.
  canceled;

  /// Whether the download is complete.
  bool get isCompleted {
    switch (this) {
      case DownloadStatus.queued:
        return false;
      case DownloadStatus.downloading:
        return false;
      case DownloadStatus.paused:
        return false;
      case DownloadStatus.completed:
        return true;
      case DownloadStatus.failed:
        return true;

      case DownloadStatus.canceled:
        return true;
    }
  }
}
