import 'package:flutter/foundation.dart';

/// Represents an in-video quiz checkpoint that pauses video playback.
@immutable
class InVideoQuiz {
  final String id;
  final String lessonId;
  final int timestampSeconds;
  final String questionText;
  final List<String> options;
  final int correctOptionIndex;
  final String? explanation;
  final int xpReward;

  const InVideoQuiz({
    required this.id,
    required this.lessonId,
    required this.timestampSeconds,
    required this.questionText,
    required this.options,
    required this.correctOptionIndex,
    this.explanation,
    this.xpReward = 15,
  });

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

    final triggerSec = json['timestampSeconds'] ??
        json['triggerSec'] ??
        json['timestampSec'] ??
        0;

    return InVideoQuiz(
      id: json['id']?.toString() ?? '',
      lessonId: json['lessonId']?.toString() ?? '',
      timestampSeconds: (triggerSec is num) ? triggerSec.toInt() : 0,
      questionText: json['questionText'] ?? json['question'] ?? '',
      options: optionsList,
      correctOptionIndex: (json['correctOptionIndex'] is num)
          ? (json['correctOptionIndex'] as num).toInt()
          : 0,
      explanation: json['explanation'],
      xpReward:
          (json['xpReward'] is num) ? (json['xpReward'] as num).toInt() : 15,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'lessonId': lessonId,
      'timestampSeconds': timestampSeconds,
      'questionText': questionText,
      'options': options,
      'correctOptionIndex': correctOptionIndex,
      if (explanation != null) 'explanation': explanation,
      'xpReward': xpReward,
    };
  }
}
