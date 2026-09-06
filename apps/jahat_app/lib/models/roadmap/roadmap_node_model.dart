import 'package:flutter/foundation.dart';

/// Enum representing the node type on the visual roadmap canvas.
enum RoadmapNodeType {
  videoLesson('VIDEO_LESSON'),
  readingLesson('READING_LESSON'),
  miniExam('MINI_EXAM'),
  bossBattle('BOSS_BATTLE'),
  finalExam('FINAL_EXAM'),
  consultation('CONSULTATION'),
  task('TASK');

  final String value;
  const RoadmapNodeType(this.value);

  static RoadmapNodeType fromString(String? val) {
    return RoadmapNodeType.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => RoadmapNodeType.videoLesson,
    );
  }
}

/// Condition required to unlock a roadmap node.
enum NodeUnlockType {
  previousCompleted('PREVIOUS_COMPLETED'),
  minScore('MIN_SCORE'),
  starsCount('STARS_COUNT'),
  manualByAdmin('MANUAL_BY_ADMIN');

  final String value;
  const NodeUnlockType(this.value);

  static NodeUnlockType fromString(String? val) {
    return NodeUnlockType.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => NodeUnlockType.previousCompleted,
    );
  }
}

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

/// Model representing a single stepping stone node in a course roadmap.
@immutable
class RoadmapNode {
  final String id;
  final String roadmapId;
  final String? chapterId;
  final String? lessonId;
  final String? examId;
  final String title;
  final String? description;
  final RoadmapNodeType type;
  final int order;
  final double positionX;
  final double positionY;
  final int xpReward;
  final int gemsReward;
  final bool isRequired;
  final NodeUnlockType unlockType;
  final double? unlockScore;
  final String? requiredNodeId;
  final Map<String, dynamic>? config;

  const RoadmapNode({
    required this.id,
    required this.roadmapId,
    this.chapterId,
    this.lessonId,
    this.examId,
    required this.title,
    this.description,
    required this.type,
    required this.order,
    required this.positionX,
    required this.positionY,
    this.xpReward = 50,
    this.gemsReward = 5,
    this.isRequired = true,
    this.unlockType = NodeUnlockType.previousCompleted,
    this.unlockScore,
    this.requiredNodeId,
    this.config,
  });

  factory RoadmapNode.fromJson(Map<String, dynamic> json) {
    return RoadmapNode(
      id: json['id']?.toString() ?? '',
      roadmapId: json['roadmapId']?.toString() ?? '',
      chapterId: json['chapterId']?.toString(),
      lessonId: json['lessonId']?.toString(),
      examId: json['examId']?.toString(),
      title: json['title'] ?? '',
      description: json['description'],
      type: RoadmapNodeType.fromString(json['type']?.toString()),
      order: (json['order'] is num) ? (json['order'] as num).toInt() : 0,
      positionX: (json['positionX'] is num)
          ? (json['positionX'] as num).toDouble()
          : 0.0,
      positionY: (json['positionY'] is num)
          ? (json['positionY'] as num).toDouble()
          : 0.0,
      xpReward:
          (json['xpReward'] is num) ? (json['xpReward'] as num).toInt() : 50,
      gemsReward:
          (json['gemsReward'] is num) ? (json['gemsReward'] as num).toInt() : 5,
      isRequired: json['isRequired'] ?? true,
      unlockType: NodeUnlockType.fromString(json['unlockType']?.toString()),
      unlockScore: (json['unlockScore'] is num)
          ? (json['unlockScore'] as num).toDouble()
          : null,
      requiredNodeId: json['requiredNodeId']?.toString(),
      config: json['config'] is Map<String, dynamic> ? json['config'] : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'roadmapId': roadmapId,
      if (chapterId != null) 'chapterId': chapterId,
      if (lessonId != null) 'lessonId': lessonId,
      if (examId != null) 'examId': examId,
      'title': title,
      if (description != null) 'description': description,
      'type': type.value,
      'order': order,
      'positionX': positionX,
      'positionY': positionY,
      'xpReward': xpReward,
      'gemsReward': gemsReward,
      'isRequired': isRequired,
      'unlockType': unlockType.value,
      if (unlockScore != null) 'unlockScore': unlockScore,
      if (requiredNodeId != null) 'requiredNodeId': requiredNodeId,
      if (config != null) 'config': config,
    };
  }
}

/// Model representing a student's progress on an individual roadmap node.
@immutable
class UserNodeProgress {
  final String nodeId;
  final String userId;
  final NodeProgressStatus status;
  final double? score;
  final int stars; // 0 to 3 stars
  final int attempts;
  final DateTime? completedAt;

  const UserNodeProgress({
    required this.nodeId,
    required this.userId,
    required this.status,
    this.score,
    this.stars = 0,
    this.attempts = 0,
    this.completedAt,
  });

  factory UserNodeProgress.fromJson(Map<String, dynamic> json) {
    return UserNodeProgress(
      nodeId: json['nodeId']?.toString() ?? '',
      userId: json['userId']?.toString() ?? '',
      status: NodeProgressStatus.fromString(json['status']?.toString()),
      score: (json['score'] is num) ? (json['score'] as num).toDouble() : null,
      stars: (json['stars'] is num) ? (json['stars'] as num).toInt() : 0,
      attempts:
          (json['attempts'] is num) ? (json['attempts'] as num).toInt() : 0,
      completedAt: json['completedAt'] != null
          ? DateTime.tryParse(json['completedAt'])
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

  UserNodeProgress copyWith({
    String? nodeId,
    String? userId,
    NodeProgressStatus? status,
    double? score,
    int? stars,
    int? attempts,
    DateTime? completedAt,
  }) {
    return UserNodeProgress(
      nodeId: nodeId ?? this.nodeId,
      userId: userId ?? this.userId,
      status: status ?? this.status,
      score: score ?? this.score,
      stars: stars ?? this.stars,
      attempts: attempts ?? this.attempts,
      completedAt: completedAt ?? this.completedAt,
    );
  }
}
