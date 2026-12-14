import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart' show Color;

import 'roadmap_node_model.dart';
export 'node_progress_model.dart';
export 'roadmap_node_model.dart';

/// Maximum allowed ambient tint opacity for roadmap backgrounds.
const double _kMaxBiomeTintOpacity = 0.14;

/// Parses a hex color string (`#RGB`, `#RRGGBB`, or `#AARRGGBB`) safely.
Color? _parseBiomeTintHex(dynamic raw) {
  if (raw is! String) return null;
  var hex = raw.trim();
  if (hex.isEmpty) return null;
  if (hex.startsWith('#')) {
    hex = hex.substring(1);
  } else if (hex.startsWith('0x') || hex.startsWith('0X')) {
    hex = hex.substring(2);
  }
  if (hex.length == 3) {
    hex = '${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}';
  }
  if (hex.length == 6) {
    hex = 'FF$hex';
  }
  if (hex.length != 8) return null;
  final value = int.tryParse(hex, radix: 16);
  if (value == null) return null;
  return Color(value);
}

String? _nonEmptyTrimmed(dynamic raw) {
  if (raw is! String) return null;
  final trimmed = raw.trim();
  return trimmed.isEmpty ? null : trimmed;
}

/// Immutable representation of a single biome background asset variant
/// (course default or per-chapter override) from `Roadmap.canvasConfig.background`.
@immutable
class BiomeBackgroundVariant {
  final String? source;
  final String? presetKey;
  final String? svgUrl;
  final String? rasterUrl;
  final String? darkSvgUrl;
  final String? darkRasterUrl;
  final Color? tintColor;
  final double? tintOpacity;
  final String? prompt;
  final double? validationScore;
  final int? version;

  const BiomeBackgroundVariant({
    this.source,
    this.presetKey,
    this.svgUrl,
    this.rasterUrl,
    this.darkSvgUrl,
    this.darkRasterUrl,
    this.tintColor,
    this.tintOpacity,
    this.prompt,
    this.validationScore,
    this.version,
  });

  factory BiomeBackgroundVariant.fromJson(Map<String, dynamic> json) {
    final rawOpacity = json['tintOpacity'];
    final double? parsedOpacity = rawOpacity is num
        ? rawOpacity.toDouble().clamp(0.0, _kMaxBiomeTintOpacity)
        : null;

    return BiomeBackgroundVariant(
      source: _nonEmptyTrimmed(json['source']),
      presetKey: _nonEmptyTrimmed(json['presetKey']),
      svgUrl: _nonEmptyTrimmed(json['svgUrl']),
      rasterUrl: _nonEmptyTrimmed(json['rasterUrl']),
      darkSvgUrl: _nonEmptyTrimmed(json['darkSvgUrl']),
      darkRasterUrl: _nonEmptyTrimmed(json['darkRasterUrl']),
      tintColor: _parseBiomeTintHex(json['tintColor']),
      tintOpacity: parsedOpacity,
      prompt: _nonEmptyTrimmed(json['prompt']),
      validationScore: json['validationScore'] is num
          ? (json['validationScore'] as num).toDouble()
          : null,
      version: json['version'] is num ? (json['version'] as num).toInt() : null,
    );
  }

  /// Resolves the raster WebP URL for the current theme brightness.
  /// Returns [darkRasterUrl] when [isDark] is true and non-empty,
  /// otherwise falls back to [rasterUrl].
  String? resolveUrl({required bool isDark}) {
    if (isDark) {
      final dark = _nonEmptyTrimmed(darkRasterUrl);
      if (dark != null) return dark;
    }
    return _nonEmptyTrimmed(rasterUrl);
  }

  Map<String, dynamic> toJson() {
    String? tintHex;
    if (tintColor != null) {
      final rgb = tintColor!.toARGB32() & 0x00FFFFFF;
      tintHex = '#${rgb.toRadixString(16).padLeft(6, '0').toUpperCase()}';
    }
    return {
      if (source != null) 'source': source,
      if (presetKey != null) 'presetKey': presetKey,
      if (svgUrl != null) 'svgUrl': svgUrl,
      if (rasterUrl != null) 'rasterUrl': rasterUrl,
      if (darkSvgUrl != null) 'darkSvgUrl': darkSvgUrl,
      if (darkRasterUrl != null) 'darkRasterUrl': darkRasterUrl,
      'tintColor': ?tintHex,
      if (tintOpacity != null)
        'tintOpacity': tintOpacity!.clamp(0.0, _kMaxBiomeTintOpacity),
      if (prompt != null) 'prompt': prompt,
      if (validationScore != null) 'validationScore': validationScore,
      if (version != null) 'version': version,
    };
  }
}

/// Parsed `canvasConfig.background` structure with course default and
/// optional per-chapter biome background overrides.
@immutable
class RoadmapBackgroundConfig {
  final String? source;
  final BiomeBackgroundVariant? defaultConfig;
  final Map<String, BiomeBackgroundVariant> chapters;

  const RoadmapBackgroundConfig({
    this.source,
    this.defaultConfig,
    this.chapters = const {},
  });

  static RoadmapBackgroundConfig? fromCanvasConfig(
    Map<String, dynamic>? canvasConfig,
  ) {
    final raw = canvasConfig?['background'];
    if (raw is! Map) return null;
    final map = Map<String, dynamic>.from(raw);
    return RoadmapBackgroundConfig.fromJson(map);
  }

  factory RoadmapBackgroundConfig.fromJson(Map<String, dynamic> json) {
    BiomeBackgroundVariant? defaultVariant;
    final rawDefault = json['default'];
    if (rawDefault is Map) {
      defaultVariant = BiomeBackgroundVariant.fromJson(
        Map<String, dynamic>.from(rawDefault),
      );
    }

    final parsedChapters = <String, BiomeBackgroundVariant>{};
    final rawChapters = json['chapters'];
    if (rawChapters is Map) {
      for (final entry in rawChapters.entries) {
        final key = entry.key.toString().trim();
        final value = entry.value;
        if (key.isEmpty || value is! Map) continue;
        parsedChapters[key] = BiomeBackgroundVariant.fromJson(
          Map<String, dynamic>.from(value),
        );
      }
    }

    return RoadmapBackgroundConfig(
      source: _nonEmptyTrimmed(json['source']),
      defaultConfig: defaultVariant,
      chapters: Map.unmodifiable(parsedChapters),
    );
  }

  /// Returns the chapter override if present, otherwise [defaultConfig].
  BiomeBackgroundVariant? resolveForChapter(String? chapterId) {
    if (chapterId != null && chapterId.isNotEmpty) {
      final override = chapters[chapterId];
      if (override != null) return override;
    }
    return defaultConfig;
  }

  Map<String, dynamic> toJson() {
    return {
      if (source != null) 'source': source,
      if (defaultConfig != null) 'default': defaultConfig!.toJson(),
      if (chapters.isNotEmpty)
        'chapters': chapters.map((k, v) => MapEntry(k, v.toJson())),
    };
  }
}

/// Model representing a full course roadmap with its ordered canvas nodes.
@immutable
class RoadmapDetail {
  final String id;
  final String courseId;
  final String title;
  final String? description;
  final bool isPublished;
  final Map<String, dynamic>? canvasConfig;
  final List<RoadmapNode> nodes;

  const RoadmapDetail({
    required this.id,
    required this.courseId,
    required this.title,
    this.description,
    this.isPublished = false,
    this.canvasConfig,
    this.nodes = const [],
  });

  factory RoadmapDetail.fromJson(Map<String, dynamic> json) {
    final rawNodes = json['nodes'] as List<dynamic>? ?? [];
    final nodes =
        rawNodes
            .map((n) => RoadmapNode.fromJson(n as Map<String, dynamic>))
            .toList()
          ..sort((a, b) => a.order.compareTo(b.order));

    return RoadmapDetail(
      id: json['id']?.toString() ?? '',
      courseId: json['courseId']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString(),
      isPublished: json['isPublished'] is bool
          ? json['isPublished'] as bool
          : false,
      canvasConfig: json['canvasConfig'] is Map<String, dynamic>
          ? json['canvasConfig'] as Map<String, dynamic>
          : null,
      nodes: nodes,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'courseId': courseId,
      'title': title,
      if (description != null) 'description': description,
      'isPublished': isPublished,
      if (canvasConfig != null) 'canvasConfig': canvasConfig,
      'nodes': nodes.map((n) => n.toJson()).toList(),
    };
  }

  RoadmapDetail copyWith({
    String? id,
    String? courseId,
    String? title,
    String? description,
    bool? isPublished,
    Map<String, dynamic>? canvasConfig,
    List<RoadmapNode>? nodes,
  }) {
    return RoadmapDetail(
      id: id ?? this.id,
      courseId: courseId ?? this.courseId,
      title: title ?? this.title,
      description: description ?? this.description,
      isPublished: isPublished ?? this.isPublished,
      canvasConfig: canvasConfig ?? this.canvasConfig,
      nodes: nodes ?? this.nodes,
    );
  }

  RoadmapBackgroundConfig? get backgroundConfig =>
      RoadmapBackgroundConfig.fromCanvasConfig(canvasConfig);

  int completedNodesCount(UserRoadmapProgress? progress) {
    if (progress == null) return 0;
    return progress.completedNodesCount;
  }

  double completionPercent(UserRoadmapProgress? progress) {
    if (progress == null || nodes.isEmpty) return 0.0;
    return (completedNodesCount(progress) / nodes.length).clamp(0.0, 1.0);
  }

  bool isCompleted(UserRoadmapProgress? progress) {
    if (progress == null || nodes.isEmpty) return false;
    return completedNodesCount(progress) >= nodes.length;
  }
}

/// Backward compatibility and standard naming alias
typedef RoadmapModel = RoadmapDetail;

/// Model representing user progress across an entire course roadmap.
@immutable
class UserRoadmapProgress {
  final String roadmapId;
  final String status;
  final int currentOrder;
  final List<UserNodeProgress> nodesProgress;

  const UserRoadmapProgress({
    required this.roadmapId,
    this.status = 'IN_PROGRESS',
    this.currentOrder = 1,
    this.nodesProgress = const [],
  });

  int get completedNodesCount => nodesProgress
      .where((p) => p.status == NodeProgressStatus.completed)
      .length;

  double completionPercent(int totalNodes) =>
      totalNodes > 0 ? (completedNodesCount / totalNodes) : 0.0;

  bool get isCompleted =>
      status.toUpperCase() == 'COMPLETED' ||
      (nodesProgress.isNotEmpty &&
          nodesProgress.every((p) => p.status == NodeProgressStatus.completed));

  factory UserRoadmapProgress.fromJson(Map<String, dynamic> json) {
    final rawProgress = json['nodesProgress'] as List<dynamic>? ?? [];
    return UserRoadmapProgress(
      roadmapId: json['roadmapId']?.toString() ?? '',
      status: json['status']?.toString() ?? 'IN_PROGRESS',
      currentOrder: (json['currentOrder'] is num)
          ? (json['currentOrder'] as num).toInt()
          : 1,
      nodesProgress: rawProgress
          .map((p) => UserNodeProgress.fromJson(p as Map<String, dynamic>))
          .toList(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'roadmapId': roadmapId,
      'status': status,
      'currentOrder': currentOrder,
      'nodesProgress': nodesProgress.map((p) => p.toJson()).toList(),
    };
  }

  UserRoadmapProgress copyWith({
    String? roadmapId,
    String? status,
    int? currentOrder,
    List<UserNodeProgress>? nodesProgress,
  }) {
    return UserRoadmapProgress(
      roadmapId: roadmapId ?? this.roadmapId,
      status: status ?? this.status,
      currentOrder: currentOrder ?? this.currentOrder,
      nodesProgress: nodesProgress ?? this.nodesProgress,
    );
  }

  UserNodeProgress? progressForNode(String nodeId) {
    try {
      return nodesProgress.firstWhere((p) => p.nodeId == nodeId);
    } catch (_) {
      return null;
    }
  }
}

/// Backward compatibility and standard naming alias
typedef RoadmapProgressModel = UserRoadmapProgress;
