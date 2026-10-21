import 'package:flutter/foundation.dart';

import 'roadmap_node_model.dart';
export 'node_progress_model.dart';
export 'roadmap_node_model.dart';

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
