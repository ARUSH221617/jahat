# 03. API Client & Networking Layer

This document details the architecture of the network API layer in `jahat`, including Dio HTTP client configuration, authentication headers, error handling, interceptors, and API service organization.

---

## 1. Central Network Architecture

All network traffic flows through a central `ApiService` class (`lib/services/api.dart`) backed by a configured `Dio` client instance (`lib/services/dio/dio.dart`).

```mermaid
graph TD
    UI[UI Layer / Notifiers] --> API[ApiService]
    API --> Dio[Dio HTTP Client]
    Dio --> Auth[Auth Interceptor<br/>Bearer Token Injection]
    Dio --> Log[Logger Interceptor<br/>Structured JSON Logs]
```

---

## 2. Token & Request Interceptor Strategy

### Auth Interceptor (`lib/services/dio/dio.dart`)

```dart
dio.interceptors.add(
  InterceptorsWrapper(
    onRequest: (options, handler) async {
      // Read secure JWT token from AuthService
      final token = await AuthService.getToken();
      if (token != null && token.isNotEmpty) {
        options.headers['Authorization'] = 'Bearer $token';
      }
      options.headers['Accept'] = 'application/json';
      return handler.next(options);
    },
    onError: (DioException error, handler) {
      if (error.response?.statusCode == 401) {
        // Clear token on 401 Unauthorized to trigger route guard redirect
        AuthService.deleteToken();
      }
      return handler.next(error);
    },
  ),
);
```

---

## 3. Standardized Error Handling (`ApiException`)

All HTTP errors, timeout exceptions, and payload validation failures are mapped to an `ApiException` object to provide uniform error models to the presentation layer.

### Exception Mapping Table

| HTTP Status / Condition | Exception Reason Code | Presentation Handling |
|---|---|---|
| Timeout / SocketException | `network_error` | Toast message + fallback to offline local DB cache |
| 401 Unauthorized | `unauthorized` | Token cleared; GoRouter redirects user to login screen |
| 403 Forbidden | `forbidden` | Action denied error dialog |
| 404 Not Found | `not_found` | Handled gracefully in sync (removes stale local cache) |
| 422 Unprocessable Entity | `validation_error` | Field-level error messages returned |
| 500 Server Error | `server_error` | Generic server status warning screen option |

---

## 4. Health Check Strategy

Before rendering main app views, `ApiService.checkHealth()` issues a fast GET request to `/health` (or `/ping`).

- **Timeout:** 5 seconds max.
- **Success:** Application proceeds normally.
- **Failure:** Triggers `ServerStatusScreen` where the user can retry or proceed in offline mode with cached data.

---

## 5. API Endpoint Integration Blueprint (Boilerplate)

Use this boilerplate when implementing a new API endpoint in `ApiService`:

```dart
class SampleDto {
  final int id;
  final String title;

  SampleDto({required this.id, required this.title});

  factory SampleDto.fromJson(Map<String, dynamic> json) {
    return SampleDto(
      id: json['id'] as int,
      title: json['title'] as String,
    );
  }
}

// In ApiService (lib/services/api.dart):
Future<SampleDto> fetchSampleData(int id) async {
  try {
    final response = await _dio.get('/v1/samples/$id');
    return SampleDto.fromJson(response.data as Map<String, dynamic>);
  } on DioException catch (e) {
    throw handleDioError(e); // Maps to ApiException
  }
}
```
