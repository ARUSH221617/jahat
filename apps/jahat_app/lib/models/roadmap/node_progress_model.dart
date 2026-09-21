import 'package:flutter/foundation.dart';

/// Student progression state on an individual roadmap node.
enum NodeProgressStatus {
  locked('LOCKED'),
  available('AVAILABLE'),
  inProgress('IN_PROGRESS'),
  completed('COMPLETED'),
  failed('FAILED');

  final String value;
  const NodeProgressStatus(this.value);

  static NodeProgressStatus fromString(String? val) {
    return NodeProgressStatus.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => NodeProgressStatus.locked,
    );
  }
}

/// Model representing a student's progress on an individual roadmap node.
@immutable
class NodeProgressModel {
  final String nodeId;
  final String userId;
  final NodeProgressStatus status;
  final double? score;
  final int stars; // 0 to 3 stars
  final int attempts;
  final DateTime? completedAt;

  const NodeProgressModel({
    required this.nodeId,
    this.userId = '',
    required this.status,
    this.score,
    this.stars = 0,
    this.attempts = 0,
    this.completedAt,
  });

  bool get isLocked => status == NodeProgressStatus.locked;
  bool get isAvailable =>
      status == NodeProgressStatus.available ||
      status == NodeProgressStatus.inProgress;
  bool get isCompleted => status == NodeProgressStatus.completed;
  bool get isFailed => status == NodeProgressStatus.failed;

  factory NodeProgressModel.fromJson(Map<String, dynamic> json) {
    return NodeProgressModel(
      nodeId: (json['nodeId'] ?? json['node_id'])?.toString() ?? '',
      userId: (json['userId'] ?? json['user_id'])?.toString() ?? '',
      status: NodeProgressStatus.fromString(
        (json['status'] ?? json['status_str'])?.toString(),
      ),
      score: (json['score'] is num) ? (json['score'] as num).toDouble() : null,
      stars: (json['stars'] is num) ? (json['stars'] as num).toInt() : 0,
      attempts:
          (json['attempts'] is num) ? (json['attempts'] as num).toInt() : 0,
      completedAt: (json['completedAt'] ?? json['completed_at']) != null
          ? DateTime.tryParse(
              (json['completedAt'] ?? json['completed_at']).toString())
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'nodeId': nodeId,
      'userId': userId,
      'status': status.value,
      if (score != null) 'score': score,
      'stars': stars,
      'attempts': attempts,
      if (completedAt != null) 'completedAt': completedAt!.toIso8601String(),
    };
  }

  NodeProgressModel copyWith({
    String? nodeId,
    String? userId,
    NodeProgressStatus? status,
    double? score,
    int? stars,
    int? attempts,
    DateTime? completedAt,
  }) {
    return NodeProgressModel(
      nodeId: nodeId ?? this.nodeId,
      userId: userId ?? this.userId,
      status: status ?? this.status,
      score: score ?? this.score,
      stars: stars ?? this.stars,
      attempts: attempts ?? this.attempts,
      completedAt: completedAt ?? this.completedAt,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NodeProgressModel &&
          runtimeType == other.runtimeType &&
          nodeId == other.nodeId &&
          userId == other.userId &&
          status == other.status &&
          score == other.score &&
          stars == other.stars &&
          attempts == other.attempts &&
          completedAt == other.completedAt;

  @override
  int get hashCode => Object.hash(
        nodeId,
        userId,
        status,
        score,
        stars,
        attempts,
        completedAt,
      );
}

/// Backward-compatibility alias
typedef UserNodeProgress = NodeProgressModel;
