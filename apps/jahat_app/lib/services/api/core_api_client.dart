import 'dart:async';

import 'package:jahat/services/dio/network_monitor.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/cache_service.dart';
import 'package:jahat/services/logger/app_log_buffer.dart';
import 'package:jahat/services/logger/logger.dart';

import 'api_endpoints.dart';

/// Structured API exception with status code and parsed error message.
class ApiException implements Exception {
  final String message;
  final int? statusCode;
  final dynamic responseBody;

  const ApiException(this.message, {this.statusCode, this.responseBody});

  factory ApiException.fromDioError(
    DioException error, [
    String fallback = 'خطا در برقراری ارتباط با سرور',
  ]) {
    int? code = error.response?.statusCode;
    dynamic data = error.response?.data;
    String msg = fallback;

    if (data is Map) {
      if (data['message'] != null && data['message'].toString().isNotEmpty) {
        msg = data['message'].toString();
      } else if (data['error'] != null && data['error'].toString().isNotEmpty) {
        msg = data['error'].toString();
      }
    } else if (data is String && data.isNotEmpty) {
      msg = data;
    } else if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout) {
      msg = 'زمان پاسخگویی سرور به پایان رسید. لطفاً اتصال اینترنت خود را بررسی نمایید.';
    } else if (error.type == DioExceptionType.connectionError) {
      msg = 'امکان اتصال به سرور جهت وجود ندارد. اینترنت خود را بررسی کنید.';
    }

    return ApiException(msg, statusCode: code, responseBody: data);
  }

  @override
  String toString() => 'ApiException: $message (code: $statusCode)';
}

/// The unified HTTP client connecting to Core API (/api/v1) and AI Service (/ai/v1).
class CoreApiClient {
  final Dio coreDio;
  final Dio aiDio;
  final CacheService cacheService;
  final VoidCallback? onUnauthorized;

  CoreApiClient({
    Dio? customCoreDio,
    Dio? customAiDio,
    CacheService? customCacheService,
    this.onUnauthorized,
  }) : cacheService = customCacheService ?? CacheService(),
       coreDio =
           customCoreDio ??
           Dio(
             BaseOptions(
               baseUrl: ApiEndpoints.coreBaseUrl,
               headers: {
                 'Content-Type': 'application/json',
                 'Accept': 'application/json',
               },
               connectTimeout: const Duration(seconds: 25),
               receiveTimeout: const Duration(seconds: 40),
             ),
           ),
       aiDio =
           customAiDio ??
           Dio(
             BaseOptions(
               baseUrl: ApiEndpoints.aiBaseUrl,
               headers: {
                 'Content-Type': 'application/json',
                 'Accept': 'application/json',
               },
               connectTimeout: const Duration(seconds: 30),
               receiveTimeout: const Duration(seconds: 90),
             ),
           ) {
    _setupInterceptors(coreDio, 'Core API');
    if (!identical(coreDio, aiDio)) _setupInterceptors(aiDio, 'AI API');
  }

  void _setupInterceptors(Dio dioInstance, String service) {
    const stopwatchKey = 'jahat.diagnostics.requestStopwatch';

    void recordOutcome(
      RequestOptions request,
      String outcome,
      AppLogLevel level,
    ) {
      final stopwatch = request.extra.remove(stopwatchKey) as Stopwatch?;
      if (stopwatch == null) return;
      AppLogger.diagnostics.record(
        AppLogSource.network,
        '$service ${request.method} $outcome (${stopwatch.elapsedMilliseconds}ms)',
        level: level,
      );
    }

    dioInstance.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final cleanBase = options.baseUrl.replaceAll(RegExp(r'/+$'), '');
          if (cleanBase.endsWith('/api/v1') &&
              options.path.startsWith('/api/v1/')) {
            options.path = options.path.substring('/api/v1/'.length);
          } else if (cleanBase.endsWith('/ai/v1') &&
              options.path.startsWith('/ai/v1/')) {
            options.path = options.path.substring('/ai/v1/'.length);
          }

          try {
            final token = await AuthService.getToken();
            if (token != null && token.isNotEmpty) {
              options.headers['Authorization'] = 'Bearer $token';
            }
          } catch (_) {
            // Ignore token lookup failure
          }
          options.extra[stopwatchKey] = Stopwatch()..start();
          return handler.next(options);
        },
        onResponse: (response, handler) {
          recordOutcome(
            response.requestOptions,
            'HTTP ${response.statusCode}',
            AppLogLevel.info,
          );
          handler.next(response);
        },
        onError: (DioException e, handler) {
          final statusCode = e.response?.statusCode;
          recordOutcome(
            e.requestOptions,
            statusCode == null ? e.type.name : 'HTTP $statusCode',
            e.type == DioExceptionType.cancel
                ? AppLogLevel.info
                : AppLogLevel.warning,
          );
          if (statusCode == 401) {
            AppLogger.log.w('[CoreApiClient] Received 401 Unauthorized.');
            onUnauthorized?.call();
          }
          return handler.next(e);
        },
      ),
    );
    NetworkMonitor.instance.attach(dioInstance);
  }

  static dynamic _normalizeJson(dynamic data) {
    if (data is Map) {
      return Map<String, dynamic>.from(
        data.map(
          (key, value) => MapEntry(key.toString(), _normalizeJson(value)),
        ),
      );
    }
    if (data is List) {
      return data.map(_normalizeJson).toList();
    }
    return data;
  }

  /// Generic GET request with optional local SQLite caching.
  Future<dynamic> get(
    String path, {
    Map<String, dynamic>? queryParameters,
    bool useCache = false,
    Duration cacheDuration = const Duration(hours: 1),
    bool isAiService = false,
    CancelToken? cancelToken,
  }) async {
    final dio = isAiService ? aiDio : coreDio;
    final userId = await cacheService.resolveUserId();
    final cacheKey = CacheService.buildCacheKey(
      path,
      queryParameters: queryParameters,
      userId: userId,
    );

    if (useCache) {
      try {
        final cached = await cacheService.getCachedJson(cacheKey);
        if (cached != null && !cached.isExpired) {
          return _normalizeJson(cached.data);
        }
      } catch (e) {
        AppLogger.log.d('[CoreApiClient] Cache read bypass: $e');
      }
    }

    try {
      final response = await dio.get(
        path,
        queryParameters: queryParameters,
        cancelToken: cancelToken,
      );
      final data = response.data;

      if (useCache && data != null) {
        try {
          await cacheService.upsertJson(
            cacheKey: cacheKey,
            endpoint: path,
            method: 'GET',
            data: data,
            query: queryParameters,
            ttl: cacheDuration,
            userId: userId,
          );
        } catch (e) {
          AppLogger.log.d('[CoreApiClient] Cache write failed: $e');
        }
      }

      return _normalizeJson(data);
    } on DioException catch (e) {
      if (e.type == DioExceptionType.cancel) rethrow;
      throw ApiException.fromDioError(e);
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException(e.toString());
    }
  }

  /// Generic POST request.
  Future<dynamic> post(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    bool isAiService = false,
    Options? options,
  }) async {
    final dio = isAiService ? aiDio : coreDio;
    try {
      final response = await dio.post(
        path,
        data: data,
        queryParameters: queryParameters,
        options: options,
      );
      return _normalizeJson(response.data);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e);
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException(e.toString());
    }
  }

  /// Generic PATCH request.
  Future<dynamic> patch(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    bool isAiService = false,
  }) async {
    final dio = isAiService ? aiDio : coreDio;
    try {
      final response = await dio.patch(
        path,
        data: data,
        queryParameters: queryParameters,
      );
      return _normalizeJson(response.data);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e);
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException(e.toString());
    }
  }

  /// Generic PUT request.
  Future<dynamic> put(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    bool isAiService = false,
  }) async {
    final dio = isAiService ? aiDio : coreDio;
    try {
      final response = await dio.put(
        path,
        data: data,
        queryParameters: queryParameters,
      );
      return _normalizeJson(response.data);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e);
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException(e.toString());
    }
  }

  /// Generic DELETE request.
  Future<dynamic> delete(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
    bool isAiService = false,
  }) async {
    final dio = isAiService ? aiDio : coreDio;
    try {
      final response = await dio.delete(
        path,
        data: data,
        queryParameters: queryParameters,
      );
      return _normalizeJson(response.data);
    } on DioException catch (e) {
      throw ApiException.fromDioError(e);
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException(e.toString());
    }
  }
}
