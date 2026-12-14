import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';

/// Student mastery levels for topics and skills.
enum MasteryLevel {
  mastered('MASTERED', 'تسلط کامل'),
  needsPractice('NEEDS_PRACTICE', 'نیاز به تمرین'),
  criticalWeakness('CRITICAL_WEAKNESS', 'نقطه ضعف بحرانی');

  final String value;
  final String label;
  const MasteryLevel(this.value, this.label);

  static MasteryLevel fromScore(num score) {
    if (score >= 80) return MasteryLevel.mastered;
    if (score >= 50) return MasteryLevel.needsPractice;
    return MasteryLevel.criticalWeakness;
  }

  String get persianTitle => label;

  Color get color {
    switch (this) {
      case MasteryLevel.mastered:
        return JahatColors.masteryMastered;
      case MasteryLevel.needsPractice:
        return JahatColors.masteryNeedsPractice;
      case MasteryLevel.criticalWeakness:
        return JahatColors.masteryCriticalWeakness;
    }
  }

  static MasteryLevel fromString(String? val) {
    if (val == null || val.isEmpty) return MasteryLevel.needsPractice;
    final normalized = val.trim().toUpperCase();
    if (normalized == 'MASTERED' ||
        normalized == 'FULL_MASTERY' ||
        val == 'تسلط کامل') {
      return MasteryLevel.mastered;
    }
    if (normalized == 'CRITICAL_WEAKNESS' ||
        normalized == 'CRITICAL' ||
        normalized == 'WEAK' ||
        normalized == 'WEAKNESS' ||
        val == 'نقطه ضعف بحرانی') {
      return MasteryLevel.criticalWeakness;
    }
    return MasteryLevel.needsPractice;
  }
}

/// Detailed topic mastery record.
@immutable
class TopicMastery {
  final String topicId;
  final String topicName;
  final MasteryLevel masteryLevel;
  final double masteryScore; // 0.0 - 100.0
  final DateTime lastUpdated;
  final int practiceCount;
  final bool isPassedReassessment;
  final double? reassessmentScore;
  final String? subject;
  final int totalQuestions;
  final int correctQuestions;

  TopicMastery({
    required this.topicId,
    required this.topicName,
    this.masteryLevel = MasteryLevel.needsPractice,
    this.masteryScore = 0.0,
    DateTime? lastUpdated,
    DateTime? lastAssessedAt,
    this.practiceCount = 0,
    this.isPassedReassessment = false,
    this.reassessmentScore,
    this.subject,
    this.totalQuestions = 0,
    this.correctQuestions = 0,
  }) : lastUpdated = lastUpdated ?? lastAssessedAt ?? DateTime.now();

  bool get isMastered => masteryLevel == MasteryLevel.mastered;
  DateTime get lastAssessedAt => lastUpdated;
  double get accuracyPercent =>
      totalQuestions > 0 ? (correctQuestions / totalQuestions) * 100 : 0.0;

  TopicMastery copyWith({
    String? topicId,
    String? topicName,
    MasteryLevel? masteryLevel,
    double? masteryScore,
    DateTime? lastUpdated,
    DateTime? lastAssessedAt,
    int? practiceCount,
    bool? isPassedReassessment,
    double? reassessmentScore,
    String? subject,
    int? totalQuestions,
    int? correctQuestions,
  }) {
    return TopicMastery(
      topicId: topicId ?? this.topicId,
      topicName: topicName ?? this.topicName,
      masteryLevel: masteryLevel ?? this.masteryLevel,
      masteryScore: masteryScore ?? this.masteryScore,
      lastUpdated: lastUpdated ?? lastAssessedAt ?? this.lastUpdated,
      practiceCount: practiceCount ?? this.practiceCount,
      isPassedReassessment: isPassedReassessment ?? this.isPassedReassessment,
      reassessmentScore: reassessmentScore ?? this.reassessmentScore,
      subject: subject ?? this.subject,
      totalQuestions: totalQuestions ?? this.totalQuestions,
      correctQuestions: correctQuestions ?? this.correctQuestions,
    );
  }

  factory TopicMastery.fromJson(Map<String, dynamic> json) {
    return TopicMastery(
      topicId: json['topicId']?.toString() ?? json['id']?.toString() ?? '',
      topicName:
          json['topicName']?.toString() ?? json['title']?.toString() ?? '',
      masteryLevel: MasteryLevel.fromString(json['masteryLevel']?.toString()),
      masteryScore: (json['masteryScore'] is num)
          ? (json['masteryScore'] as num).toDouble()
          : 0.0,
      lastUpdated: json['lastUpdated'] != null
          ? DateTime.tryParse(json['lastUpdated'].toString()) ?? DateTime.now()
          : json['lastAssessedAt'] != null
          ? DateTime.tryParse(json['lastAssessedAt'].toString()) ??
                DateTime.now()
          : DateTime.now(),
      practiceCount: (json['practiceCount'] is num)
          ? (json['practiceCount'] as num).toInt()
          : 0,
      isPassedReassessment: json['isPassedReassessment'] == true,
      reassessmentScore: (json['reassessmentScore'] is num)
          ? (json['reassessmentScore'] as num).toDouble()
          : null,
      subject: json['subject']?.toString(),
      totalQuestions: (json['totalQuestions'] is num)
          ? (json['totalQuestions'] as num).toInt()
          : 0,
      correctQuestions: (json['correctQuestions'] is num)
          ? (json['correctQuestions'] as num).toInt()
          : 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'topicId': topicId,
      'topicName': topicName,
      'masteryLevel': masteryLevel.value,
      'masteryScore': masteryScore,
      'lastUpdated': lastUpdated.toIso8601String(),
      'practiceCount': practiceCount,
      'isPassedReassessment': isPassedReassessment,
      if (reassessmentScore != null) 'reassessmentScore': reassessmentScore,
      if (subject != null) 'subject': subject,
      'totalQuestions': totalQuestions,
      'correctQuestions': correctQuestions,
      'accuracyPercent': accuracyPercent,
    };
  }
}

/// Item on the weakness heatmap showing error density and current mastery.
@immutable
class WeaknessHeatmapItem {
  final String topicId;
  final String topicName;
  final String subject;
  final double errorRate; // 0.0 - 1.0
  final double masteryScore; // 0.0 - 100.0
  final MasteryLevel masteryLevel;
  final int mistakeCount;
  final String? suggestedRemedialActionId;

  const WeaknessHeatmapItem({
    required this.topicId,
    required this.topicName,
    this.subject = 'ریاضیات',
    this.errorRate = 0.0,
    this.masteryScore = 0.0,
    this.masteryLevel = MasteryLevel.needsPractice,
    this.mistakeCount = 0,
    this.suggestedRemedialActionId,
  });

  double get scorePercentage => masteryScore;

  WeaknessHeatmapItem copyWith({
    String? topicId,
    String? topicName,
    String? subject,
    double? errorRate,
    double? masteryScore,
    double? scorePercentage,
    MasteryLevel? masteryLevel,
    int? mistakeCount,
    String? suggestedRemedialActionId,
  }) {
    return WeaknessHeatmapItem(
      topicId: topicId ?? this.topicId,
      topicName: topicName ?? this.topicName,
      subject: subject ?? this.subject,
      errorRate: errorRate ?? this.errorRate,
      masteryScore: scorePercentage ?? masteryScore ?? this.masteryScore,
      masteryLevel: masteryLevel ?? this.masteryLevel,
      mistakeCount: mistakeCount ?? this.mistakeCount,
      suggestedRemedialActionId:
          suggestedRemedialActionId ?? this.suggestedRemedialActionId,
    );
  }

  factory WeaknessHeatmapItem.fromJson(Map<String, dynamic> json) {
    return WeaknessHeatmapItem(
      topicId: json['topicId']?.toString() ?? '',
      topicName: json['topicName']?.toString() ?? '',
      subject: json['subject']?.toString() ?? 'عمومی',
      errorRate: (json['errorRate'] is num)
          ? (json['errorRate'] as num).toDouble()
          : 0.0,
      masteryScore: (json['masteryScore'] is num)
          ? (json['masteryScore'] as num).toDouble()
          : 0.0,
      masteryLevel: MasteryLevel.fromString(json['masteryLevel']?.toString()),
      mistakeCount: (json['mistakeCount'] is num)
          ? (json['mistakeCount'] as num).toInt()
          : 0,
      suggestedRemedialActionId: json['suggestedRemedialActionId']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'topicId': topicId,
      'topicName': topicName,
      'subject': subject,
      'errorRate': errorRate,
      'masteryScore': masteryScore,
      'masteryLevel': masteryLevel.value,
      'mistakeCount': mistakeCount,
      if (suggestedRemedialActionId != null)
        'suggestedRemedialActionId': suggestedRemedialActionId,
    };
  }
}

/// Concise micro-lesson card addressing a specific concept gap.
@immutable
class MicroLessonCard {
  final String id;
  final String topicId;
  final String title;
  final String summary;
  final String keyTakeaway;
  final int estimatedReadMinutes;
  final String? formulaOrCode;
  final bool isCompleted;

  const MicroLessonCard({
    required this.id,
    required this.topicId,
    required this.title,
    String? summary,
    String? summaryTip,
    String? keyTakeaway,
    String? commonMistakeWarning,
    this.estimatedReadMinutes = 3,
    String? formulaOrCode,
    String? keyFormula,
    this.isCompleted = false,
  }) : summary = summary ?? summaryTip ?? '',
       keyTakeaway = keyTakeaway ?? commonMistakeWarning ?? '',
       formulaOrCode = formulaOrCode ?? keyFormula;

  String? get keyFormula => formulaOrCode;
  String get summaryTip => summary;
  String get commonMistakeWarning => keyTakeaway;

  MicroLessonCard copyWith({
    String? id,
    String? topicId,
    String? title,
    String? summary,
    String? summaryTip,
    String? keyTakeaway,
    String? commonMistakeWarning,
    int? estimatedReadMinutes,
    String? formulaOrCode,
    String? keyFormula,
    bool? isCompleted,
  }) {
    return MicroLessonCard(
      id: id ?? this.id,
      topicId: topicId ?? this.topicId,
      title: title ?? this.title,
      summary: summary ?? summaryTip ?? this.summary,
      keyTakeaway: keyTakeaway ?? commonMistakeWarning ?? this.keyTakeaway,
      estimatedReadMinutes: estimatedReadMinutes ?? this.estimatedReadMinutes,
      formulaOrCode: formulaOrCode ?? keyFormula ?? this.formulaOrCode,
      isCompleted: isCompleted ?? this.isCompleted,
    );
  }

  factory MicroLessonCard.fromJson(Map<String, dynamic> json) {
    return MicroLessonCard(
      id: json['id']?.toString() ?? '',
      topicId: json['topicId']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      summary:
          json['summary']?.toString() ??
          json['summaryTip']?.toString() ??
          json['concept']?.toString() ??
          '',
      keyTakeaway:
          json['keyTakeaway']?.toString() ??
          json['commonMistakeWarning']?.toString() ??
          '',
      estimatedReadMinutes: (json['estimatedReadMinutes'] is num)
          ? (json['estimatedReadMinutes'] as num).toInt()
          : 3,
      formulaOrCode:
          json['formulaOrCode']?.toString() ?? json['keyFormula']?.toString(),
      isCompleted: json['isCompleted'] == true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'topicId': topicId,
      'title': title,
      'summary': summary,
      'summaryTip': summary,
      'keyTakeaway': keyTakeaway,
      'commonMistakeWarning': keyTakeaway,
      'estimatedReadMinutes': estimatedReadMinutes,
      if (formulaOrCode != null) 'formulaOrCode': formulaOrCode,
      if (formulaOrCode != null) 'keyFormula': formulaOrCode,
      'isCompleted': isCompleted,
    };
  }
}

/// Question for re-assessing topic mastery after completing interventions.
@immutable
class ReassessmentQuizQuestion {
  final String id;
  final String topicId;
  final String questionText;
  final List<String> options;
  final int correctOptionIndex;
  final String? explanation;

  const ReassessmentQuizQuestion({
    required this.id,
    required this.topicId,
    required this.questionText,
    required this.options,
    required this.correctOptionIndex,
    this.explanation,
  });

  ReassessmentQuizQuestion copyWith({
    String? id,
    String? topicId,
    String? questionText,
    List<String>? options,
    int? correctOptionIndex,
    String? explanation,
  }) {
    return ReassessmentQuizQuestion(
      id: id ?? this.id,
      topicId: topicId ?? this.topicId,
      questionText: questionText ?? this.questionText,
      options: options ?? this.options,
      correctOptionIndex: correctOptionIndex ?? this.correctOptionIndex,
      explanation: explanation ?? this.explanation,
    );
  }

  factory ReassessmentQuizQuestion.fromJson(Map<String, dynamic> json) {
    final rawOpts = json['options'];
    List<String> opts = [];
    if (rawOpts is List) {
      opts = rawOpts.map((e) {
        if (e is Map) {
          return e['text']?.toString() ?? e['id']?.toString() ?? e.toString();
        }
        return e.toString();
      }).toList();
    }
    return ReassessmentQuizQuestion(
      id: json['id']?.toString() ?? '',
      topicId: json['topicId']?.toString() ?? '',
      questionText: json['questionText']?.toString() ?? '',
      options: opts,
      correctOptionIndex: (json['correctOptionIndex'] is num)
          ? (json['correctOptionIndex'] as num).toInt()
          : 0,
      explanation: json['explanation']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'topicId': topicId,
      'questionText': questionText,
      'options': options,
      'correctOptionIndex': correctOptionIndex,
      if (explanation != null) 'explanation': explanation,
    };
  }
}

/// Outcome of a re-assessment quiz run.
@immutable
class ReassessmentQuizResult {
  final String topicId;
  final int totalQuestions;
  final int correctAnswers;
  final double scorePercent;
  final bool passed;
  final MasteryLevel newMasteryLevel;
  final double newMasteryScore;
  final DateTime submittedAt;
  final MasteryLevel? oldMasteryLevel;
  final int xpAwarded;

  const ReassessmentQuizResult({
    required this.topicId,
    required this.totalQuestions,
    required this.correctAnswers,
    required this.scorePercent,
    required this.passed,
    required this.newMasteryLevel,
    this.newMasteryScore = 0.0,
    required this.submittedAt,
    this.oldMasteryLevel,
    this.xpAwarded = 0,
  });

  double get scorePercentage => scorePercent;
  bool get isPassed => passed;
  DateTime get completedAt => submittedAt;

  ReassessmentQuizResult copyWith({
    String? topicId,
    int? totalQuestions,
    int? correctAnswers,
    double? scorePercent,
    double? scorePercentage,
    bool? passed,
    bool? isPassed,
    MasteryLevel? newMasteryLevel,
    double? newMasteryScore,
    DateTime? submittedAt,
    DateTime? completedAt,
    MasteryLevel? oldMasteryLevel,
    int? xpAwarded,
  }) {
    return ReassessmentQuizResult(
      topicId: topicId ?? this.topicId,
      totalQuestions: totalQuestions ?? this.totalQuestions,
      correctAnswers: correctAnswers ?? this.correctAnswers,
      scorePercent: scorePercentage ?? scorePercent ?? this.scorePercent,
      passed: isPassed ?? passed ?? this.passed,
      newMasteryLevel: newMasteryLevel ?? this.newMasteryLevel,
      newMasteryScore: newMasteryScore ?? this.newMasteryScore,
      submittedAt: completedAt ?? submittedAt ?? this.submittedAt,
      oldMasteryLevel: oldMasteryLevel ?? this.oldMasteryLevel,
      xpAwarded: xpAwarded ?? this.xpAwarded,
    );
  }

  factory ReassessmentQuizResult.fromJson(Map<String, dynamic> json) {
    return ReassessmentQuizResult(
      topicId: json['topicId']?.toString() ?? '',
      totalQuestions: (json['totalQuestions'] is num)
          ? (json['totalQuestions'] as num).toInt()
          : 0,
      correctAnswers: (json['correctAnswers'] is num)
          ? (json['correctAnswers'] as num).toInt()
          : 0,
      scorePercent: (json['scorePercent'] is num)
          ? (json['scorePercent'] as num).toDouble()
          : (json['scorePercentage'] is num)
          ? (json['scorePercentage'] as num).toDouble()
          : 0.0,
      passed: json['passed'] == true || json['isPassed'] == true,
      newMasteryLevel: MasteryLevel.fromString(
        json['newMasteryLevel']?.toString(),
      ),
      newMasteryScore: (json['newMasteryScore'] is num)
          ? (json['newMasteryScore'] as num).toDouble()
          : 0.0,
      submittedAt: json['submittedAt'] != null
          ? DateTime.tryParse(json['submittedAt'].toString()) ?? DateTime.now()
          : json['completedAt'] != null
          ? DateTime.tryParse(json['completedAt'].toString()) ?? DateTime.now()
          : DateTime.now(),
      oldMasteryLevel: json['oldMasteryLevel'] != null
          ? MasteryLevel.fromString(json['oldMasteryLevel']?.toString())
          : null,
      xpAwarded: (json['xpAwarded'] is num)
          ? (json['xpAwarded'] as num).toInt()
          : 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'topicId': topicId,
      'totalQuestions': totalQuestions,
      'correctAnswers': correctAnswers,
      'scorePercent': scorePercent,
      'passed': passed,
      'newMasteryLevel': newMasteryLevel.value,
      'newMasteryScore': newMasteryScore,
      'submittedAt': submittedAt.toIso8601String(),
      if (oldMasteryLevel != null) 'oldMasteryLevel': oldMasteryLevel!.value,
      'xpAwarded': xpAwarded,
    };
  }
}

/// Remedial action types recommended by AI tutor.
enum RemedialActionType {
  watchVideoSegment('WATCH_VIDEO_SEGMENT'),
  readBookPage('READ_BOOK_PAGE'),
  solvePracticeQuestions('SOLVE_PRACTICE_QUESTIONS'),
  askTutor('ASK_TUTOR'),
  microLesson('MICRO_LESSON'),
  scheduleSession('SCHEDULE_SESSION'),
  reassessmentQuiz('REASSESSMENT_QUIZ');

  final String value;
  const RemedialActionType(this.value);

  static const RemedialActionType quiz = RemedialActionType.reassessmentQuiz;
  static const RemedialActionType practice =
      RemedialActionType.solvePracticeQuestions;

  static RemedialActionType fromString(String? val) {
    if (val == null) return RemedialActionType.watchVideoSegment;
    final normalized = val.trim().toUpperCase();
    if (normalized == 'REASSESSMENT_QUIZ' || normalized == 'QUIZ') {
      return RemedialActionType.reassessmentQuiz;
    }
    if (normalized == 'PRACTICE' || normalized == 'SOLVE_PRACTICE_QUESTIONS') {
      return RemedialActionType.solvePracticeQuestions;
    }
    return RemedialActionType.values.firstWhere(
      (e) => e.value.toUpperCase() == normalized,
      orElse: () => RemedialActionType.watchVideoSegment,
    );
  }
}

/// Action item to address student learning gap.
@immutable
class RemedialAction {
  final String id;
  final RemedialActionType actionType;
  final String title;
  final String description;
  final String? topicId;
  final String? lessonId;
  final int? startSeconds;
  final int? endSeconds;
  final int? pdfPageNumber;
  final int? practiceQuestionCount;
  final bool isCompleted;
  final DateTime? scheduledAt;
  final MicroLessonCard? microLesson;

  const RemedialAction({
    this.id = '',
    required this.actionType,
    required this.title,
    required this.description,
    this.topicId,
    this.lessonId,
    this.startSeconds,
    this.endSeconds,
    this.pdfPageNumber,
    this.practiceQuestionCount,
    this.isCompleted = false,
    this.scheduledAt,
    this.microLesson,
  });

  RemedialActionType get type => actionType;

  RemedialAction copyWith({
    String? id,
    RemedialActionType? actionType,
    String? title,
    String? description,
    String? topicId,
    String? lessonId,
    int? startSeconds,
    int? endSeconds,
    int? pdfPageNumber,
    int? practiceQuestionCount,
    bool? isCompleted,
    DateTime? scheduledAt,
    MicroLessonCard? microLesson,
  }) {
    return RemedialAction(
      id: id ?? this.id,
      actionType: actionType ?? this.actionType,
      title: title ?? this.title,
      description: description ?? this.description,
      topicId: topicId ?? this.topicId,
      lessonId: lessonId ?? this.lessonId,
      startSeconds: startSeconds ?? this.startSeconds,
      endSeconds: endSeconds ?? this.endSeconds,
      pdfPageNumber: pdfPageNumber ?? this.pdfPageNumber,
      practiceQuestionCount:
          practiceQuestionCount ?? this.practiceQuestionCount,
      isCompleted: isCompleted ?? this.isCompleted,
      scheduledAt: scheduledAt ?? this.scheduledAt,
      microLesson: microLesson ?? this.microLesson,
    );
  }

  factory RemedialAction.fromJson(Map<String, dynamic> json) {
    final title = json['title']?.toString() ?? '';
    final rawId = json['id']?.toString();
    final id = (rawId != null && rawId.isNotEmpty)
        ? rawId
        : 'act_${title.hashCode.abs()}';

    return RemedialAction(
      id: id,
      actionType: RemedialActionType.fromString(json['actionType']?.toString()),
      title: title,
      description: json['description']?.toString() ?? '',
      topicId: json['topicId']?.toString(),
      lessonId: json['lessonId']?.toString(),
      startSeconds: (json['startSeconds'] is num)
          ? (json['startSeconds'] as num).toInt()
          : null,
      endSeconds: (json['endSeconds'] is num)
          ? (json['endSeconds'] as num).toInt()
          : null,
      pdfPageNumber: (json['pdfPageNumber'] is num)
          ? (json['pdfPageNumber'] as num).toInt()
          : null,
      practiceQuestionCount: (json['practiceQuestionCount'] is num)
          ? (json['practiceQuestionCount'] as num).toInt()
          : null,
      isCompleted: json['isCompleted'] == true,
      scheduledAt: json['scheduledAt'] != null
          ? DateTime.tryParse(json['scheduledAt'].toString())
          : null,
      microLesson: json['microLesson'] is Map<String, dynamic>
          ? MicroLessonCard.fromJson(
              json['microLesson'] as Map<String, dynamic>,
            )
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'actionType': actionType.value,
      'title': title,
      'description': description,
      if (topicId != null) 'topicId': topicId,
      if (lessonId != null) 'lessonId': lessonId,
      if (startSeconds != null) 'startSeconds': startSeconds,
      if (endSeconds != null) 'endSeconds': endSeconds,
      if (pdfPageNumber != null) 'pdfPageNumber': pdfPageNumber,
      if (practiceQuestionCount != null)
        'practiceQuestionCount': practiceQuestionCount,
      'isCompleted': isCompleted,
      if (scheduledAt != null) 'scheduledAt': scheduledAt!.toIso8601String(),
      if (microLesson != null) 'microLesson': microLesson!.toJson(),
    };
  }
}

/// Diagnostic report generated by AI service after exam submission.
@immutable
class ExamDiagnosticReport {
  final String? submissionId;
  final double overallScore;
  final String grade;
  final String summary;
  final List<String> strengths;
  final List<String> weaknesses;
  final List<RemedialAction> recommendations;
  final double? predictedExamScore;
  final List<TopicMastery> topicMasteries;
  final List<WeaknessHeatmapItem> heatmapItems;
  final List<MicroLessonCard> microLessons;
  final List<ReassessmentQuizQuestion> reassessmentQuestions;

  const ExamDiagnosticReport({
    this.submissionId,
    required this.overallScore,
    required this.grade,
    required this.summary,
    this.strengths = const [],
    this.weaknesses = const [],
    this.recommendations = const [],
    this.predictedExamScore,
    List<TopicMastery> topicMasteries = const [],
    List<TopicMastery>? topics,
    this.heatmapItems = const [],
    this.microLessons = const [],
    this.reassessmentQuestions = const [],
  }) : topicMasteries = topics ?? topicMasteries;

  List<RemedialAction> get actions => recommendations;
  double? get predictedScore => predictedExamScore;
  List<TopicMastery> get topics => topicMasteries;

  ExamDiagnosticReport copyWith({
    String? submissionId,
    double? overallScore,
    String? grade,
    String? summary,
    List<String>? strengths,
    List<String>? weaknesses,
    List<RemedialAction>? recommendations,
    List<RemedialAction>? actions,
    double? predictedExamScore,
    double? predictedScore,
    List<TopicMastery>? topicMasteries,
    List<WeaknessHeatmapItem>? heatmapItems,
    List<MicroLessonCard>? microLessons,
    List<ReassessmentQuizQuestion>? reassessmentQuestions,
  }) {
    return ExamDiagnosticReport(
      submissionId: submissionId ?? this.submissionId,
      overallScore: overallScore ?? this.overallScore,
      grade: grade ?? this.grade,
      summary: summary ?? this.summary,
      strengths: strengths ?? this.strengths,
      weaknesses: weaknesses ?? this.weaknesses,
      recommendations: actions ?? recommendations ?? this.recommendations,
      predictedExamScore:
          predictedScore ?? predictedExamScore ?? this.predictedExamScore,
      topicMasteries: topicMasteries ?? this.topicMasteries,
      heatmapItems: heatmapItems ?? this.heatmapItems,
      microLessons: microLessons ?? this.microLessons,
      reassessmentQuestions:
          reassessmentQuestions ?? this.reassessmentQuestions,
    );
  }

  factory ExamDiagnosticReport.fromJson(Map<String, dynamic> json) {
    final submissionId = json['submissionId']?.toString();
    final rawStrengths = (json['strengths'] as List<dynamic>? ?? [])
        .map((e) => e.toString())
        .toList();
    final rawWeaknesses = (json['weaknesses'] as List<dynamic>? ?? [])
        .map((e) => e.toString())
        .toList();
    final rawRecs =
        json['recommendedStudyTopics'] ??
        json['recommendations'] ??
        json['actions'];
    List<RemedialAction> recs = [];
    if (rawRecs is List) {
      recs = rawRecs
          .map((r) => RemedialAction.fromJson(r as Map<String, dynamic>))
          .toList();
    }

    final rawMasteries = json['topicMasteries'];
    List<TopicMastery> masteries = [];
    if (rawMasteries is List) {
      masteries = rawMasteries
          .map((m) => TopicMastery.fromJson(m as Map<String, dynamic>))
          .toList();
    }

    final rawHeatmap = json['heatmapItems'];
    List<WeaknessHeatmapItem> heatmap = [];
    if (rawHeatmap is List) {
      heatmap = rawHeatmap
          .map((h) => WeaknessHeatmapItem.fromJson(h as Map<String, dynamic>))
          .toList();
    }

    final rawMicro = json['microLessons'];
    List<MicroLessonCard> micro = [];
    if (rawMicro is List) {
      micro = rawMicro
          .map((l) => MicroLessonCard.fromJson(l as Map<String, dynamic>))
          .toList();
    }

    final rawReassessment = json['reassessmentQuestions'];
    List<ReassessmentQuizQuestion> reassessment = [];
    if (rawReassessment is List) {
      reassessment = rawReassessment
          .map(
            (q) => ReassessmentQuizQuestion.fromJson(q as Map<String, dynamic>),
          )
          .toList();
    }

    final predicted = (json['predictedExamScore'] is num)
        ? (json['predictedExamScore'] as num).toDouble()
        : (json['predictedScore'] is num)
        ? (json['predictedScore'] as num).toDouble()
        : null;

    return ExamDiagnosticReport(
      submissionId: submissionId,
      overallScore: (json['overallScore'] is num)
          ? (json['overallScore'] as num).toDouble()
          : (json['overallMasteryScore'] is num)
          ? (json['overallMasteryScore'] as num).toDouble()
          : (json['score'] is num)
          ? (json['score'] as num).toDouble()
          : 0.0,
      grade: json['grade']?.toString() ?? 'C',
      summary: json['summary']?.toString() ?? '',
      strengths: rawStrengths,
      weaknesses: rawWeaknesses,
      recommendations: recs,
      predictedExamScore: predicted,
      topicMasteries: masteries,
      heatmapItems: heatmap,
      microLessons: micro,
      reassessmentQuestions: reassessment,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      if (submissionId != null) 'submissionId': submissionId,
      'overallScore': overallScore,
      'grade': grade,
      'summary': summary,
      'strengths': strengths,
      'weaknesses': weaknesses,
      'recommendations': recommendations.map((r) => r.toJson()).toList(),
      if (predictedExamScore != null) 'predictedExamScore': predictedExamScore,
      'topicMasteries': topicMasteries.map((m) => m.toJson()).toList(),
      'heatmapItems': heatmapItems.map((h) => h.toJson()).toList(),
      'microLessons': microLessons.map((l) => l.toJson()).toList(),
      'reassessmentQuestions': reassessmentQuestions
          .map((q) => q.toJson())
          .toList(),
    };
  }
}
