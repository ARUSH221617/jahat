import 'package:flutter/foundation.dart';

@immutable
class MediaAssetModel {
  final String id;
  final String filename;
  final String storageKey;
  final String? url;
  final String mimeType;
  final int sizeBytes;
  final String status;
  final int? durationSec;
  final String? hlsPlaylistUrl;
  final DateTime createdAt;

  const MediaAssetModel({
    required this.id,
    required this.filename,
    required this.storageKey,
    this.url,
    required this.mimeType,
    required this.sizeBytes,
    this.status = 'READY',
    this.durationSec,
    this.hlsPlaylistUrl,
    required this.createdAt,
  });

  factory MediaAssetModel.fromJson(Map<String, dynamic> json) {
    return MediaAssetModel(
      id: json['id']?.toString() ?? '',
      filename: json['filename']?.toString() ?? '',
      storageKey: json['storageKey']?.toString() ?? '',
      url: json['url']?.toString(),
      mimeType: json['mimeType']?.toString() ?? 'application/octet-stream',
      sizeBytes: (json['sizeBytes'] is num)
          ? (json['sizeBytes'] as num).toInt()
          : 0,
      status: json['status']?.toString() ?? 'READY',
      durationSec: (json['durationSec'] is num)
          ? (json['durationSec'] as num).toInt()
          : null,
      hlsPlaylistUrl: json['hlsPlaylistUrl']?.toString(),
      createdAt: json['createdAt'] != null
          ? (DateTime.tryParse(json['createdAt'].toString()) ?? DateTime.now())
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'filename': filename,
      'storageKey': storageKey,
      if (url != null) 'url': url,
      'mimeType': mimeType,
      'sizeBytes': sizeBytes,
      'status': status,
      if (durationSec != null) 'durationSec': durationSec,
      if (hlsPlaylistUrl != null) 'hlsPlaylistUrl': hlsPlaylistUrl,
      'createdAt': createdAt.toIso8601String(),
    };
  }
}
