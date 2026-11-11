import 'api_endpoints.dart';
import 'core_api_client.dart';

class NotificationsApi {
  final CoreApiClient _client;
  NotificationsApi(this._client);

  /// Retrieves user notification items.
  Future<List<dynamic>> getNotifications({
    int page = 1,
    int limit = 20,
    bool unreadOnly = false,
  }) async {
    final response = await _client.get(
      ApiEndpoints.notifications,
      queryParameters: {
        'page': page,
        'limit': limit,
        if (unreadOnly) 'unreadOnly': true,
      },
    );
    if (response is Map && response['notifications'] is List) {
      return response['notifications'] as List<dynamic>;
    }
    return (response as List<dynamic>?) ?? [];
  }

  /// Marks a specific notification as read.
  Future<Map<String, dynamic>> markAsRead(String id) async {
    final response = await _client.patch(ApiEndpoints.notificationRead(id));
    return response as Map<String, dynamic>;
  }

  /// Marks all notifications as read.
  Future<Map<String, dynamic>> markAllAsRead() async {
    final response = await _client.post(ApiEndpoints.notificationsReadAll);
    return response as Map<String, dynamic>;
  }
}
