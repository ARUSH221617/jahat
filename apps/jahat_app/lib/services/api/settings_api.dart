import 'api_endpoints.dart';
import 'core_api_client.dart';

class SettingsApi {
  final CoreApiClient _client;
  SettingsApi(this._client);

  /// Retrieves public institute settings, branding, and platform metadata.
  Future<Map<String, dynamic>> getPublicSettings({bool useCache = true}) async {
    final response = await _client.get(
      ApiEndpoints.settingsPublic,
      useCache: useCache,
    );
    return response as Map<String, dynamic>;
  }
}
