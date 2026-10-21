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
  CacheService({CacheDao? cacheDao}) : _explicitCacheDao = cacheDao;

  static const Duration defaultTtl = Duration(minutes: 15);

  final CacheDao? _explicitCacheDao;

  Future<CacheDao?> _getDao() async {
    if (_explicitCacheDao != null) return _explicitCacheDao;
    try {
      await DatabaseService().database;
      return DatabaseService().cacheDao;
    } catch (_) {
      return null;
    }
  }

  static String buildCacheKey(
    String endpoint, {
    String method = 'GET',
    String baseUrl = '',
    Map<String, dynamic>? query,
    Map<String, dynamic>? queryParameters,
    dynamic userId,
  }) {
    final effectiveQuery = queryParameters ?? query;
    final normalizedUrl = baseUrl.isNotEmpty
        ? _normalizeUrl(baseUrl, endpoint)
        : endpoint;
    final normalizedQuery = _canonicalQuery(effectiveQuery);
    final userSegment = userId?.toString() ?? 'anonymous';
    return '$method|$normalizedUrl|$normalizedQuery|$userSegment';
  }

  Future<CacheLookup?> getCachedJson(String cacheKey) async {
    final dao = await _getDao();
    if (dao == null) return null;

    final entry = await dao.getByKey(cacheKey);
    if (entry == null) {
      return null;
    }

    try {
      final decoded = jsonDecode(entry.responseJson);
      final isExpired = entry.expiresAt.isBefore(DateTime.now());
      return CacheLookup(entry: entry, data: decoded, isExpired: isExpired);
    } catch (e, stack) {
      await AppLogger.reportError(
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
    dynamic userId,
  }) async {
    final dao = await _getDao();
    if (dao == null) return;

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

    await dao.upsert(entry);
  }

  Future<void> deleteByKey(String cacheKey) async {
    final dao = await _getDao();
    if (dao == null) return;
    await dao.deleteByKey(cacheKey);
  }

  Future<void> clearForUser(dynamic userId) async {
    final dao = await _getDao();
    if (dao == null) return;
    await dao.deleteByUser(userId);
  }

  Future<void> invalidateEndpoint(String endpoint, {dynamic userId}) async {
    final dao = await _getDao();
    if (dao == null) return;
    await dao.deleteByEndpoint(endpoint, userId: userId);
  }

  Future<void> invalidateEndpointPrefix(
    String endpointPrefix, {
    dynamic userId,
  }) async {
    final dao = await _getDao();
    if (dao == null) return;
    await dao.deleteByEndpointPrefix(endpointPrefix, userId: userId);
  }

  Future<void> purgeExpired() async {
    final dao = await _getDao();
    if (dao == null) return;
    await dao.purgeExpired(DateTime.now());
  }

  Future<dynamic> resolveUserId() async {
    return await AuthService.getCurrentUserId();
  }

  static String _normalizeUrl(String baseUrl, String endpoint) {
    final normalizedBase = baseUrl.endsWith('/')
        ? baseUrl.substring(0, baseUrl.length - 1)
        : baseUrl;
    final normalizedEndpoint = endpoint.startsWith('/')
        ? endpoint
        : '/$endpoint';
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
