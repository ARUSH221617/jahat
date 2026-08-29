/// Represents a cached API response stored locally.
class CacheEntry {
  final String cacheKey;
  final int? userId;
  final String endpoint;
  final String method;
  final String? queryJson;
  final String responseJson;
  final DateTime createdAt;
  final DateTime updatedAt;
  final DateTime expiresAt;

  CacheEntry({
    required this.cacheKey,
    required this.userId,
    required this.endpoint,
    required this.method,
    required this.queryJson,
    required this.responseJson,
    required this.createdAt,
    required this.updatedAt,
    required this.expiresAt,
  });

  Map<String, dynamic> toMap() {
    return {
      'cache_key': cacheKey,
      'user_id': userId,
      'endpoint': endpoint,
      'method': method,
      'query_json': queryJson,
      'response_json': responseJson,
      'created_at': createdAt.millisecondsSinceEpoch,
      'updated_at': updatedAt.millisecondsSinceEpoch,
      'expires_at': expiresAt.millisecondsSinceEpoch,
    };
  }

  factory CacheEntry.fromMap(Map<String, dynamic> map) {
    DateTime parseEpoch(Object? value) {
      if (value == null) {
        return DateTime.fromMillisecondsSinceEpoch(0);
      }
      if (value is int) {
        return DateTime.fromMillisecondsSinceEpoch(value);
      }
      if (value is double) {
        return DateTime.fromMillisecondsSinceEpoch(value.round());
      }
      if (value is String) {
        final parsed = int.tryParse(value);
        if (parsed != null) {
          return DateTime.fromMillisecondsSinceEpoch(parsed);
        }
        return DateTime.tryParse(value) ??
            DateTime.fromMillisecondsSinceEpoch(0);
      }
      return DateTime.fromMillisecondsSinceEpoch(0);
    }

    return CacheEntry(
      cacheKey: map['cache_key']?.toString() ?? '',
      userId: map['user_id'] is int
          ? map['user_id'] as int
          : int.tryParse(map['user_id']?.toString() ?? ''),
      endpoint: map['endpoint']?.toString() ?? '',
      method: map['method']?.toString() ?? '',
      queryJson: map['query_json']?.toString(),
      responseJson: map['response_json']?.toString() ?? '',
      createdAt: parseEpoch(map['created_at']),
      updatedAt: parseEpoch(map['updated_at']),
      expiresAt: parseEpoch(map['expires_at']),
    );
  }
}
