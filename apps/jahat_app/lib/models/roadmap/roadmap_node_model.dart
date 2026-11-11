import 'package:flutter/foundation.dart';

export 'node_progress_model.dart';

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

/// Model representing a single stepping stone node in a course roadmap.
@immutable
class RoadmapNode {
  final String id;
  final String roadmapId;
  final String? chapterId;
  final String? chapterBiome;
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
    this.chapterBiome,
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
      chapterBiome:
          json['chapterBiome']?.toString() ??
          (json['chapter'] is Map
              ? json['chapter']['biome']?.toString()
              : null),
      lessonId: json['lessonId']?.toString(),
      examId: json['examId']?.toString(),
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString(),
      type: RoadmapNodeType.fromString(json['type']?.toString()),
      order: (json['order'] is num) ? (json['order'] as num).toInt() : 0,
      positionX: (json['positionX'] is num)
          ? (json['positionX'] as num).toDouble()
          : 0.0,
      positionY: (json['positionY'] is num)
          ? (json['positionY'] as num).toDouble()
          : 0.0,
      xpReward: (json['xpReward'] is num)
          ? (json['xpReward'] as num).toInt()
          : 50,
      gemsReward: (json['gemsReward'] is num)
          ? (json['gemsReward'] as num).toInt()
          : 5,
      isRequired: json['isRequired'] is bool
          ? json['isRequired'] as bool
          : true,
      unlockType: NodeUnlockType.fromString(json['unlockType']?.toString()),
      unlockScore: (json['unlockScore'] is num)
          ? (json['unlockScore'] as num).toDouble()
          : null,
      requiredNodeId: json['requiredNodeId']?.toString(),
      config: json['config'] is Map<String, dynamic>
          ? json['config'] as Map<String, dynamic>
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'roadmapId': roadmapId,
      if (chapterId != null) 'chapterId': chapterId,
      if (chapterBiome != null) 'chapterBiome': chapterBiome,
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

  RoadmapNode copyWith({
    String? id,
    String? roadmapId,
    String? chapterId,
    String? chapterBiome,
    String? lessonId,
    String? examId,
    String? title,
    String? description,
    RoadmapNodeType? type,
    int? order,
    double? positionX,
    double? positionY,
    int? xpReward,
    int? gemsReward,
    bool? isRequired,
    NodeUnlockType? unlockType,
    double? unlockScore,
    String? requiredNodeId,
    Map<String, dynamic>? config,
  }) {
    return RoadmapNode(
      id: id ?? this.id,
      roadmapId: roadmapId ?? this.roadmapId,
      chapterId: chapterId ?? this.chapterId,
      chapterBiome: chapterBiome ?? this.chapterBiome,
      lessonId: lessonId ?? this.lessonId,
      examId: examId ?? this.examId,
      title: title ?? this.title,
      description: description ?? this.description,
      type: type ?? this.type,
      order: order ?? this.order,
      positionX: positionX ?? this.positionX,
      positionY: positionY ?? this.positionY,
      xpReward: xpReward ?? this.xpReward,
      gemsReward: gemsReward ?? this.gemsReward,
      isRequired: isRequired ?? this.isRequired,
      unlockType: unlockType ?? this.unlockType,
      unlockScore: unlockScore ?? this.unlockScore,
      requiredNodeId: requiredNodeId ?? this.requiredNodeId,
      config: config ?? this.config,
    );
  }
}

/// Backward compatibility and standard naming alias
typedef RoadmapNodeModel = RoadmapNode;
