import 'api_endpoints.dart';
import 'core_api_client.dart';

class AuthApi {
  final CoreApiClient _client;
  AuthApi(this._client);

  /// Dispatches a short-lived 5-digit verification code to the mobile number.
  Future<Map<String, dynamic>> sendOtp({
    required String mobile,
    String flow = 'login',
  }) async {
    final response = await _client.post(
      ApiEndpoints.authSendOtp,
      data: {'mobile': mobile, 'flow': flow},
    );
    return response as Map<String, dynamic>;
  }

  /// Verifies the OTP and issues a JWT token.
  Future<Map<String, dynamic>> verifyOtp({
    required String mobile,
    required dynamic code,
    String? fingerprint,
  }) async {
    final parsedCode = code is int
        ? code
        : (int.tryParse(code.toString()) ?? code);
    final response = await _client.post(
      ApiEndpoints.authVerifyOtp,
      data: {'mobile': mobile, 'code': parsedCode, 'fingerprint': ?fingerprint},
    );
    return response as Map<String, dynamic>;
  }

  /// Invalidates the current user session on the server.
  Future<Map<String, dynamic>> logout() async {
    final response = await _client.post(ApiEndpoints.authLogout);
    return response as Map<String, dynamic>;
  }

  /// Checks the active session status and retrieves current user summary.
  Future<Map<String, dynamic>> getSession() async {
    final response = await _client.get(ApiEndpoints.authSession);
    return response as Map<String, dynamic>;
  }
}
