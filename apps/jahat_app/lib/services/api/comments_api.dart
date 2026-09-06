import 'api_endpoints.dart';
import 'core_api_client.dart';

class CommentsApi {
  final CoreApiClient _client;
  CommentsApi(this._client);

  /// Lists comments for a course, lesson, or blog post.
  Future<List<dynamic>> getComments({
    required String targetType,
    required String targetId,
    int page = 1,
    int limit = 20,
  }) async {
    final response = await _client.get(
      ApiEndpoints.comments,
      queryParameters: {
        'targetType': targetType,
        'targetId': targetId,
        'page': page,
        'limit': limit,
      },
    );
    if (response is Map && response['comments'] is List) {
      return response['comments'] as List<dynamic>;
    }
    return (response as List<dynamic>?) ?? [];
  }

  /// Posts a new comment or reply with optional rating.
  Future<Map<String, dynamic>> createComment({
    required String targetType,
    required String targetId,
    required String content,
    String? parentId,
    int? rating,
  }) async {
    final response = await _client.post(
      ApiEndpoints.comments,
      data: {
        'targetType': targetType,
        'targetId': targetId,
        'content': content,
        if (parentId != null) 'parentId': parentId,
        if (rating != null) 'rating': rating,
      },
    );
    return response as Map<String, dynamic>;
  }
}
