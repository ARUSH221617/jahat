import 'dart:convert';

import 'package:jahat/services/logger/logger.dart';
import 'package:appwrite/appwrite.dart';
import 'package:appwrite/models.dart';

import '../utils/env.dart';

class AppwriteHelper {
  final Client _client;
  final Functions _functions;
  final Databases _databases;
  final Realtime _realtime;

  AppwriteHelper._(this._client)
    : _functions = Functions(_client),
      _databases = Databases(_client),
      _realtime = Realtime(_client);

  /// Creates an AppwriteHelper and configures the underlying client.
  factory AppwriteHelper({
    required String endpoint,
    required String projectId,
    String? apiKey,
  }) {
    final client = Client();
    client.setEndpoint(endpoint).setProject(projectId);
    if (apiKey != null) {
      // client.setKey(apiKey); // Client side SDK doesn't support setKey usually, check if needed
    }
    return AppwriteHelper._(client);
  }

  /// Create an AppwriteHelper using environment variables loaded via `Env`.
  factory AppwriteHelper.fromEnv({
    String endpointKey = 'APPWRITE_ENDPOINT',
    String projectKey = 'APPWRITE_PROJECT_ID',
    String apiKeyKey = 'APPWRITE_API_KEY',
  }) {
    final endpoint = Env.get(endpointKey, defaultValue: '');
    final projectId = Env.get(projectKey, defaultValue: '');
    final apiKey = Env.get(apiKeyKey, defaultValue: '');

    if (endpoint.isEmpty || projectId.isEmpty) {
      throw ArgumentError(
        'Appwrite endpoint and project id must be set in environment variables.',
      );
    }

    return AppwriteHelper(
      endpoint: endpoint,
      projectId: projectId,
      apiKey: apiKey.isEmpty ? null : apiKey,
    );
  }

  /// Set an authentication JWT on the client (useful for user-scoped calls).
  void setJWT(String jwt) => _client.setJWT(jwt);

  /// Execute a function by id. `data` will be JSON-encoded if non-null.
  /// Returns the created Execution object (as returned by the SDK).
  Future<Execution> executeFunction(
    String functionId, {
    dynamic data,
    bool xasync = false,
  }) async {
    final payload = data == null ? null : jsonEncode(data);
    try {
      return await _functions.createExecution(
        functionId: functionId,
        body: payload,
        xasync: xasync,
      );
    } catch (e, st) {
      AppLogger.reportError(e, st);
      rethrow;
    }
  }

  /// Get an execution by id for a function.
  Future<Execution> getExecution(String functionId, String executionId) async {
    try {
      return await _functions.getExecution(
        functionId: functionId,
        executionId: executionId,
      );
    } catch (e, st) {
      AppLogger.reportError(e, st);
      rethrow;
    }
  }

  // Getters for underlying services
  Client get client => _client;
  Functions get functions => _functions;
  Databases get databases => _databases;
  Realtime get realtime => _realtime;
}
