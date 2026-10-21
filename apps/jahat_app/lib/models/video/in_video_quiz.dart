import 'package:flutter/foundation.dart';

/// Represents an in-video quiz checkpoint that pauses video playback.
@immutable
class InVideoQuiz {
  final String id;
  final String lessonId;
  final int timestampSeconds;
  final int? timestampMilliseconds;
  final String questionText;
  final List<String> options;
  final int correctOptionIndex;
  final String? explanation;
  final int xpReward;
  final bool isMandatory;
  final int triggerToleranceSeconds;

  const InVideoQuiz({
    required this.id,
    required this.lessonId,
    required this.timestampSeconds,
    this.timestampMilliseconds,
    required this.questionText,
    required this.options,
    required this.correctOptionIndex,
    this.explanation,
    this.xpReward = 15,
    this.isMandatory = true,
    this.triggerToleranceSeconds = 1,
  });

  /// High precision timestamp in milliseconds (defaults to seconds * 1000).
  int get triggerMilliseconds =>
      timestampMilliseconds ?? (timestampSeconds * 1000);

  /// Checks if given video playback second matches this quiz timestamp within tolerance.
  bool isAtTimestamp({required int currentSeconds, int tolerance = 1}) =>
      (currentSeconds - timestampSeconds).abs() <= tolerance;

  /// Checks if given playback millisecond matches this quiz timestamp within tolerance.
  bool isAtTimestampMs({required int currentMs, int toleranceMs = 1000}) =>
      (currentMs - triggerMilliseconds).abs() <= toleranceMs;

  /// Verifies if chosen option index is correct.
  bool isCorrect(int optionIndex) => optionIndex == correctOptionIndex;

  InVideoQuiz copyWith({
    String? id,
    String? lessonId,
    int? timestampSeconds,
    int? timestampMilliseconds,
    String? questionText,
    List<String>? options,
    int? correctOptionIndex,
    String? explanation,
    int? xpReward,
    bool? isMandatory,
    int? triggerToleranceSeconds,
  }) {
    return InVideoQuiz(
      id: id ?? this.id,
      lessonId: lessonId ?? this.lessonId,
      timestampSeconds: timestampSeconds ?? this.timestampSeconds,
      timestampMilliseconds:
          timestampMilliseconds ?? this.timestampMilliseconds,
      questionText: questionText ?? this.questionText,
      options: options ?? this.options,
      correctOptionIndex: correctOptionIndex ?? this.correctOptionIndex,
      explanation: explanation ?? this.explanation,
      xpReward: xpReward ?? this.xpReward,
      isMandatory: isMandatory ?? this.isMandatory,
      triggerToleranceSeconds:
          triggerToleranceSeconds ?? this.triggerToleranceSeconds,
    );
  }

  factory InVideoQuiz.fromJson(Map<String, dynamic> json) {
    final rawOptions = json['options'];
    List<String> optionsList = [];
    if (rawOptions is List) {
      optionsList = rawOptions.map((opt) {
        if (opt is Map && opt['text'] != null) {
          return opt['text'].toString();
        }
        return opt.toString();
      }).toList();
    }

    final triggerSec =
        json['timestampSeconds'] ??
        json['triggerSec'] ??
        json['timestampSec'] ??
        0;

    final triggerMs =
        json['timestampMilliseconds'] ??
        json['triggerMs'] ??
        json['timestampMs'];

    return InVideoQuiz(
      id: json['id']?.toString() ?? '',
      lessonId: json['lessonId']?.toString() ?? '',
      timestampSeconds: (triggerSec is num) ? triggerSec.toInt() : 0,
      timestampMilliseconds: (triggerMs is num) ? triggerMs.toInt() : null,
      questionText:
          json['questionText']?.toString() ??
          json['question']?.toString() ??
          '',
      options: optionsList,
      correctOptionIndex: (json['correctOptionIndex'] is num)
          ? (json['correctOptionIndex'] as num).toInt()
          : 0,
      explanation: json['explanation']?.toString(),
      xpReward: (json['xpReward'] is num)
          ? (json['xpReward'] as num).toInt()
          : 15,
      isMandatory: json['isMandatory'] is bool
          ? json['isMandatory'] as bool
          : true,
      triggerToleranceSeconds: (json['triggerToleranceSeconds'] is num)
          ? (json['triggerToleranceSeconds'] as num).toInt()
          : 1,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'lessonId': lessonId,
      'timestampSeconds': timestampSeconds,
      if (timestampMilliseconds != null)
        'timestampMilliseconds': timestampMilliseconds,
      'questionText': questionText,
      'options': options,
      'correctOptionIndex': correctOptionIndex,
      if (explanation != null) 'explanation': explanation,
      'xpReward': xpReward,
      'isMandatory': isMandatory,
      'triggerToleranceSeconds': triggerToleranceSeconds,
    };
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is InVideoQuiz &&
          runtimeType == other.runtimeType &&
          id == other.id &&
          lessonId == other.lessonId &&
          timestampSeconds == other.timestampSeconds;

  @override
  int get hashCode => Object.hash(id, lessonId, timestampSeconds);

  @override
  String toString() =>
      'InVideoQuiz(id: $id, sec: $timestampSeconds, q: $questionText)';
}

/// Result of student submitting an answer to an InVideoQuiz.
@immutable
class InVideoQuizResult {
  final String quizId;
  final int selectedOptionIndex;
  final bool isCorrect;
  final int awardedXp;
  final String? explanation;
  final DateTime timestamp;

  const InVideoQuizResult({
    required this.quizId,
    required this.selectedOptionIndex,
    required this.isCorrect,
    required this.awardedXp,
    this.explanation,
    required this.timestamp,
  });

  factory InVideoQuizResult.fromJson(Map<String, dynamic> json) {
    return InVideoQuizResult(
      quizId: json['quizId']?.toString() ?? '',
      selectedOptionIndex: (json['selectedOptionIndex'] is num)
          ? (json['selectedOptionIndex'] as num).toInt()
          : 0,
      isCorrect: json['isCorrect'] == true,
      awardedXp: (json['awardedXp'] is num)
          ? (json['awardedXp'] as num).toInt()
          : 0,
      explanation: json['explanation']?.toString(),
      timestamp: json['timestamp'] != null
          ? DateTime.tryParse(json['timestamp'].toString()) ?? DateTime.now()
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'quizId': quizId,
      'selectedOptionIndex': selectedOptionIndex,
      'isCorrect': isCorrect,
      'awardedXp': awardedXp,
      if (explanation != null) 'explanation': explanation,
      'timestamp': timestamp.toIso8601String(),
    };
  }
}
