import 'api_endpoints.dart';
import 'core_api_client.dart';

class RemedialApi {
  final CoreApiClient _client;
  RemedialApi(this._client);

  /// Retrieves student mastery level, active AI intervention cards, and weakness heatmap.
  Future<Map<String, dynamic>> getDashboard() async {
    final response = await _client.get(ApiEndpoints.remedialDashboard);
    return response is Map<String, dynamic>
        ? response
        : (response is Map
            ? Map<String, dynamic>.from(response)
            : <String, dynamic>{});
  }

  /// Requests or submits a topic mastery reassessment quiz.
  Future<Map<String, dynamic>> requestReassessment({
    required String conceptId,
    String? targetConcept,
  }) async {
    final response = await _client.post(
      ApiEndpoints.remedialReassess,
      data: {
        'conceptId': conceptId,
        'topicId': conceptId,
        if (targetConcept != null) 'targetConcept': targetConcept,
      },
    );
    return response is Map<String, dynamic>
        ? response
        : (response is Map
            ? Map<String, dynamic>.from(response)
            : <String, dynamic>{});
  }
}
