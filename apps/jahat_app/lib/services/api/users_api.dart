import 'api_endpoints.dart';
import 'core_api_client.dart';

class UsersApi {
  final CoreApiClient _client;
  UsersApi(this._client);

  /// Retrieves the authenticated user's profile details.
  Future<Map<String, dynamic>> getMe({bool useCache = false}) async {
    final response = await _client.get(
      ApiEndpoints.usersMe,
      useCache: useCache,
    );
    return response as Map<String, dynamic>;
  }

  /// Updates editable profile fields (name, avatar, gradeId).
  Future<Map<String, dynamic>> updateMe({
    String? name,
    String? avatar,
    String? gradeId,
  }) async {
    final response = await _client.patch(
      ApiEndpoints.usersMe,
      data: {
        if (name != null) 'name': name,
        if (avatar != null) 'avatar': avatar,
        if (gradeId != null) 'gradeId': gradeId,
      },
    );
    return response as Map<String, dynamic>;
  }

  /// Lists all registered device sessions for the current account.
  Future<List<dynamic>> getDevices() async {
    final response = await _client.get(ApiEndpoints.devices);
    if (response is Map && response['devices'] is List) {
      return response['devices'] as List<dynamic>;
    }
    return (response as List<dynamic>?) ?? [];
  }
}
