import 'package:dio/dio.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';

import 'api_endpoints.dart';
import 'core_api_client.dart';

class RoadmapRewards {
  final int xp;
  final int gems;

  const RoadmapRewards({this.xp = 0, this.gems = 0});

  factory RoadmapRewards.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const RoadmapRewards();
    return RoadmapRewards(
      xp: (json['xp'] as num?)?.toInt() ?? 0,
      gems: (json['gems'] as num?)?.toInt() ?? 0,
    );
  }

  bool get hasRewards => xp > 0 || gems > 0;
}

class RoadmapCompletionResult {
  final UserRoadmapProgress progress;
  final RoadmapRewards rewards;

  const RoadmapCompletionResult({
    required this.progress,
    this.rewards = const RoadmapRewards(),
  });
}

class RoadmapApi {
  final CoreApiClient _client;
  RoadmapApi(this._client);

  /// Retrieves the Duolingo-style roadmap with ordered canvas nodes.
  Future<RoadmapDetail> getCourseRoadmap(
    String courseId, {
    bool useCache = true,
    CancelToken? cancelToken,
  }) async {
    final response = await _client.get(
      ApiEndpoints.courseRoadmap(courseId),
      useCache: useCache,
      cancelToken: cancelToken,
    );
    final data = response is Map<String, dynamic>
        ? response
        : <String, dynamic>{};
    final roadmapMap = data['roadmap'] is Map<String, dynamic>
        ? data['roadmap'] as Map<String, dynamic>
        : data;
    return RoadmapDetail.fromJson(roadmapMap);
  }

  /// Retrieves the student's progress along the course roadmap.
  Future<UserRoadmapProgress> getCourseRoadmapProgress(
    String courseId, {
    CancelToken? cancelToken,
  }) async {
    final response = await _client.get(
      ApiEndpoints.courseRoadmapProgress(courseId),
      cancelToken: cancelToken,
    );
    final data = response is Map<String, dynamic>
        ? response
        : <String, dynamic>{};
    final progressMap = data['progress'] is Map<String, dynamic>
        ? data['progress'] as Map<String, dynamic>
        : data;
    return UserRoadmapProgress.fromJson(progressMap);
  }

  /// Marks a roadmap node completed on the server and returns updated progress
  /// along with server-computed rewards.
  Future<RoadmapCompletionResult> completeRoadmapNodeWithRewards(
    String courseId,
    String nodeId, {
    double score = 100.0,
    int stars = 3,
  }) async {
    final response = await _client.post(
      ApiEndpoints.roadmapNodeComplete(courseId, nodeId),
      data: {'score': score, 'stars': stars},
    );
    final data = response is Map<String, dynamic>
        ? response
        : <String, dynamic>{};
    final progressMap = data['progress'] is Map<String, dynamic>
        ? data['progress'] as Map<String, dynamic>
        : data;
    final rewardsMap = data['rewards'] is Map<String, dynamic>
        ? data['rewards'] as Map<String, dynamic>
        : null;
    return RoadmapCompletionResult(
      progress: UserRoadmapProgress.fromJson(progressMap),
      rewards: RoadmapRewards.fromJson(rewardsMap),
    );
  }

  /// Marks a roadmap node completed on the server and returns updated progress.
  Future<UserRoadmapProgress> completeRoadmapNode(
    String courseId,
    String nodeId, {
    double score = 100.0,
    int stars = 3,
  }) async {
    final result = await completeRoadmapNodeWithRewards(
      courseId,
      nodeId,
      score: score,
      stars: stars,
    );
    return result.progress;
  }
}
