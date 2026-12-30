import 'dart:convert';

import 'models.dart';

/// Base sealed class for live session JSON events emitted by TinyASR ABI v10.
sealed class TinyAsrEvent {
  const TinyAsrEvent();
}

/// Finalized words appended to the committed transcript.
final class TinyAsrCommitEvent extends TinyAsrEvent {
  const TinyAsrCommitEvent(this.words);

  final List<TinyAsrWord> words;
}

/// Replaces all previously committed words (emitted at finish when `tinypar`
/// paragraph formatting is enabled).
final class TinyAsrReplaceEvent extends TinyAsrEvent {
  const TinyAsrReplaceEvent(this.words);

  final List<TinyAsrWord> words;
}

/// Uncommitted speculative words split into `open` and `tail` segments.
final class TinyAsrPartialEvent extends TinyAsrEvent {
  const TinyAsrPartialEvent({
    required this.open,
    required this.tail,
  });

  final List<TinyAsrWord> open;
  final List<TinyAsrWord> tail;
}

/// End-of-utterance probability signal at timestamp [at] (seconds).
final class TinyAsrEouEvent extends TinyAsrEvent {
  const TinyAsrEouEvent({
    required this.at,
    required this.probability,
  });

  final double at;
  final double probability;
}

List<TinyAsrWord> _parseWordList(Object? raw) {
  if (raw is! List) return const <TinyAsrWord>[];
  final words = <TinyAsrWord>[];
  for (final item in raw) {
    if (item is Map<String, dynamic>) {
      words.add(TinyAsrWord.fromJson(item));
    } else if (item is Map) {
      words.add(TinyAsrWord.fromJson(Map<String, dynamic>.from(item)));
    }
  }
  return words;
}

/// Parses a JSON event array returned by `tinyasr_session_push` or
/// `tinyasr_session_finish`.
///
/// Unknown event types are ignored so forward-compatible minor additions in
/// future ABI revisions do not crash older clients.
List<TinyAsrEvent> parseTinyAsrEvents(String? jsonString) {
  if (jsonString == null) return const <TinyAsrEvent>[];
  final trimmed = jsonString.trim();
  if (trimmed.isEmpty) return const <TinyAsrEvent>[];

  final Object? decoded;
  try {
    decoded = jsonDecode(trimmed);
  } on FormatException {
    return const <TinyAsrEvent>[];
  }

  if (decoded is! List) return const <TinyAsrEvent>[];

  final events = <TinyAsrEvent>[];
  for (final rawEvent in decoded) {
    if (rawEvent is! Map) continue;
    final map = rawEvent is Map<String, dynamic>
        ? rawEvent
        : Map<String, dynamic>.from(rawEvent);
    final type = map['type'];
    switch (type) {
      case 'commit':
        events.add(TinyAsrCommitEvent(_parseWordList(map['words'])));
      case 'replace':
        events.add(TinyAsrReplaceEvent(_parseWordList(map['words'])));
      case 'partial':
        events.add(
          TinyAsrPartialEvent(
            open: _parseWordList(map['open']),
            tail: _parseWordList(map['tail']),
          ),
        );
      case 'eou':
        final at = map['at'];
        final p = map['p'];
        events.add(
          TinyAsrEouEvent(
            at: at is num ? at.toDouble() : 0.0,
            probability: p is num ? p.toDouble() : 0.0,
          ),
        );
      default:
        continue;
    }
  }
  return events;
}

/// Parses a JSON word array returned by `tinyasr_file_next`.
List<TinyAsrWord> parseTinyAsrFileWords(String? jsonString) {
  if (jsonString == null) return const <TinyAsrWord>[];
  final trimmed = jsonString.trim();
  if (trimmed.isEmpty) return const <TinyAsrWord>[];

  final Object? decoded;
  try {
    decoded = jsonDecode(trimmed);
  } on FormatException {
    return const <TinyAsrWord>[];
  }

  return _parseWordList(decoded);
}

/// Joins timed [TinyAsrWord] tokens into clean display text while preserving
/// Unicode characters such as Persian ZWNJ (`\u200c`) and honoring `join: true`.
String joinTinyAsrWords(Iterable<TinyAsrWord> words) {
  final buffer = StringBuffer();
  var hasWritten = false;
  var endsWithNewline = false;

  for (final word in words) {
    final token = word.text;
    if (token.isEmpty) continue;

    if (hasWritten && !word.join && !endsWithNewline) {
      buffer.write(' ');
    }
    buffer.write(token);
    hasWritten = true;
    endsWithNewline = token.endsWith('\n');
  }

  return buffer.toString().trim();
}

/// Accumulates ABI v10 streaming session events into committed words, partial
/// hypothesis text, and end-of-utterance metadata.
class TinyAsrTranscriptAssembler {
  final List<TinyAsrWord> _committed = <TinyAsrWord>[];
  List<TinyAsrWord> _open = const <TinyAsrWord>[];
  List<TinyAsrWord> _tail = const <TinyAsrWord>[];
  double? _eouAt;
  double? _eouProbability;

  List<TinyAsrWord> get committedWords => List.unmodifiable(_committed);
  List<TinyAsrWord> get openWords => List.unmodifiable(_open);
  List<TinyAsrWord> get tailWords => List.unmodifiable(_tail);
  double? get endOfUtteranceAt => _eouAt;
  double? get endOfUtteranceProbability => _eouProbability;

  String get committedText => joinTinyAsrWords(_committed);

  String get partialText =>
      joinTinyAsrWords(<TinyAsrWord>[..._committed, ..._open, ..._tail]);

  /// Applies parsed [events] in order.
  void apply(Iterable<TinyAsrEvent> events) {
    for (final event in events) {
      switch (event) {
        case TinyAsrCommitEvent(:final words):
          _committed.addAll(words);
          _open = const <TinyAsrWord>[];
          _tail = const <TinyAsrWord>[];
        case TinyAsrReplaceEvent(:final words):
          _committed
            ..clear()
            ..addAll(words);
          _open = const <TinyAsrWord>[];
          _tail = const <TinyAsrWord>[];
        case TinyAsrPartialEvent(:final open, :final tail):
          _open = List<TinyAsrWord>.of(open);
          _tail = List<TinyAsrWord>.of(tail);
        case TinyAsrEouEvent(:final at, :final probability):
          _eouAt = at;
          _eouProbability = probability;
      }
    }
  }

  /// Parses raw JSON and applies any decoded events.
  List<TinyAsrEvent> applyJson(String? jsonString) {
    final events = parseTinyAsrEvents(jsonString);
    if (events.isNotEmpty) {
      apply(events);
    }
    return events;
  }

  /// Builds a snapshot suitable for emitting to UI listeners.
  TinyAsrPartialUpdate toPartialUpdate(String language) => TinyAsrPartialUpdate(
        language: language,
        partialText: partialText,
        committedWords: committedWords,
        openWords: openWords,
        tailWords: tailWords,
        endOfUtteranceAt: _eouAt,
        endOfUtteranceProbability: _eouProbability,
      );

  /// Clears all accumulated words and EOU state.
  void reset() {
    _committed.clear();
    _open = const <TinyAsrWord>[];
    _tail = const <TinyAsrWord>[];
    _eouAt = null;
    _eouProbability = null;
  }
}
