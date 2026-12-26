import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

/// Retain previews only. Never hold the original Dio options, body or response.
class NetworkEntry {
  NetworkEntry(RequestOptions request)
    : method = request.method,
      url = _url(request.uri),
      requestHeaders = _headers(request.headers),
      payload = _body(request.uri, request.data);

  final String method, url, requestHeaders, payload;
  final started = DateTime.now();
  final _clock = Stopwatch()..start();
  int? status;
  String? error;
  String responseHeaders = '';
  String responseBody = '';
  String? contentLength;

  bool get pending => _clock.isRunning;
  bool get failed => error != null || (status ?? 0) >= 400;
  int get milliseconds => _clock.elapsedMilliseconds;

  void _finish(Response<dynamic>? response, DioException? exception) {
    _clock.stop();
    status = response?.statusCode;
    error = exception?.type.name;
    if (response == null) return;
    responseHeaders = _headers(response.headers.map);
    contentLength = response.headers[Headers.contentLengthHeader]?.firstOrNull;
    responseBody = _body(response.requestOptions.uri, response.data);
  }
}

class NetworkMonitor extends ChangeNotifier {
  static final instance = NetworkMonitor();
  static const capacity = 150;
  final _entries = <NetworkEntry>[];
  bool _enabled = false;
  bool _paused = false;
  bool get recording => _enabled && !_paused;
  List<NetworkEntry> get entries => List.unmodifiable(_entries);

  void setEnabled(bool enabled) {
    _enabled = enabled;
    _paused = false;
    clear();
  }

  void togglePause() {
    _paused = !_paused;
    notifyListeners();
  }

  void clear() {
    _entries.clear();
    _changed();
  }

  void _changed() {
    if (hasListeners) scheduleMicrotask(notifyListeners);
  }

  final _attached = Expando<bool>();

  void attach(Dio client) {
    if (_attached[client] == true) return;
    _attached[client] = true;
    final active = Expando<NetworkEntry>();
    void finish(
      RequestOptions request,
      Response<dynamic>? response,
      DioException? error,
    ) {
      final entry = active[request];
      active[request] = null;
      if (entry == null || !_entries.contains(entry)) return;
      try {
        entry._finish(response, error);
      } catch (_) {
        entry.responseBody = '[preview unavailable]';
      }
      _changed();
    }

    client.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          if (recording) {
            try {
              final entry = NetworkEntry(request);
              active[request] = entry;
              _entries.insert(0, entry);
              if (_entries.length > capacity) _entries.removeLast();
              _changed();
            } catch (_) {
              // Diagnostics must never prevent a request from being sent.
            }
          }
          handler.next(request);
        },
        onResponse: (response, handler) {
          finish(response.requestOptions, response, null);
          handler.next(response);
        },
        onError: (error, handler) {
          finish(error.requestOptions, error.response, error);
          handler.next(error);
        },
      ),
    );
  }
}

const _hidden = '[redacted]';
final _privateKey = RegExp(
  r'auth|token|cookie|pass(word|code)?|secret|signature|credential|key|otp|code$|session|phone|mobile|email|national.?id|pin$|signed.?url',
  caseSensitive: false,
);
final _privatePath = RegExp(
  r'^auth$|token|password|otp|reset|verify',
  caseSensitive: false,
);

String _limit(String value, int length) =>
    value.length <= length ? value : '${value.substring(0, length)}…';

String _url(Uri uri) {
  var hide = false;
  final path = uri.pathSegments.map((part) {
    if (hide || part.length > 48 || RegExp(r'^\+?\d{10,}$').hasMatch(part)) {
      return 'REDACTED';
    }
    hide = _privatePath.hasMatch(part) && part != 'auth';
    return part;
  }).toList();
  final query = uri.queryParametersAll.map(
    (key, values) => MapEntry(
      key,
      _privateKey.hasMatch(key) ||
              key.toLowerCase().startsWith('x-amz-') ||
              uri.pathSegments.any(_privatePath.hasMatch)
          ? ['REDACTED']
          : values.map(_safeString).toList(),
    ),
  );
  return _limit(
    Uri(
      scheme: uri.scheme,
      host: uri.host,
      port: uri.hasPort ? uri.port : null,
      pathSegments: path,
      queryParameters: query.isEmpty ? null : query,
    ).toString(),
    2048,
  );
}

String _safeString(String value) {
  if (value.contains('://') ||
      value.contains('?') ||
      RegExp(
        r'Bearer\s|^eyJ[\w-]+\.|^[^@ ]+@[^@ ]+$',
        caseSensitive: false,
      ).hasMatch(value)) {
    return _hidden;
  }
  return _limit(value, 4096);
}

String _headers(Map<String, dynamic> headers) {
  const allowed = {
    'accept',
    'accept-language',
    'content-type',
    'content-length',
    'content-encoding',
    'cache-control',
    'date',
    'server',
    'user-agent',
    'vary',
    'range',
    'content-range',
    'retry-after',
    'x-request-id',
    'access-control-allow-origin',
  };
  return _limit(
    headers.entries
        .take(60)
        .map((e) {
          final value = e.value;
          return '${e.key}: ${allowed.contains(e.key.toLowerCase()) ? (value is List ? value.join(', ') : value) : _hidden}';
        })
        .join('\n'),
    4096,
  );
}

String _body(Uri uri, dynamic data) {
  if (data == null) return '';
  if (uri.pathSegments.any(_privatePath.hasMatch)) return _hidden;
  if (data is ResponseBody || data is Stream) return '[stream]';
  if (data is TypedData) return '[binary: ${data.lengthInBytes} bytes]';
  if (data is FormData) {
    return '[multipart: ${data.fields.length} fields, ${data.files.length} files]';
  }
  try {
    if (data is String) {
      if (data.length > 65536) return '[large text: ${data.length} characters]';
      if (data.trimLeft().startsWith('{') || data.trimLeft().startsWith('[')) {
        data = jsonDecode(data);
      } else {
        return _privateKey.hasMatch(data) ? _hidden : _safeString(data);
      }
    }
    var remaining = 300;
    Object? preview(dynamic value, int depth) {
      if (--remaining < 0 || depth > 10) return '…';
      if (value is Map) {
        final result = <String, Object?>{};
        for (final entry in value.entries) {
          if (remaining <= 0) {
            result['…'] = '…';
            break;
          }
          final key = entry.key.toString();
          if (_privateKey.hasMatch(key)) {
            remaining--;
            result[_limit(key, 128)] = _hidden;
          } else {
            result[_limit(key, 128)] = preview(entry.value, depth + 1);
          }
        }
        return result;
      }
      if (value is List) {
        final result = <Object?>[];
        for (final item in value) {
          if (remaining <= 0) {
            result.add('…');
            break;
          }
          result.add(preview(item, depth + 1));
        }
        return result;
      }
      if (value is String) return _safeString(value);
      if (value == null || value is num || value is bool) return value;
      return '[unsupported]';
    }

    return _limit(
      const JsonEncoder.withIndent('  ').convert(preview(data, 0)),
      16384,
    );
  } catch (_) {
    return '[preview unavailable]';
  }
}
