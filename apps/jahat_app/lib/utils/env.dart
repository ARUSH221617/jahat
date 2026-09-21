import 'package:flutter_dotenv/flutter_dotenv.dart';

/// A utility class for accessing environment variables with safe fallbacks.
class Env {
  static const Map<String, String> _defaults = {
    'XOR_CIPHER_KEY': 'jahat_secure_storage_xor_key_32c',
    'API_BASE_URL': 'http://localhost:3001',
    'AI_BASE_URL': 'http://localhost:3002',
    'API_PREFIX': 'api',
    'CURRENT_API_VERSION': 'v1',
    'MAIN_SITE_URL': 'http://localhost:3000',
  };

  /// Returns the value of the environment variable with the given [key].
  ///
  /// If the environment variable is not found or empty, [defaultValue] or safe default is returned.
  static String get(String key, {String? defaultValue}) {
    final fallback = defaultValue ?? _defaults[key] ?? '';
    try {
      final val = dotenv.env[key];
      if (val != null && val.trim().isNotEmpty) {
        return val.trim();
      }
      return fallback;
    } catch (_) {
      return fallback;
    }
  }
}
