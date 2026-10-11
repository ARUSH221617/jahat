/// Persian & English phonetic wake-word normalizer and matcher for "جهت بیدار" / "جهت" / "jahat".
class WakeWordMatchResult {
  final bool isMatched;
  final String? matchedPhrase;
  final String remainderText;

  const WakeWordMatchResult({
    required this.isMatched,
    this.matchedPhrase,
    this.remainderText = '',
  });

  static const notMatched = WakeWordMatchResult(isMatched: false);
}

class WakeWordMatcher {
  WakeWordMatcher._();

  // Full phrase matching: "جهت بیدار", "jahat bidar", "that a bidar", "that a be dark", "jahat wake up"
  // optionally preceded by greetings like "سلام", "هی", "hey", "hi", "hello"
  static final RegExp _fullWakeRegex = RegExp(
    r'(?:^|\s)(?:سلام\s+|هی\s+|hey\s+|hi\s+|hello\s+)?('
    r'(?:جهت|jahat|jehat|jahet|jahaat|jahed|jehad|jihad|chahat|jacket|jhat|that\s*a|that\s*are|that|data|get\s*a|chat\s*a|chat|رامی|rami)'
    r'\s*'
    r'(?:بیدار(?:\s*شو|\s*باش|شو)?|bidar|bedar|beedar|bider|be\s*dark|be\s*there|better|leader|reader|wake(?:\s*up)?|awake)'
    r')(?:\s+|$)',
    caseSensitive: false,
  );

  // Single wake word trigger for "جهت" / "jahat" / Windows SAPI phonetic words ("that a", "that", "data", "jacket", "get a")
  static final RegExp _shortWakeRegex = RegExp(
    r'(?:^|\s)(?:سلام\s+|هی\s+|hey\s+|hi\s+|hello\s+)?('
    r'جهت|jahat|jehat|jahet|jahaat|jahed|jehad|chahat|jacket|jhat|that\s*a|that\s*are|that|data|get\s*a|chat\s*a|chat|رامی|rami'
    r')(?:\s+|$)',
    caseSensitive: false,
  );

  /// Normalizes Persian and English text: lowercases, unifies characters, strips diacritics and punctuation.
  static String normalizePersian(String input) {
    if (input.trim().isEmpty) return '';

    String text = input.toLowerCase();

    // Remove Arabic/Persian diacritics (tashdid, tanvin, fatha, damma, kasra, sukun, etc.)
    text = text.replaceAll(RegExp(r'[\u064B-\u065F\u0670]'), '');

    // Strip Persian and standard punctuation
    text = text.replaceAll(
      RegExp(
        r'[،؛؟!.,?:;!\-—_()\[\]{}"'
        "'"
        r']',
      ),
      ' ',
    );

    // Normalize Persian/Arabic Yeh and Kaf
    text = text
        .replaceAll('ي', 'ی')
        .replaceAll('ئ', 'ی')
        .replaceAll('ك', 'ک')
        .replaceAll('آ', 'ا')
        .replaceAll('أ', 'ا')
        .replaceAll('إ', 'ا')
        .replaceAll('\u200c', ' ') // half-space (ZWNJ) to normal space
        .replaceAll('\u200b', '') // ZWSP
        .replaceAll('\u00a0', ' '); // Non-breaking space

    // Remove any remaining unwanted characters (keep Persian, English letters, digits, spaces)
    text = text.replaceAll(RegExp(r'[^\u0600-\u06FF\sa-z0-9]'), ' ');

    // Collapse multiple whitespace
    text = text.replaceAll(RegExp(r'\s+'), ' ').trim();

    return text;
  }

  /// Checks whether [input] matches "جهت بیدار" or short wake word "جهت" / "jahat".
  static WakeWordMatchResult match(String input, {bool allowShortName = true}) {
    final normalized = normalizePersian(input);
    if (normalized.isEmpty) return WakeWordMatchResult.notMatched;

    final mainMatch = _fullWakeRegex.firstMatch(normalized);
    if (mainMatch != null) {
      final raw = mainMatch.group(1) ?? 'جهت بیدار';
      final phrase =
          (raw.startsWith('that') ||
              raw.startsWith('data') ||
              raw.startsWith('jacket') ||
              raw.startsWith('get'))
          ? 'جهت بیدار'
          : raw;
      final remainder = normalized.replaceFirst(mainMatch.group(0)!, '').trim();
      return WakeWordMatchResult(
        isMatched: true,
        matchedPhrase: phrase,
        remainderText: remainder,
      );
    }

    if (allowShortName) {
      final shortMatch = _shortWakeRegex.firstMatch(normalized);
      if (shortMatch != null) {
        final raw = shortMatch.group(1) ?? 'جهت';
        final phrase =
            (raw == 'that a' ||
                raw == 'that' ||
                raw == 'that are' ||
                raw == 'data' ||
                raw == 'jacket' ||
                raw == 'get a')
            ? 'جهت'
            : raw;
        final remainder = normalized
            .replaceFirst(shortMatch.group(0)!, '')
            .trim();
        return WakeWordMatchResult(
          isMatched: true,
          matchedPhrase: phrase,
          remainderText: remainder,
        );
      }
    }

    return WakeWordMatchResult.notMatched;
  }

  /// Quick boolean check for "جهت بیدار" or "jahat" / "جهت".
  static bool isWakeWord(String input, {bool allowShortName = true}) {
    return match(input, allowShortName: allowShortName).isMatched;
  }
}
