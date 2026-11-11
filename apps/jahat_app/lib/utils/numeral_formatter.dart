enum NumeralScript { persian, latin }

/// Numeral formatter enforcing strict Persian vs Latin numeral rules.
class NumeralFormatter {
  static const List<String> _persianDigits = [
    '۰',
    '۱',
    '۲',
    '۳',
    '۴',
    '۵',
    '۶',
    '۷',
    '۸',
    '۹',
  ];

  /// Formats a number according to the specified [script].
  static String format(
    num value, {
    NumeralScript script = NumeralScript.persian,
    bool showCommas = false,
    int? decimalDigits,
  }) {
    String formatted;
    if (decimalDigits != null) {
      formatted = value.toStringAsFixed(decimalDigits);
    } else {
      formatted = value is int || value == value.roundToDouble()
          ? value.toInt().toString()
          : value.toString();
    }

    if (showCommas) {
      formatted = _addCommas(formatted);
    }

    if (script == NumeralScript.persian) {
      return toPersianDigits(formatted);
    }
    return formatted;
  }

  /// Converts any Latin digits (0-9) in the string to Persian digits (۰-۹).
  static String toPersianDigits(String input) {
    final buffer = StringBuffer();
    for (int i = 0; i < input.length; i++) {
      final codeUnit = input.codeUnitAt(i);
      if (codeUnit >= 48 && codeUnit <= 57) {
        buffer.write(_persianDigits[codeUnit - 48]);
      } else if (input[i] == ',') {
        buffer.write('٬'); // Persian thousands separator
      } else if (input[i] == '.') {
        buffer.write('٫'); // Persian decimal separator
      } else {
        buffer.write(input[i]);
      }
    }
    return buffer.toString();
  }

  /// Converts Persian digits to Latin digits.
  static String toLatinDigits(String input) {
    final buffer = StringBuffer();
    for (int i = 0; i < input.length; i++) {
      final char = input[i];
      final idx = _persianDigits.indexOf(char);
      if (idx != -1) {
        buffer.write(idx.toString());
      } else if (char == '٬') {
        buffer.write(',');
      } else if (char == '٫') {
        buffer.write('.');
      } else {
        buffer.write(char);
      }
    }
    return buffer.toString();
  }

  static String _addCommas(String text) {
    final parts = text.split('.');
    final integerPart = parts[0];
    final isNegative = integerPart.startsWith('-');
    final cleanInt = isNegative ? integerPart.substring(1) : integerPart;

    final result = StringBuffer();
    int count = 0;
    for (int i = cleanInt.length - 1; i >= 0; i--) {
      result.write(cleanInt[i]);
      count++;
      if (count % 3 == 0 && i > 0) {
        result.write(',');
      }
    }

    final formattedInt =
        (isNegative ? '-' : '') + result.toString().split('').reversed.join('');
    if (parts.length > 1) {
      return '$formattedInt.${parts[1]}';
    }
    return formattedInt;
  }
}

/// Extension providing easy Persian numeral conversions on [String].
extension PersianStringExtension on String {
  /// Converts Latin digits in this string to Persian digits.
  String toPersianDigits() => NumeralFormatter.toPersianDigits(this);
}

/// Extension providing easy Persian numeral conversions on [num].
extension PersianNumExtension on num {
  /// Converts this number to Persian numerals.
  String toPersianDigits({bool showCommas = false, int? decimalDigits}) =>
      NumeralFormatter.format(
        this,
        script: NumeralScript.persian,
        showCommas: showCommas,
        decimalDigits: decimalDigits,
      );
}
