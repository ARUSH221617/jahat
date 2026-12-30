/// Base exception thrown by `tinyasr_flutter`.
class TinyAsrException implements Exception {
  const TinyAsrException(this.message, {this.cause});

  final String message;
  final Object? cause;

  @override
  String toString() {
    if (cause == null) return 'TinyAsrException: $message';
    return 'TinyAsrException: $message (cause: $cause)';
  }
}

/// Thrown when the prebuilt native TinyASR dynamic library cannot be loaded.
class TinyAsrLibraryNotFoundException extends TinyAsrException {
  const TinyAsrLibraryNotFoundException(super.message, {super.cause});

  @override
  String toString() {
    if (cause == null) return 'TinyAsrLibraryNotFoundException: $message';
    return 'TinyAsrLibraryNotFoundException: $message (cause: $cause)';
  }
}

/// Thrown when loading an ASR, VAD, paragraph, or LID model fails.
class TinyAsrModelLoadException extends TinyAsrException {
  const TinyAsrModelLoadException(super.message, {super.cause});

  @override
  String toString() {
    if (cause == null) return 'TinyAsrModelLoadException: $message';
    return 'TinyAsrModelLoadException: $message (cause: $cause)';
  }
}

/// A single timed word token emitted by TinyASR ABI v10.
class TinyAsrWord {
  const TinyAsrWord({
    required this.text,
    required this.start,
    required this.end,
    this.join = false,
  });

  factory TinyAsrWord.fromJson(Map<String, dynamic> json) {
    final text = json['text']?.toString() ?? '';
    final startNum = json['start'];
    final endNum = json['end'];
    return TinyAsrWord(
      text: text,
      start: startNum is num ? startNum.toDouble() : 0.0,
      end: endNum is num ? endNum.toDouble() : 0.0,
      join: json['join'] == true,
    );
  }

  final String text;
  final double start;
  final double end;

  /// When `true`, this token attaches directly to the preceding token without
  /// inserting a separating space (used by optional `tinypar` newline tokens).
  final bool join;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'text': text,
        'start': start,
        'end': end,
        if (join) 'join': true,
      };

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is TinyAsrWord &&
        other.text == text &&
        other.start == start &&
        other.end == end &&
        other.join == join;
  }

  @override
  int get hashCode => Object.hash(text, start, end, join);

  @override
  String toString() =>
      'TinyAsrWord(text: "$text", start: $start, end: $end${join ? ", join: true" : ""})';
}

/// A live partial transcript update emitted during streaming recognition.
class TinyAsrPartialUpdate {
  const TinyAsrPartialUpdate({
    required this.language,
    required this.partialText,
    required this.committedWords,
    required this.openWords,
    required this.tailWords,
    this.endOfUtteranceAt,
    this.endOfUtteranceProbability,
  });

  final String language;
  final String partialText;
  final List<TinyAsrWord> committedWords;
  final List<TinyAsrWord> openWords;
  final List<TinyAsrWord> tailWords;
  final double? endOfUtteranceAt;
  final double? endOfUtteranceProbability;

  /// Whether end-of-utterance has been detected in this session.
  bool get hasEndOfUtterance => endOfUtteranceAt != null;

  @override
  String toString() =>
      'TinyAsrPartialUpdate(lang: $language, text: "$partialText", eou: $endOfUtteranceAt)';
}

/// Final transcription result returned by `finishStream` or `transcribePcm16`.
class TinyAsrTranscription {
  const TinyAsrTranscription({
    required this.language,
    required this.text,
    required this.words,
    required this.isSecondPass,
  });

  final String language;
  final String text;
  final List<TinyAsrWord> words;
  final bool isSecondPass;

  double get durationSeconds {
    if (words.isEmpty) return 0.0;
    return words.last.end;
  }

  @override
  String toString() =>
      'TinyAsrTranscription(lang: $language, words: ${words.length}, text: "$text")';
}

/// Result of TinyLID spoken language identification.
class TinyLidResult {
  const TinyLidResult({
    required this.language,
    required this.probability,
  });

  final String language;
  final double probability;

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is TinyLidResult &&
        other.language == language &&
        other.probability == probability;
  }

  @override
  int get hashCode => Object.hash(language, probability);

  @override
  String toString() =>
      'TinyLidResult(language: $language, probability: ${probability.toStringAsFixed(3)})';
}
