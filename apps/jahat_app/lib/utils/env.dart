import 'package:flutter_dotenv/flutter_dotenv.dart';

/// A utility class for accessing environment variables with safe fallbacks.
class Env {
  static const Map<String, String> _defaults = {
    'XOR_CIPHER_KEY': 'jahat_secure_storage_xor_key_32c',
    'API_BASE_URL': 'http://localhost:3001',
    'AI_BASE_URL': 'http://localhost:3002',
    'WS_CHAT_URL': '',
    'API_PREFIX': 'api',
    'CURRENT_API_VERSION': 'v1',
    'MAIN_SITE_URL': 'http://localhost:3000',
    'NINEROUTER_URL': 'http://localhost:20128',
    'NINEROUTER_KEY': 'sk-1e5f899500787b96-r3f86l-563c4cd4',
    'TTS_PROVIDER': '9router',
    'TTS_API_URL': 'http://localhost:20128/v1/audio/speech',
    'TTS_API_KEY': 'sk-1e5f899500787b96-r3f86l-563c4cd4',
    'TTS_MODEL': 'edge-tts/fa-IR-DilaraNeural',
    'STT_PROVIDER': '9router',
    'STT_API_URL': 'http://localhost:20128/v1/audio/transcriptions',
    'STT_API_KEY': 'sk-1e5f899500787b96-r3f86l-563c4cd4',
    'STT_MODEL': 'gemini/gemini-2.5-flash-lite',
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

      if (key == 'API_BASE_URL' && dotenv.env.containsKey('CORE_API_URL')) {
        final alias = dotenv.env['CORE_API_URL'];
        if (alias != null && alias.trim().isNotEmpty) return alias.trim();
      }
      if (key == 'AI_BASE_URL' && dotenv.env.containsKey('AI_API_URL')) {
        final alias = dotenv.env['AI_API_URL'];
        if (alias != null && alias.trim().isNotEmpty) return alias.trim();
      }
      if (key == 'MAIN_SITE_URL') {
        final alias =
            dotenv.env['NEXT_PUBLIC_BASE_URL'] ?? dotenv.env['NEXTAUTH_URL'];
        if (alias != null && alias.trim().isNotEmpty) return alias.trim();
      }

      return fallback;
    } catch (_) {
      return fallback;
    }
  }
}
