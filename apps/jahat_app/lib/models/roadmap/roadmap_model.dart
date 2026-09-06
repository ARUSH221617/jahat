import 'package:flutter/foundation.dart';
import 'roadmap_node_model.dart';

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
    final nodes = rawNodes
        .map((n) => RoadmapNode.fromJson(n as Map<String, dynamic>))
        .toList()
      ..sort((a, b) => a.order.compareTo(b.order));

    return RoadmapDetail(
      id: json['id']?.toString() ?? '',
      courseId: json['courseId']?.toString() ?? '',
      title: json['title'] ?? '',
      description: json['description'],
      isPublished: json['isPublished'] ?? false,
      canvasConfig: json['canvasConfig'] is Map<String, dynamic>
          ? json['canvasConfig']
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
}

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

  factory UserRoadmapProgress.fromJson(Map<String, dynamic> json) {
    final rawProgress = json['nodesProgress'] as List<dynamic>? ?? [];
    return UserRoadmapProgress(
      roadmapId: json['roadmapId']?.toString() ?? '',
      status: json['status'] ?? 'IN_PROGRESS',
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

  UserNodeProgress? progressForNode(String nodeId) {
    try {
      return nodesProgress.firstWhere((p) => p.nodeId == nodeId);
    } catch (_) {
      return null;
    }
  }
}
