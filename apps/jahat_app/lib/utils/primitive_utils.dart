import 'dart:math';

import 'package:uuid/uuid.dart';

/// A utility class for primitive types.
abstract class PrimitiveUtils {
  /// Checks if the given [text] is contained in the text within the brackets of the [matcher].
  static bool containsTextInBracket(String matcher, String text) {
    final allMatches = RegExp(r'(?<=\().+?(?=\))').allMatches(matcher);
    if (allMatches.isEmpty) return false;
    return allMatches
        .map((e) => e.group(0))
        .every((match) => match?.contains(text) ?? false);
  }

  static final Random _random = Random();

  /// Returns a random element from the given [list].
  static T getRandomElement<T>(List<T> list) {
    return list[_random.nextInt(list.length)];
  }

  /// A UUID generator.
  static const uuid = Uuid();

  /// Converts a number to a readable format (e.g., 1K, 1M, 1B).
  static String toReadableNumber(double num) {
    if (num >= 999999999) {
      return '${(num / 1000000000).toStringAsFixed(0)}B';
    } else if (num >= 999999) {
      return '${(num / 1000000).toStringAsFixed(0)}M';
    } else if (num > 999) {
      return '${(num / 1000).toStringAsFixed(0)}K';
    } else {
      return num.toStringAsFixed(0);
    }
  }

  /// Races multiple futures and returns the result of the first one to complete.
  static Future<T> raceMultiple<T>(
    Future<T> Function() inner, {
    Duration timeout = const Duration(milliseconds: 2500),
    int retryCount = 4,
  }) async {
    return Future.any(
      List.generate(retryCount, (i) {
        if (i == 0) return inner();
        return Future.delayed(
          Duration(milliseconds: timeout.inMilliseconds * i),
          inner,
        );
      }),
    );
  }

  /// Converts a string to a safe file name.
  static String toSafeFileName(String str) {
    return str.replaceAll(RegExp(r'[/\?%*:|"<>]'), ' ');
  }
}
