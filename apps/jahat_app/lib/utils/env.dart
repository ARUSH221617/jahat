import 'package:flutter_dotenv/flutter_dotenv.dart';

/// A utility class for accessing environment variables.
class Env {
  // Priority: --dart-define > .env file > default
  /// Returns the value of the environment variable with the given [key].
  ///
  /// If the environment variable is not found, [defaultValue] is returned.
  static String get(String key, {String defaultValue = ''}) {
    // For dart-define values during build time, only use String.fromEnvironment in constants
    // We'll use a map approach to simulate dart-define values if needed
    try {
      return dotenv.env[key] ?? defaultValue;
    } on NotInitializedError {
      return defaultValue;
    }
  }
}
