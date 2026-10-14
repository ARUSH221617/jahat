import 'dart:convert';
import 'package:flutter/foundation.dart';

/// Represents a video stream quality/resolution option (e.g. 1080p, 720p, Auto).
@immutable
class VideoQuality {
  final String label; // e.g. "خودکار", "1080p", "720p", "480p", "360p"
  final String url;
  final String? resolution; // e.g. "1920x1080"
  final int? width;
  final int? height;
  final int? bitrate; // in bps (e.g. 2500000)
  final bool isAuto;

  const VideoQuality({
    required this.label,
    required this.url,
    this.resolution,
    this.width,
    this.height,
    this.bitrate,
    this.isAuto = false,
  });

  /// Factory constructor for the adaptive / Auto option.
  factory VideoQuality.auto(
    String masterUrl, {
    String label = 'خودکار (پیشنهادی)',
  }) {
    return VideoQuality(
      label: label,
      url: masterUrl,
      isAuto: true,
    );
  }

  /// Persian descriptive details (used in bottom sheet subtitle / badge).
  String get description {
    if (isAuto) {
      return 'تنظیم هوشمند بر اساس سرعت اینترنت شما';
    }
    final parts = <String>[];
    if (resolution != null && resolution!.isNotEmpty) {
      parts.add(resolution!);
    } else if (height != null) {
      parts.add('${height}p');
    }
    if (bitrate != null && bitrate! > 0) {
      if (bitrate! >= 1000000) {
        parts.add('${(bitrate! / 1000000).toStringAsFixed(1)} مگابیت');
      } else {
        parts.add('${(bitrate! / 1000).round()} کیلوبیت');
      }
    }
    if (height != null) {
      if (height! >= 1080) {
        parts.add('Full HD');
      } else if (height! >= 720) {
        parts.add('HD');
      } else if (height! >= 480) {
        parts.add('SD');
      }
    }
    return parts.isNotEmpty ? parts.join(' • ') : 'کیفیت استاندارد';
  }

  /// Badge text for concise display (e.g. "FHD", "HD", "SD", "خودکار").
  String get badgeText {
    if (isAuto) return 'خودکار';
    if (height != null) {
      if (height! >= 1080) return 'FHD';
      if (height! >= 720) return 'HD';
      if (height! >= 480) return 'SD';
      return '${height}p';
    }
    if (label.contains('1080')) return 'FHD';
    if (label.contains('720')) return 'HD';
    if (label.contains('480')) return 'SD';
    return label;
  }

  /// Parses an HLS master playlist text (#EXT-X-STREAM-INF) to discover all variant streams.
  static List<VideoQuality> parseHlsMasterPlaylist(
    String playlistContent,
    String masterUrl,
  ) {
    if (!playlistContent.contains('#EXT-X-STREAM-INF')) {
      return [VideoQuality.auto(masterUrl, label: 'کیفیت اصلی (پیش‌فرض)')];
    }

    final qualities = <VideoQuality>[];
    final lines = LineSplitter.split(playlistContent).toList();
    final masterUri = Uri.tryParse(masterUrl);

    for (int i = 0; i < lines.length - 1; i++) {
      final line = lines[i].trim();
      if (line.startsWith('#EXT-X-STREAM-INF')) {
        final nextLine = lines[i + 1].trim();
        if (nextLine.isNotEmpty && !nextLine.startsWith('#')) {
          // Extract BANDWIDTH
          int? bandwidth;
          final bwMatch = RegExp(r'BANDWIDTH=(\d+)').firstMatch(line);
          if (bwMatch != null) {
            bandwidth = int.tryParse(bwMatch.group(1)!);
          }

          // Extract RESOLUTION
          String? resolution;
          int? width;
          int? height;
          final resMatch = RegExp(r'RESOLUTION=(\d+)x(\d+)').firstMatch(line);
          if (resMatch != null) {
            width = int.tryParse(resMatch.group(1)!);
            height = int.tryParse(resMatch.group(2)!);
            resolution = '${width}x$height';
          }

          // Extract NAME attribute if present
          String? name;
          final nameMatch = RegExp(r'NAME="([^"]+)"').firstMatch(line);
          if (nameMatch != null) {
            name = nameMatch.group(1);
          }

          // Resolve variant URL relative to master playlist
          String variantUrl = nextLine;
          if (masterUri != null) {
            variantUrl = masterUri.resolve(nextLine).toString();
          }

          // Determine readable quality label
          String label;
          if (name != null && name.isNotEmpty) {
            label = name;
          } else if (height != null) {
            label = '${height}p';
          } else if (bandwidth != null) {
            label = '${(bandwidth / 1000).round()}k';
          } else {
            label = 'کیفیت ${qualities.length + 1}';
          }

          qualities.add(
            VideoQuality(
              label: label,
              url: variantUrl,
              resolution: resolution,
              width: width,
              height: height,
              bitrate: bandwidth,
              isAuto: false,
            ),
          );
        }
      }
    }

    if (qualities.isEmpty) {
      return [VideoQuality.auto(masterUrl, label: 'کیفیت اصلی (پیش‌فرض)')];
    }

    // Sort descending by height, then bitrate (e.g. 1080p, 720p, 480p, 360p)
    qualities.sort((a, b) {
      final hA = a.height ?? (a.bitrate != null ? a.bitrate! ~/ 1000 : 0);
      final hB = b.height ?? (b.bitrate != null ? b.bitrate! ~/ 1000 : 0);
      return hB.compareTo(hA);
    });

    // Auto option comes first for adaptive streaming
    return [
      VideoQuality.auto(masterUrl),
      ...qualities,
    ];
  }

  /// Generates fallback qualities for standard multi-profile HLS streams
  static List<VideoQuality> generateFallbackQualities(
    String masterUrl, {
    List<String>? knownResolutions,
  }) {
    if (!masterUrl.contains('.m3u8')) {
      return [VideoQuality.auto(masterUrl, label: 'کیفیت اصلی (پیش‌فرض)')];
    }

    final baseUri = Uri.tryParse(masterUrl);
    if (baseUri == null) {
      return [VideoQuality.auto(masterUrl)];
    }

    final resolutions = (knownResolutions != null && knownResolutions.isNotEmpty)
        ? knownResolutions
        : ['1080p', '720p', '480p', '360p'];

    final list = <VideoQuality>[
      VideoQuality.auto(masterUrl),
    ];

    for (final res in resolutions) {
      final cleanRes = res.toLowerCase().trim();
      final variantRelative = masterUrl.endsWith('/master.m3u8')
          ? '$cleanRes/index.m3u8'
          : '$cleanRes.m3u8';
      final variantUrl = baseUri.resolve(variantRelative).toString();

      int? h;
      String? resStr;
      if (cleanRes.contains('1080')) {
        h = 1080;
        resStr = '1920x1080';
      } else if (cleanRes.contains('720')) {
        h = 720;
        resStr = '1280x720';
      } else if (cleanRes.contains('480')) {
        h = 480;
        resStr = '854x480';
      } else if (cleanRes.contains('360')) {
        h = 360;
        resStr = '640x360';
      }

      list.add(
        VideoQuality(
          label: cleanRes.toUpperCase(),
          url: variantUrl,
          resolution: resStr,
          height: h,
          isAuto: false,
        ),
      );
    }

    return list;
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is VideoQuality &&
          runtimeType == other.runtimeType &&
          url == other.url &&
          label == other.label;

  @override
  int get hashCode => url.hashCode ^ label.hashCode;
}
