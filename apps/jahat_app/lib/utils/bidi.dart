/// Bidirectional text helpers for mixed Persian and Latin/numerical strings.
class JahatBidi {
  static const String lri = '\u2066'; // Left-to-Right Isolate
  static const String rli = '\u2067'; // Right-to-Left Isolate
  static const String pdi = '\u2069'; // Pop Directional Isolate

  /// Wraps Latin or numeric substrings in LRI/PDI to ensure proper RTL display.
  static String wrapLatin(String text) => '$lri$text$pdi';

  /// Formats timecode (e.g. 04:12) with bidirectional isolation.
  static String formatTimecode(String timecode) => wrapLatin(timecode);

  /// Formats file size or technical string safely.
  static String formatTechnical(String text) => wrapLatin(text);
}
