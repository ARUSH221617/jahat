import 'package:jahat/models/roadmap/roadmap_model.dart';

import 'api_endpoints.dart';
import 'core_api_client.dart';

class RoadmapApi {
  final CoreApiClient _client;
  RoadmapApi(this._client);

  /// Retrieves the Duolingo-style roadmap with ordered canvas nodes.
  Future<RoadmapDetail> getCourseRoadmap(
    String courseId, {
    bool useCache = true,
  }) async {
    final response = await _client.get(
      ApiEndpoints.courseRoadmap(courseId),
      useCache: useCache,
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
  Future<UserRoadmapProgress> getCourseRoadmapProgress(String courseId) async {
    final response = await _client.get(
      ApiEndpoints.courseRoadmapProgress(courseId),
    );
    final data = response is Map<String, dynamic>
        ? response
        : <String, dynamic>{};
    final progressMap = data['progress'] is Map<String, dynamic>
        ? data['progress'] as Map<String, dynamic>
        : data;
    return UserRoadmapProgress.fromJson(progressMap);
  }

  /// Marks a roadmap node completed on the server and returns updated progress.
  Future<UserRoadmapProgress> completeRoadmapNode(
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
    return UserRoadmapProgress.fromJson(progressMap);
  }
}
