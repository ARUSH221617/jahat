import 'package:dio/dio.dart';

/// Represents a download request.
class DownloadRequest {
  /// The URL of the file to download.
  final String url;

  /// The path to save the downloaded file.
  final String path;

  /// A token to cancel the download.
  var cancelToken = CancelToken();

  /// Whether to force the download even if the file already exists.
  var forceDownload = false;

  /// Creates a [DownloadRequest].
  DownloadRequest(
    this.url,
    this.path,
  );

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DownloadRequest &&
          runtimeType == other.runtimeType &&
          url == other.url &&
          path == other.path;

  @override
  int get hashCode => url.hashCode ^ path.hashCode;
}
