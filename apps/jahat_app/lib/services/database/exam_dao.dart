import 'package:jahat/models/exam.dart';
import 'package:jahat/services/database/base_dao.dart';
import 'package:jahat/services/database/database_constants.dart';
import 'package:sqflite/sqflite.dart';

/// A DAO for accessing the `exams` table.
class ExamDao extends BaseDao<Exam> {
  /// Creates an [ExamDao].
  ExamDao(Database db)
      : super(db: db, tableName: DatabaseSchema.exams.tableName);

  @override
  Exam fromMap(Map<String, dynamic> map) {
    return Exam.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(Exam entity) {
    return entity.toMap();
  }

  /// Inserts an exam into the database.
  Future<int> insertExam(Exam exam) async {
    return await insert(exam);
  }

  /// Retrieves all exams from the database.
  Future<List<Exam>> getAllExams() async {
    return await findAll();
  }

  /// Retrieves an exam by its ID.
  Future<Exam?> getExam(int id) async {
    return await findById(id);
  }

  /// Updates an exam in the database.
  Future<void> updateExam(Exam exam) async {
    await updateById(exam, id: exam.id);
  }

  /// Deletes an exam from the database.
  Future<void> deleteExam(int id) async {
    await deleteById(id);
  }
}

/// A DAO for accessing the `exam_questions` table.
class ExamQuestionDao extends BaseDao<ExamQuestion> {
  /// Creates an [ExamQuestionDao].
  ExamQuestionDao(Database db)
      : super(db: db, tableName: DatabaseSchema.examQuestions.tableName);

  @override
  ExamQuestion fromMap(Map<String, dynamic> map) {
    return ExamQuestion.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(ExamQuestion entity) {
    return entity.toMap();
  }

  /// Inserts an exam question into the database.
  Future<int> insertExamQuestion(ExamQuestion question) async {
    return await insert(question);
  }

  /// Retrieves all questions for a given exam.
  Future<List<ExamQuestion>> getQuestionsForExam(int examId) async {
    return await findAll(
        where: '${DatabaseSchema.examQuestions.examId} = ?',
        whereArgs: [examId]);
  }
}

/// A DAO for accessing the `exam_question_options` table.
class ExamQuestionOptionDao extends BaseDao<ExamQuestionOption> {
  /// Creates an [ExamQuestionOptionDao].
  ExamQuestionOptionDao(Database db)
      : super(db: db, tableName: DatabaseSchema.examQuestionOptions.tableName);

  @override
  ExamQuestionOption fromMap(Map<String, dynamic> map) {
    return ExamQuestionOption.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(ExamQuestionOption entity) {
    return entity.toMap();
  }

  /// Inserts an exam question option into the database.
  Future<int> insertExamQuestionOption(ExamQuestionOption option) async {
    return await insert(option);
  }

  /// Retrieves all options for a given question.
  Future<List<ExamQuestionOption>> getOptionsForQuestion(int questionId) async {
    return await findAll(
        where: '${DatabaseSchema.examQuestionOptions.examQuestionId} = ?',
        whereArgs: [questionId]);
  }
}

/// A DAO for accessing the `exam_results` table.
class ExamResultDao extends BaseDao<ExamResult> {
  /// Creates an [ExamResultDao].
  ExamResultDao(Database db)
      : super(db: db, tableName: DatabaseSchema.examResults.tableName);

  @override
  ExamResult fromMap(Map<String, dynamic> map) {
    return ExamResult.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(ExamResult entity) {
    return entity.toMap();
  }

  /// Inserts an exam result into the database.
  Future<int> insertExamResult(ExamResult result) async {
    return await insert(result);
  }

  /// Retrieves all results for a given student.
  Future<List<ExamResult>> getResultsForStudent(int studentId) async {
    return await findAll(
        where: '${DatabaseSchema.examResults.studentId} = ?',
        whereArgs: [studentId]);
  }

  /// Retrieves all results for a given exam.
  Future<List<ExamResult>> getResultsForExam(int examId) async {
    return await findAll(
        where: '${DatabaseSchema.examResults.examId} = ?', whereArgs: [examId]);
  }

  /// Retrieves all exam results from the database.
  Future<List<ExamResult>> getAllExamResults() async {
    return await findAll();
  }
}
