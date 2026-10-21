import 'dart:convert';

/// Represents an exam.
class Exam {
  /// The unique identifier of the exam.
  final int? id;

  /// The title of the exam.
  final String title;

  /// The description of the exam.
  final String? description;

  /// The date of the exam.
  final DateTime date;

  /// The start date and time of the exam.
  final DateTime startDate;

  /// The end date and time of the exam.
  final DateTime endDate;

  /// The duration of the exam in minutes.
  final int duration;

  /// The creation date of the exam.
  final DateTime? createdAt;

  /// The last update date of the exam.
  final DateTime? updatedAt;

  /// Creates an [Exam].
  Exam({
    this.id,
    required this.title,
    this.description,
    required this.date,
    required this.startDate,
    required this.endDate,
    required this.duration,
    this.createdAt,
    this.updatedAt,
  });

  /// Converts the [Exam] to a map.
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'title': title,
      'description': description,
      'date': date.toIso8601String(),
      'start_date': startDate.toIso8601String(),
      'end_date': endDate.toIso8601String(),
      'duration': duration,
      'created_at': createdAt?.toIso8601String(),
      'updated_at': updatedAt?.toIso8601String(),
    };
  }

  /// Creates an [Exam] from a map.
  factory Exam.fromMap(Map<String, dynamic> map) {
    return Exam(
      id: map['id'] as int?,
      title: map['title'] as String,
      description: map['description'] as String?,
      date: DateTime.parse(map['date'] as String),
      startDate: DateTime.parse(map['start_date'] as String),
      endDate: DateTime.parse(map['end_date'] as String),
      duration: map['duration'] as int,
      createdAt: map['created_at'] != null
          ? DateTime.parse(map['created_at'] as String)
          : null,
      updatedAt: map['updated_at'] != null
          ? DateTime.parse(map['updated_at'] as String)
          : null,
    );
  }
}

/// Represents a question in an exam.
class ExamQuestion {
  /// The unique identifier of the question.
  final int? id;

  /// The identifier of the exam this question belongs to.
  final int examId;

  /// The text of the question.
  final String questionText;

  /// The type of the question.
  final String questionType;

  /// The creation date of the question.
  final DateTime? createdAt;

  /// The last update date of the question.
  final DateTime? updatedAt;

  /// Creates an [ExamQuestion].
  ExamQuestion({
    this.id,
    required this.examId,
    required this.questionText,
    required this.questionType,
    this.createdAt,
    this.updatedAt,
  });

  /// Converts the [ExamQuestion] to a map.
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'exam_id': examId,
      'question_text': questionText,
      'question_type': questionType,
      'created_at': createdAt?.toIso8601String(),
      'updated_at': updatedAt?.toIso8601String(),
    };
  }

  /// Creates an [ExamQuestion] from a map.
  factory ExamQuestion.fromMap(Map<String, dynamic> map) {
    return ExamQuestion(
      id: map['id'] as int?,
      examId: map['exam_id'] as int,
      questionText: map['question_text'] as String,
      questionType: map['question_type'] as String,
      createdAt: map['created_at'] != null
          ? DateTime.parse(map['created_at'] as String)
          : null,
      updatedAt: map['updated_at'] != null
          ? DateTime.parse(map['updated_at'] as String)
          : null,
    );
  }
}

/// Represents the options for an exam question.
class ExamQuestionOption {
  /// The unique identifier of the option.
  final int? id;

  /// The identifier of the question this option belongs to.
  final int examQuestionId;

  /// The list of options.
  final List<String> options;

  /// The index of the correct option.
  final int correctOption;

  /// The creation date of the option.
  final DateTime? createdAt;

  /// The last update date of the option.
  final DateTime? updatedAt;

  /// Creates an [ExamQuestionOption].
  ExamQuestionOption({
    this.id,
    required this.examQuestionId,
    required this.options,
    required this.correctOption,
    this.createdAt,
    this.updatedAt,
  });

  /// Converts the [ExamQuestionOption] to a map.
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'exam_question_id': examQuestionId,
      'options': jsonEncode(options),
      'correct_option': correctOption,
      'created_at': createdAt?.toIso8601String(),
      'updated_at': updatedAt?.toIso8601String(),
    };
  }

  /// Creates an [ExamQuestionOption] from a map.
  factory ExamQuestionOption.fromMap(Map<String, dynamic> map) {
    return ExamQuestionOption(
      id: map['id'] as int?,
      examQuestionId: map['exam_question_id'] as int,
      options: List<String>.from(
        jsonDecode(map['options'] as String) as Iterable<dynamic>,
      ),
      correctOption: map['correct_option'] as int,
      createdAt: map['created_at'] != null
          ? DateTime.parse(map['created_at'] as String)
          : null,
      updatedAt: map['updated_at'] != null
          ? DateTime.parse(map['updated_at'] as String)
          : null,
    );
  }
}

/// Represents the result of an exam.
class ExamResult {
  /// The unique identifier of the result.
  final int? id;

  /// The identifier of the exam.
  final int examId;

  /// The identifier of the student.
  final dynamic studentId;

  /// The score of the exam.
  final double score;

  /// The grade of the exam.
  final String? grade;

  /// The answers given by the student.
  final Map<String, dynamic>? answers;

  /// The creation date of the result.
  final DateTime? createdAt;

  /// The last update date of the result.
  final DateTime? updatedAt;

  /// Creates an [ExamResult].
  ExamResult({
    this.id,
    required this.examId,
    required this.studentId,
    required this.score,
    this.grade,
    this.answers,
    this.createdAt,
    this.updatedAt,
  });

  /// Converts the [ExamResult] to a map.
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'exam_id': examId,
      'student_id': studentId,
      'score': score.toDouble(),
      'grade': getGrade(),
      'answers': answers != null ? jsonEncode(answers) : null,
      'created_at': createdAt?.toIso8601String(),
      'updated_at': updatedAt?.toIso8601String(),
    };
  }

  /// Creates an [ExamResult] from a map.
  factory ExamResult.fromMap(Map<String, dynamic> map) {
    return ExamResult(
      id: map['id'] as int?,
      examId: map['exam_id'] as int,
      studentId: map['student_id'],
      score: double.tryParse(map['score'].toString()) ?? 0.0,
      answers: map['answers'] != null
          ? jsonDecode(map['answers'] as String) as Map<String, dynamic>?
          : null,
      createdAt: map['created_at'] != null
          ? DateTime.parse(map['created_at'] as String)
          : null,
      updatedAt: map['updated_at'] != null
          ? DateTime.parse(map['updated_at'] as String)
          : null,
    );
  }

  /// Returns the grade for the exam based on the score.
  String getGrade() {
    return score >= 90
        ? 'A+'
        : score >= 80
        ? 'A'
        : score >= 70
        ? 'B+'
        : score >= 60
        ? 'B'
        : score >= 50
        ? 'C+'
        : score >= 40
        ? 'C'
        : score >= 30
        ? 'D+'
        : score >= 20
        ? 'D'
        : score >= 10
        ? 'F+'
        : score >= 0
        ? 'F'
        : '-';
  }
}
