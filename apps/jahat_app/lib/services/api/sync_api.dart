import 'api_endpoints.dart';
import 'core_api_client.dart';

class SyncApi {
  final CoreApiClient _client;
  SyncApi(this._client);

  /// Pushes queued offline exam submissions, roadmap progress,
  /// and telemetry events to the server in a single batch.
  Future<Map<String, dynamic>> syncBatch(Map<String, dynamic> payload) async {
    final response = await _client.post(
      ApiEndpoints.syncBatch,
      data: payload,
    );
    return response is Map<String, dynamic>
        ? response
        : (response is Map
            ? Map<String, dynamic>.from(response)
            : <String, dynamic>{});
  }

  /// Retrieves current offline synchronization state, pending queues, and server timestamp.
  Future<Map<String, dynamic>> getSyncStatus() async {
    final response = await _client.get(ApiEndpoints.syncStatus);
    return response is Map<String, dynamic>
        ? response
        : (response is Map
            ? Map<String, dynamic>.from(response)
            : <String, dynamic>{});
  }
}
