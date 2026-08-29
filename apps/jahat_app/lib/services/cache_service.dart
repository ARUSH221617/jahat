import 'dart:convert';

import 'package:jahat/models/cache_entry.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/database/cache_dao.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/logger/logger.dart';

class CacheLookup {
  final CacheEntry entry;
  final dynamic data;
  final bool isExpired;

  const CacheLookup({
    required this.entry,
    required this.data,
    required this.isExpired,
  });
}

class CacheService {
  CacheService({CacheDao? cacheDao})
      : _cacheDao = cacheDao ?? DatabaseService().cacheDao;

  static const Duration defaultTtl = Duration(minutes: 15);

  final CacheDao _cacheDao;

  static String buildCacheKey({
    required String method,
    required String baseUrl,
    required String endpoint,
    Map<String, dynamic>? query,
    int? userId,
  }) {
    final normalizedUrl = _normalizeUrl(baseUrl, endpoint);
    final normalizedQuery = _canonicalQuery(query);
    final userSegment = userId?.toString() ?? 'anonymous';
    return '$method|$normalizedUrl|$normalizedQuery|$userSegment';
  }

  Future<CacheLookup?> getCachedJson(String cacheKey) async {
    final entry = await _cacheDao.getByKey(cacheKey);
    if (entry == null) {
      return null;
    }

    try {
      final decoded = jsonDecode(entry.responseJson);
      final isExpired = entry.expiresAt.isBefore(DateTime.now());
      return CacheLookup(entry: entry, data: decoded, isExpired: isExpired);
    } catch (e, stack) {
      AppLogger.reportError(
        e,
        stack,
        '[CacheService] Failed to decode cache',
      );
      return null;
    }
  }

  Future<void> upsertJson({
    required String cacheKey,
    required String endpoint,
    required String method,
    required dynamic data,
    Map<String, dynamic>? query,
    Duration ttl = defaultTtl,
    int? userId,
  }) async {
    final payload = _encodeJson(data);
    if (payload == null) {
      return;
    }

    final now = DateTime.now();
    final entry = CacheEntry(
      cacheKey: cacheKey,
      userId: userId,
      endpoint: endpoint,
      method: method,
      queryJson: _canonicalQuery(query),
      responseJson: payload,
      createdAt: now,
      updatedAt: now,
      expiresAt: now.add(ttl),
    );

    await _cacheDao.upsert(entry);
  }

  Future<void> deleteByKey(String cacheKey) async {
    await _cacheDao.deleteByKey(cacheKey);
  }

  Future<void> clearForUser(int? userId) async {
    await _cacheDao.deleteByUser(userId);
  }

  Future<void> invalidateEndpoint(String endpoint, {int? userId}) async {
    await _cacheDao.deleteByEndpoint(endpoint, userId: userId);
  }

  Future<void> invalidateEndpointPrefix(
    String endpointPrefix, {
    int? userId,
  }) async {
    await _cacheDao.deleteByEndpointPrefix(endpointPrefix, userId: userId);
  }

  Future<void> purgeExpired() async {
    await _cacheDao.purgeExpired(DateTime.now());
  }

  Future<int?> resolveUserId() async {
    return await AuthService.getCurrentUserId();
  }

  static String _normalizeUrl(String baseUrl, String endpoint) {
    final normalizedBase = baseUrl.endsWith('/')
        ? baseUrl.substring(0, baseUrl.length - 1)
        : baseUrl;
    final normalizedEndpoint =
        endpoint.startsWith('/') ? endpoint : '/$endpoint';
    return '$normalizedBase$normalizedEndpoint';
  }

  static String _canonicalQuery(Map<String, dynamic>? query) {
    if (query == null || query.isEmpty) {
      return '';
    }

    final entries = query.entries.toList()
      ..sort((a, b) => a.key.compareTo(b.key));
    final normalized = <String, dynamic>{};
    for (final entry in entries) {
      normalized[entry.key] = _normalizeValue(entry.value);
    }

    try {
      return jsonEncode(normalized);
    } catch (_) {
      return '';
    }
  }

  static dynamic _normalizeValue(dynamic value) {
    if (value is DateTime) {
      return value.toIso8601String();
    }
    if (value is Map) {
      final normalized = <String, dynamic>{};
      value.forEach((key, val) {
        normalized[key.toString()] = _normalizeValue(val);
      });
      return normalized;
    }
    if (value is Iterable) {
      return value.map(_normalizeValue).toList();
    }
    return value;
  }

  static String? _encodeJson(dynamic data) {
    if (data == null) {
      return null;
    }
    try {
      return jsonEncode(data);
    } catch (e) {
      AppLogger.log.w('[CacheService] Unable to encode cache payload: $e');
      return null;
    }
  }
}
