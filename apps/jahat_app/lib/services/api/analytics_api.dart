import 'package:jahat/models/gamification/gamification_model.dart';

import 'api_endpoints.dart';
import 'core_api_client.dart';

class AnalyticsApi {
  final CoreApiClient _client;
  AnalyticsApi(this._client);

  /// Reports student video watching and lesson progress telemetry to the server.
  Future<Map<String, dynamic>> trackLessonProgress({
    required String lessonId,
    required double progressPercent,
    required int lastPositionSec,
    required bool completed,
  }) async {
    final response = await _client.post(
      ApiEndpoints.progressLesson,
      data: {
        'lessonId': lessonId,
        'progressPercent': progressPercent,
        'lastPositionSec': lastPositionSec,
        'completed': completed,
      },
    );
    return response as Map<String, dynamic>;
  }

  /// Retrieves aggregate course progress (percent, completed lessons count).
  Future<Map<String, dynamic>> getCourseProgress(String courseId) async {
    final response = await _client.get(ApiEndpoints.progressCourse(courseId));
    return response as Map<String, dynamic>;
  }

  /// Retrieves student dashboard KPIs, XP, daily streak, and gamification summary.
  Future<GamificationSummary> getDashboardAnalytics() async {
    final response = await _client.get(ApiEndpoints.analyticsDashboard);
    final data = response is Map<String, dynamic>
        ? response
        : <String, dynamic>{};
    return GamificationSummary.fromJson(data);
  }
}
