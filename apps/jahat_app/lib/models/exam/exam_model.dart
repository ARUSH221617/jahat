import 'package:flutter/foundation.dart';
import 'boss_battle_state.dart';

enum ExamType {
  miniExam('MINI_EXAM'),
  chapterExam('CHAPTER_EXAM'),
  bossBattle('BOSS_BATTLE'),
  finalExam('FINAL_EXAM');

  final String value;
  const ExamType(this.value);

  static ExamType fromString(String? val) {
    return ExamType.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => ExamType.miniExam,
    );
  }
}

enum ExamDifficulty {
  easy('EASY'),
  medium('MEDIUM'),
  hard('HARD'),
  boss('BOSS');

  final String value;
  const ExamDifficulty(this.value);

  static ExamDifficulty fromString(String? val) {
    return ExamDifficulty.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => ExamDifficulty.medium,
    );
  }
}

enum QuestionType {
  trueFalse('TRUE_FALSE'),
  multipleChoice('MULTIPLE_CHOICE'),
  shortAnswer('SHORT_ANSWER'),
  descriptive('DESCRIPTIVE');

  final String value;
  const QuestionType(this.value);

  static QuestionType fromString(String? val) {
    return QuestionType.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => QuestionType.multipleChoice,
    );
  }
}

enum SubmissionType {
  inAppInput('IN_APP_INPUT'),
  paperUpload('PAPER_UPLOAD');

  final String value;
  const SubmissionType(this.value);

  static SubmissionType fromString(String? val) {
    return SubmissionType.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => SubmissionType.inAppInput,
    );
  }
}

/// Model for an individual question inside an exam.
@immutable
class ExamQuestion {
  final String id;
  final String examId;
  final String questionText;
  final String? mediaUrl;
  final QuestionType type;
  final SubmissionType submissionType;
  final List<Map<String, String>> options;
  final String? correctAnswer;
  final double score;
  final int damagePoints;
  final int order;

  const ExamQuestion({
    required this.id,
    required this.examId,
    required this.questionText,
    this.mediaUrl,
    required this.type,
    this.submissionType = SubmissionType.inAppInput,
    this.options = const [],
    this.correctAnswer,
    this.score = 1.0,
    this.damagePoints = 25,
    this.order = 1,
  });

  factory ExamQuestion.fromJson(Map<String, dynamic> json) {
    final rawOptions = json['options'] as List<dynamic>? ?? [];
    final parsedOptions = rawOptions.map((opt) {
      if (opt is Map) {
        return {
          'id': opt['id']?.toString() ?? '',
          'text': opt['text']?.toString() ?? '',
        };
      }
      return {'id': '', 'text': opt.toString()};
    }).toList();

    return ExamQuestion(
      id: json['id']?.toString() ?? '',
      examId: json['examId']?.toString() ?? '',
      questionText: json['questionText'] ?? '',
      mediaUrl: json['mediaUrl'],
      type: QuestionType.fromString(json['type']?.toString()),
      submissionType:
          SubmissionType.fromString(json['submissionType']?.toString()),
      options: parsedOptions,
      correctAnswer: json['correctAnswer'],
      score: (json['score'] is num) ? (json['score'] as num).toDouble() : 1.0,
      damagePoints: (json['damagePoints'] is num)
          ? (json['damagePoints'] as num).toInt()
          : 25,
      order: (json['order'] is num) ? (json['order'] as num).toInt() : 1,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'examId': examId,
      'questionText': questionText,
      if (mediaUrl != null) 'mediaUrl': mediaUrl,
      'type': type.value,
      'submissionType': submissionType.value,
      'options': options,
      if (correctAnswer != null) 'correctAnswer': correctAnswer,
      'score': score,
      'damagePoints': damagePoints,
      'order': order,
    };
  }
}

/// Comprehensive exam model matching Core API OpenAPI contract.
@immutable
class ExamDetail {
  final String id;
  final String courseId;
  final String title;
  final String? description;
  final ExamType type;
  final ExamDifficulty difficulty;
  final PredefinedBossType? bossType;
  final int durationMin;
  final double passScore;
  final int xpReward;
  final List<ExamQuestion> questions;

  const ExamDetail({
    required this.id,
    required this.courseId,
    required this.title,
    this.description,
    required this.type,
    this.difficulty = ExamDifficulty.medium,
    this.bossType,
    this.durationMin = 30,
    this.passScore = 60.0,
    this.xpReward = 100,
    this.questions = const [],
  });

  factory ExamDetail.fromJson(Map<String, dynamic> json) {
    final rawQuestions = json['questions'] as List<dynamic>? ?? [];
    final questions = rawQuestions
        .map((q) => ExamQuestion.fromJson(q as Map<String, dynamic>))
        .toList()
      ..sort((a, b) => a.order.compareTo(b.order));

    return ExamDetail(
      id: json['id']?.toString() ?? '',
      courseId: json['courseId']?.toString() ?? '',
      title: json['title'] ?? '',
      description: json['description'],
      type: ExamType.fromString(json['type']?.toString()),
      difficulty: ExamDifficulty.fromString(json['difficulty']?.toString()),
      bossType: json['bossType'] != null
          ? PredefinedBossType.fromString(json['bossType'].toString())
          : null,
      durationMin: (json['durationMin'] is num)
          ? (json['durationMin'] as num).toInt()
          : 30,
      passScore: (json['passScore'] is num)
          ? (json['passScore'] as num).toDouble()
          : 60.0,
      xpReward:
          (json['xpReward'] is num) ? (json['xpReward'] as num).toInt() : 100,
      questions: questions,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'courseId': courseId,
      'title': title,
      if (description != null) 'description': description,
      'type': type.value,
      'difficulty': difficulty.value,
      if (bossType != null) 'bossType': bossType!.value,
      'durationMin': durationMin,
      'passScore': passScore,
      'xpReward': xpReward,
      'questions': questions.map((q) => q.toJson()).toList(),
    };
  }
}
