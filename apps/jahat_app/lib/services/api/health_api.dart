import '../logger/logger.dart';
import 'api_endpoints.dart';
import 'core_api_client.dart';

class HealthApi {
  final CoreApiClient _client;
  HealthApi(this._client);

  /// Checks core API liveness.
  Future<bool> checkHealth() async {
    try {
      final res = await _client.get(ApiEndpoints.health);
      return res != null;
    } catch (e) {
      AppLogger.log.e(
        '[HealthApi.checkHealth] Health check to ${ApiEndpoints.health} failed: $e',
      );
      return false;
    }
  }

  /// Checks readiness of Core API and backing services.
  Future<bool> checkReady() async {
    try {
      final res = await _client.get(ApiEndpoints.healthReady);
      return res != null;
    } catch (_) {
      return false;
    }
  }

  /// Kubernetes / load balancer liveness probe.
  Future<bool> checkLive() async {
    try {
      final res = await _client.get(ApiEndpoints.healthLive);
      return res != null;
    } catch (_) {
      return false;
    }
  }
}
