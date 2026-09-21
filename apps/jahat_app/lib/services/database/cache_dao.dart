import 'dart:convert';

import 'package:jahat/models/cache_entry.dart';
import 'package:jahat/services/database/base_dao.dart';
import 'package:jahat/services/database/database_constants.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:sqflite/sqflite.dart';

/// DAO for cached API responses.
class CacheDao extends BaseDao<CacheEntry> {
  CacheDao(Database db)
      : super(db: db, tableName: DatabaseSchema.cachedResponses.tableName);

  @override
  CacheEntry fromMap(Map<String, dynamic> map) {
    return CacheEntry.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(CacheEntry entity) {
    return entity.toMap();
  }

  Future<CacheEntry?> getByKey(String key) async {
    return findOne(
      where: '${DatabaseSchema.cachedResponses.cacheKey} = ?',
      whereArgs: [key],
    );
  }

  Future<void> upsert(CacheEntry entry) async {
    final existing = await getByKey(entry.cacheKey);
    if (existing == null) {
      await insert(entry, conflictAlgorithm: ConflictAlgorithm.replace);
      return;
    }

    final merged =
        _mergeWithConflictPolicy(existing: existing, incoming: entry);
    await insert(merged, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  CacheEntry _mergeWithConflictPolicy({
    required CacheEntry existing,
    required CacheEntry incoming,
  }) {
    if (!_isLearningProgressEndpoint(incoming.endpoint)) {
      return incoming;
    }

    final existingStamp = _extractVersionTimestamp(existing.responseJson);
    final incomingStamp = _extractVersionTimestamp(incoming.responseJson);

    if (existingStamp != null &&
        incomingStamp != null &&
        incomingStamp.isBefore(existingStamp)) {
      AppLogger.log.i({
        'event': 'cache_sync_conflict_kept_local_newer',
        'endpoint': incoming.endpoint,
        'cache_key': incoming.cacheKey,
        'existing_updated_at': existingStamp.toIso8601String(),
        'incoming_updated_at': incomingStamp.toIso8601String(),
      });
      return existing;
    }

    final mergedPayload = _mergeProgressJson(
      existing.responseJson,
      incoming.responseJson,
    );
    AppLogger.log.i({
      'event': 'cache_sync_conflict_merged_progress',
      'endpoint': incoming.endpoint,
      'cache_key': incoming.cacheKey,
      'existing_updated_at': existingStamp?.toIso8601String(),
      'incoming_updated_at': incomingStamp?.toIso8601String(),
    });

    return CacheEntry(
      cacheKey: incoming.cacheKey,
      userId: incoming.userId,
      endpoint: incoming.endpoint,
      method: incoming.method,
      queryJson: incoming.queryJson,
      responseJson: mergedPayload,
      createdAt: existing.createdAt,
      updatedAt: incoming.updatedAt,
      expiresAt: incoming.expiresAt,
    );
  }

  bool _isLearningProgressEndpoint(String endpoint) {
    return endpoint.contains('/learning/courses/') ||
        endpoint.contains('/users/me/progress') ||
        endpoint.contains('/learning/me/overview');
  }

  DateTime? _extractVersionTimestamp(String responseJson) {
    try {
      final decoded = jsonDecode(responseJson);
      if (decoded is! Map) {
        return null;
      }
      final map = Map<String, dynamic>.from(decoded);
      final candidates = <Object?>[
        map['updatedAt'],
        map['updated_at'],
        map['lessonUpdatedAt'],
        map['lesson_updated_at'],
        map['versionTimestamp'],
      ];
      for (final candidate in candidates) {
        final parsed = _parseDate(candidate);
        if (parsed != null) {
          return parsed;
        }
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  String _mergeProgressJson(String existingJson, String incomingJson) {
    try {
      final existingDecoded = jsonDecode(existingJson);
      final incomingDecoded = jsonDecode(incomingJson);
      if (existingDecoded is! Map || incomingDecoded is! Map) {
        return incomingJson;
      }

      final existingMap = Map<String, dynamic>.from(existingDecoded);
      final incomingMap = Map<String, dynamic>.from(incomingDecoded);
      final merged = <String, dynamic>{...existingMap, ...incomingMap};

      merged['completionPercent'] = _maxNum(
        existingMap['completionPercent'],
        incomingMap['completionPercent'],
      );
      merged['completedLessons'] = _maxNum(
        existingMap['completedLessons'],
        incomingMap['completedLessons'],
      );
      merged['totalLessons'] = _maxNum(
        existingMap['totalLessons'],
        incomingMap['totalLessons'],
      );

      final existingUpdatedAt = _extractVersionTimestamp(existingJson);
      final incomingUpdatedAt = _extractVersionTimestamp(incomingJson);
      final winner = _newest(existingUpdatedAt, incomingUpdatedAt);
      if (winner != null) {
        merged['updatedAt'] = winner.toIso8601String();
      }

      return jsonEncode(merged);
    } catch (_) {
      return incomingJson;
    }
  }

  num? _maxNum(Object? a, Object? b) {
    final first = _asNum(a);
    final second = _asNum(b);
    if (first == null) {
      return second;
    }
    if (second == null) {
      return first;
    }
    return first >= second ? first : second;
  }

  num? _asNum(Object? value) {
    if (value is num) {
      return value;
    }
    if (value is String) {
      return num.tryParse(value);
    }
    return null;
  }

  DateTime? _newest(DateTime? a, DateTime? b) {
    if (a == null) {
      return b;
    }
    if (b == null) {
      return a;
    }
    return a.isAfter(b) ? a : b;
  }

  DateTime? _parseDate(Object? value) {
    if (value is String) {
      return DateTime.tryParse(value)?.toUtc();
    }
    if (value is int) {
      return DateTime.fromMillisecondsSinceEpoch(value, isUtc: true);
    }
    return null;
  }

  Future<int> deleteByKey(String key) async {
    return delete(
      where: '${DatabaseSchema.cachedResponses.cacheKey} = ?',
      whereArgs: [key],
    );
  }

  Future<int> deleteByUser(dynamic userId) async {
    if (userId == null) {
      return delete(
        where: '${DatabaseSchema.cachedResponses.userId} IS NULL',
        whereArgs: const [],
      );
    }
    return delete(
      where: '${DatabaseSchema.cachedResponses.userId} = ?',
      whereArgs: [userId],
    );
  }

  Future<int> deleteByEndpoint(
    String endpoint, {
    dynamic userId,
  }) async {
    final where = <String>[
      '${DatabaseSchema.cachedResponses.endpoint} = ?',
      if (userId == null)
        '${DatabaseSchema.cachedResponses.userId} IS NULL'
      else
        '${DatabaseSchema.cachedResponses.userId} = ?',
    ];
    final args = <Object?>[endpoint];
    if (userId != null) {
      args.add(userId);
    }
    return delete(
      where: where.join(' AND '),
      whereArgs: args,
    );
  }

  Future<int> deleteByEndpointPrefix(
    String endpointPrefix, {
    dynamic userId,
  }) async {
    final where = <String>[
      '${DatabaseSchema.cachedResponses.endpoint} LIKE ?',
      if (userId == null)
        '${DatabaseSchema.cachedResponses.userId} IS NULL'
      else
        '${DatabaseSchema.cachedResponses.userId} = ?',
    ];
    final args = <Object?>['$endpointPrefix%'];
    if (userId != null) {
      args.add(userId);
    }
    return delete(
      where: where.join(' AND '),
      whereArgs: args,
    );
  }

  Future<int> purgeExpired(DateTime now) async {
    return delete(
      where: '${DatabaseSchema.cachedResponses.expiresAt} <= ?',
      whereArgs: [now.millisecondsSinceEpoch],
    );
  }
}
