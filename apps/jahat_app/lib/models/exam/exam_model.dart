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

enum PaperUploadStatus {
  pending('PENDING'),
  uploading('UPLOADING'),
  uploaded('UPLOADED'),
  failed('FAILED');

  final String value;
  const PaperUploadStatus(this.value);

  static PaperUploadStatus fromString(String? val) {
    return PaperUploadStatus.values.firstWhere(
      (e) => e.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => PaperUploadStatus.pending,
    );
  }
}

/// Handwritten paper upload model.
@immutable
class PaperSubmission {
  final String? localPath;
  final String? remoteUrl;
  final int pageNumber;
  final PaperUploadStatus status;
  final double progress;
  final int? fileSizeBytes;
  final DateTime? uploadedAt;
  final String? errorMessage;

  const PaperSubmission({
    this.localPath,
    this.remoteUrl,
    this.pageNumber = 1,
    this.status = PaperUploadStatus.pending,
    this.progress = 0.0,
    this.fileSizeBytes,
    this.uploadedAt,
    this.errorMessage,
  });

  bool get isUploaded =>
      status == PaperUploadStatus.uploaded && remoteUrl != null;
  bool get isUploading => status == PaperUploadStatus.uploading;
  bool get hasFailed => status == PaperUploadStatus.failed;

  PaperSubmission copyWith({
    String? localPath,
    String? remoteUrl,
    int? pageNumber,
    PaperUploadStatus? status,
    double? progress,
    int? fileSizeBytes,
    DateTime? uploadedAt,
    String? errorMessage,
  }) {
    return PaperSubmission(
      localPath: localPath ?? this.localPath,
      remoteUrl: remoteUrl ?? this.remoteUrl,
      pageNumber: pageNumber ?? this.pageNumber,
      status: status ?? this.status,
      progress: progress ?? this.progress,
      fileSizeBytes: fileSizeBytes ?? this.fileSizeBytes,
      uploadedAt: uploadedAt ?? this.uploadedAt,
      errorMessage: errorMessage ?? this.errorMessage,
    );
  }

  factory PaperSubmission.fromJson(Map<String, dynamic> json) {
    return PaperSubmission(
      localPath: json['localPath'] as String?,
      remoteUrl: json['remoteUrl'] as String?,
      pageNumber: (json['pageNumber'] is num)
          ? (json['pageNumber'] as num).toInt()
          : 1,
      status: PaperUploadStatus.fromString(json['status']?.toString()),
      progress: (json['progress'] is num)
          ? (json['progress'] as num).toDouble()
          : 0.0,
      fileSizeBytes: (json['fileSizeBytes'] is num)
          ? (json['fileSizeBytes'] as num).toInt()
          : null,
      uploadedAt: json['uploadedAt'] != null
          ? DateTime.tryParse(json['uploadedAt'].toString())
          : null,
      errorMessage: json['errorMessage'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      if (localPath != null) 'localPath': localPath,
      if (remoteUrl != null) 'remoteUrl': remoteUrl,
      'pageNumber': pageNumber,
      'status': status.value,
      'progress': progress,
      if (fileSizeBytes != null) 'fileSizeBytes': fileSizeBytes,
      if (uploadedAt != null) 'uploadedAt': uploadedAt!.toIso8601String(),
      if (errorMessage != null) 'errorMessage': errorMessage,
    };
  }
}

/// Skill topic mastery evaluation.
@immutable
class SkillMastery {
  final String skillName;
  final int totalQuestions;
  final int correctQuestions;
  final double scorePercent;
  final double percentile;
  final bool isMastered;

  const SkillMastery({
    required this.skillName,
    required this.totalQuestions,
    required this.correctQuestions,
    required this.scorePercent,
    required this.percentile,
    required this.isMastered,
  });

  factory SkillMastery.fromJson(Map<String, dynamic> json) {
    final total = (json['totalQuestions'] is num)
        ? (json['totalQuestions'] as num).toInt()
        : 0;
    final correct = (json['correctQuestions'] is num)
        ? (json['correctQuestions'] as num).toInt()
        : 0;
    final score = (json['scorePercent'] is num)
        ? (json['scorePercent'] as num).toDouble()
        : (total > 0 ? (correct / total) * 100.0 : 0.0);
    final pctl = (json['percentile'] is num)
        ? (json['percentile'] as num).toDouble()
        : score;
    return SkillMastery(
      skillName: json['skillName']?.toString() ?? 'عمومی',
      totalQuestions: total,
      correctQuestions: correct,
      scorePercent: score,
      percentile: pctl,
      isMastered: json['isMastered'] == true || score >= 70.0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'skillName': skillName,
      'totalQuestions': totalQuestions,
      'correctQuestions': correctQuestions,
      'scorePercent': scorePercent,
      'percentile': percentile,
      'isMastered': isMastered,
    };
  }
}

/// Detailed question feedback in result scorecard.
@immutable
class QuestionAnswerFeedback {
  final String questionId;
  final String questionText;
  final QuestionType type;
  final SubmissionType submissionType;
  final String userAnswer;
  final String? correctAnswer;
  final bool isCorrect;
  final double earnedScore;
  final double maxScore;
  final String skillTag;
  final String? paperUrl;
  final String? explanation;

  const QuestionAnswerFeedback({
    required this.questionId,
    required this.questionText,
    required this.type,
    required this.submissionType,
    required this.userAnswer,
    this.correctAnswer,
    required this.isCorrect,
    required this.earnedScore,
    required this.maxScore,
    this.skillTag = 'عمومی',
    this.paperUrl,
    this.explanation,
  });

  factory QuestionAnswerFeedback.fromJson(Map<String, dynamic> json) {
    return QuestionAnswerFeedback(
      questionId: json['questionId']?.toString() ?? '',
      questionText: json['questionText']?.toString() ?? '',
      type: QuestionType.fromString(json['type']?.toString()),
      submissionType: SubmissionType.fromString(
        json['submissionType']?.toString(),
      ),
      userAnswer: json['userAnswer']?.toString() ?? '',
      correctAnswer: json['correctAnswer']?.toString(),
      isCorrect: json['isCorrect'] == true,
      earnedScore: (json['earnedScore'] is num)
          ? (json['earnedScore'] as num).toDouble()
          : 0.0,
      maxScore: (json['maxScore'] is num)
          ? (json['maxScore'] as num).toDouble()
          : 1.0,
      skillTag: json['skillTag']?.toString() ?? 'عمومی',
      paperUrl: json['paperUrl']?.toString(),
      explanation: json['explanation']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'questionId': questionId,
      'questionText': questionText,
      'type': type.value,
      'submissionType': submissionType.value,
      'userAnswer': userAnswer,
      if (correctAnswer != null) 'correctAnswer': correctAnswer,
      'isCorrect': isCorrect,
      'earnedScore': earnedScore,
      'maxScore': maxScore,
      'skillTag': skillTag,
      if (paperUrl != null) 'paperUrl': paperUrl,
      if (explanation != null) 'explanation': explanation,
    };
  }
}

/// Comprehensive exam report model with skill percentiles & detailed breakdown.
@immutable
class ExamReportDetail {
  final String submissionId;
  final String examId;
  final String examTitle;
  final double studentScore;
  final double maxScore;
  final double percentage;
  final double percentileRank;
  final bool passed;
  final int xpEarned;
  final int gemsEarned;
  final List<SkillMastery> skillMasteries;
  final List<QuestionAnswerFeedback> questionFeedbacks;
  final String? remedialLessonId;
  final String? summary;

  const ExamReportDetail({
    required this.submissionId,
    required this.examId,
    required this.examTitle,
    required this.studentScore,
    required this.maxScore,
    required this.percentage,
    required this.percentileRank,
    required this.passed,
    this.xpEarned = 0,
    this.gemsEarned = 0,
    this.skillMasteries = const [],
    this.questionFeedbacks = const [],
    this.remedialLessonId,
    this.summary,
  });

  factory ExamReportDetail.fromJson(Map<String, dynamic> json) {
    final rawSkills = json['skillMasteries'] as List<dynamic>? ?? [];
    final rawFeedbacks = json['questionFeedbacks'] as List<dynamic>? ?? [];

    final rawStudentScore = json['studentScore'] ?? json['totalScore'];
    final studentScore = (rawStudentScore is num)
        ? rawStudentScore.toDouble()
        : double.tryParse(rawStudentScore?.toString() ?? '') ?? 0.0;
    final rawMaxScore = json['maxScore'];
    final maxScore = (rawMaxScore is num)
        ? rawMaxScore.toDouble()
        : double.tryParse(rawMaxScore?.toString() ?? '') ?? 100.0;
    final percentage = (json['percentage'] is num)
        ? (json['percentage'] as num).toDouble()
        : (maxScore > 0 ? (studentScore / maxScore) * 100.0 : 0.0);
    final percentile = (json['percentileRank'] is num)
        ? (json['percentileRank'] as num).toDouble()
        : percentage.clamp(1.0, 99.0);

    return ExamReportDetail(
      submissionId:
          json['submissionId']?.toString() ?? json['id']?.toString() ?? '',
      examId: json['examId']?.toString() ?? '',
      examTitle: json['examTitle']?.toString() ?? '',
      studentScore: studentScore,
      maxScore: maxScore,
      percentage: percentage,
      percentileRank: percentile,
      passed:
          json['passed'] == true ||
          json['isPassed'] == true ||
          percentage >= 60.0,
      xpEarned: (json['xpEarned'] is num)
          ? (json['xpEarned'] as num).toInt()
          : 100,
      gemsEarned: (json['gemsEarned'] is num)
          ? (json['gemsEarned'] as num).toInt()
          : 10,
      skillMasteries: rawSkills
          .map((s) => SkillMastery.fromJson(s as Map<String, dynamic>))
          .toList(),
      questionFeedbacks: rawFeedbacks
          .map(
            (f) => QuestionAnswerFeedback.fromJson(f as Map<String, dynamic>),
          )
          .toList(),
      remedialLessonId: json['remedialLessonId']?.toString(),
      summary: json['summary']?.toString() ?? json['feedback']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'submissionId': submissionId,
      'examId': examId,
      'examTitle': examTitle,
      'studentScore': studentScore,
      'maxScore': maxScore,
      'percentage': percentage,
      'percentileRank': percentileRank,
      'passed': passed,
      'xpEarned': xpEarned,
      'gemsEarned': gemsEarned,
      'skillMasteries': skillMasteries.map((s) => s.toJson()).toList(),
      'questionFeedbacks': questionFeedbacks.map((f) => f.toJson()).toList(),
      if (remedialLessonId != null) 'remedialLessonId': remedialLessonId,
      if (summary != null) 'summary': summary,
    };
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
  final String skillTag;
  final String? explanation;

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
    this.skillTag = 'عمومی',
    this.explanation,
  });

  bool checkAnswer(String? answer) {
    if (answer == null || answer.trim().isEmpty) return false;
    final trimmed = answer.trim();
    if (submissionType == SubmissionType.paperUpload) {
      return trimmed.isNotEmpty;
    }
    if (correctAnswer == null) return true;
    final normalizedExpected = correctAnswer!.trim().toLowerCase();
    final normalizedInput = trimmed.toLowerCase();

    if (type == QuestionType.trueFalse) {
      if ((normalizedExpected == 'true' ||
              normalizedExpected == '1' ||
              normalizedExpected == 'صحیح' ||
              normalizedExpected == 'درست') &&
          (normalizedInput == 'true' ||
              normalizedInput == '1' ||
              normalizedInput == 'صحیح' ||
              normalizedInput == 'درست')) {
        return true;
      }
      if ((normalizedExpected == 'false' ||
              normalizedExpected == '0' ||
              normalizedExpected == 'غلط' ||
              normalizedExpected == 'نادرست') &&
          (normalizedInput == 'false' ||
              normalizedInput == '0' ||
              normalizedInput == 'غلط' ||
              normalizedInput == 'نادرست')) {
        return true;
      }
      return normalizedExpected == normalizedInput;
    }

    return normalizedExpected == normalizedInput;
  }

  ExamQuestion copyWith({
    String? id,
    String? examId,
    String? questionText,
    String? mediaUrl,
    QuestionType? type,
    SubmissionType? submissionType,
    List<Map<String, String>>? options,
    String? correctAnswer,
    double? score,
    int? damagePoints,
    int? order,
    String? skillTag,
    String? explanation,
  }) {
    return ExamQuestion(
      id: id ?? this.id,
      examId: examId ?? this.examId,
      questionText: questionText ?? this.questionText,
      mediaUrl: mediaUrl ?? this.mediaUrl,
      type: type ?? this.type,
      submissionType: submissionType ?? this.submissionType,
      options: options ?? this.options,
      correctAnswer: correctAnswer ?? this.correctAnswer,
      score: score ?? this.score,
      damagePoints: damagePoints ?? this.damagePoints,
      order: order ?? this.order,
      skillTag: skillTag ?? this.skillTag,
      explanation: explanation ?? this.explanation,
    );
  }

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
      questionText: json['questionText']?.toString() ?? '',
      mediaUrl: json['mediaUrl']?.toString(),
      type: QuestionType.fromString(json['type']?.toString()),
      submissionType: SubmissionType.fromString(
        json['submissionType']?.toString(),
      ),
      options: parsedOptions,
      correctAnswer: json['correctAnswer']?.toString(),
      score: (json['score'] is num) ? (json['score'] as num).toDouble() : 1.0,
      damagePoints: (json['damagePoints'] is num)
          ? (json['damagePoints'] as num).toInt()
          : 25,
      order: (json['order'] is num) ? (json['order'] as num).toInt() : 1,
      skillTag: json['skillTag']?.toString() ?? 'عمومی',
      explanation:
          json['explanation']?.toString() ?? json['rubric']?.toString(),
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
      'skillTag': skillTag,
      if (explanation != null) 'explanation': explanation,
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

  /// Duration in seconds.
  int? get durationSeconds => durationMin > 0 ? durationMin * 60 : null;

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

  ExamDetail copyWith({
    String? id,
    String? courseId,
    String? title,
    String? description,
    ExamType? type,
    ExamDifficulty? difficulty,
    PredefinedBossType? bossType,
    int durationMin = 30,
    double passScore = 60.0,
    int xpReward = 100,
    List<ExamQuestion>? questions,
  }) {
    return ExamDetail(
      id: id ?? this.id,
      courseId: courseId ?? this.courseId,
      title: title ?? this.title,
      description: description ?? this.description,
      type: type ?? this.type,
      difficulty: difficulty ?? this.difficulty,
      bossType: bossType ?? this.bossType,
      durationMin: durationMin,
      passScore: passScore,
      xpReward: xpReward,
      questions: questions ?? this.questions,
    );
  }

  factory ExamDetail.fromJson(Map<String, dynamic> json) {
    final rawQuestions = json['questions'] as List<dynamic>? ?? [];
    final questions =
        rawQuestions
            .map((q) => ExamQuestion.fromJson(q as Map<String, dynamic>))
            .toList()
          ..sort((a, b) => a.order.compareTo(b.order));

    final rawDuration = json['durationMin'] ?? json['durationMinutes'];
    final durationMin = (rawDuration is num)
        ? rawDuration.toInt()
        : int.tryParse(rawDuration?.toString() ?? '') ?? 30;
    final rawPass = json['passScore'];
    final passScore = (rawPass is num)
        ? rawPass.toDouble()
        : double.tryParse(rawPass?.toString() ?? '') ?? 60.0;
    final rawXp = json['xpReward'];
    final xpReward = (rawXp is num)
        ? rawXp.toInt()
        : int.tryParse(rawXp?.toString() ?? '') ?? 100;

    return ExamDetail(
      id: json['id']?.toString() ?? '',
      courseId: json['courseId']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString(),
      type: ExamType.fromString(json['type']?.toString()),
      difficulty: ExamDifficulty.fromString(
        (json['difficulty'] ?? json['assignedDiff'])?.toString(),
      ),
      bossType: (json['bossType'] ?? json['assignedBoss']) != null
          ? PredefinedBossType.fromString(
              (json['bossType'] ?? json['assignedBoss']).toString(),
            )
          : null,
      durationMin: durationMin,
      passScore: passScore,
      xpReward: xpReward,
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
