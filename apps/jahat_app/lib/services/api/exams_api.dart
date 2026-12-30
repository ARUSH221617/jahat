import 'package:dio/dio.dart';
import 'package:jahat/models/exam/exam_model.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/services/exam_exit_log.dart';

import 'api_endpoints.dart';
import 'core_api_client.dart';

class ExamsApi {
  final CoreApiClient _client;
  late final exitLog = ExamExitLog(recordExamExit);
  ExamsApi(this._client);

  /// Lists available exams and assessments for a course or chapter.
  Future<List<ExamDetail>> getExams({
    String? courseId,
    String? chapterId,
    ExamType? type,
    int page = 1,
    int limit = 20,
  }) async {
    final query = {
      'page': page,
      'limit': limit,
      'courseId': ?courseId,
      'chapterId': ?chapterId,
      if (type != null) 'type': type.value,
    };
    final response = await _client.get(
      ApiEndpoints.exams,
      queryParameters: query,
    );
    List<dynamic> items = [];
    if (response is Map && response['exams'] is List) {
      items = response['exams'] as List<dynamic>;
    } else if (response is List) {
      items = response;
    }
    return items
        .map((e) => ExamDetail.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Retrieves an exam by its unique ID.
  Future<ExamDetail> getExam(String id) async {
    final response = await _client.get(ApiEndpoints.examDetail(id));
    final data = response is Map<String, dynamic>
        ? response
        : <String, dynamic>{};
    final examMap = data['exam'] is Map<String, dynamic>
        ? data['exam'] as Map<String, dynamic>
        : data;
    return ExamDetail.fromJson(examMap);
  }

  /// Starts an exam session and obtains a submission ID.
  Future<Map<String, dynamic>> startExam(String id) async {
    final response = await _client.post(ApiEndpoints.examStart(id));
    return response as Map<String, dynamic>;
  }

  Future<void> recordExamExit(
    String submissionId,
    String eventId,
    String occurredAt,
  ) async {
    await _client.post(
      ApiEndpoints.examSubmissionExits(submissionId),
      data: {'eventId': eventId, 'occurredAt': occurredAt},
    );
  }

  /// Submits final answers for an exam, optionally with uploaded handwritten paper URL.
  Future<Map<String, dynamic>> submitExam(
    String id, {
    required List<Map<String, dynamic>> answers,
    String? paperAttachmentUrl,
    int? timeSpentSeconds,
  }) async {
    final response = await _client.post(
      ApiEndpoints.examSubmit(id),
      data: {
        'answers': answers,
        'paperAttachmentUrl': ?paperAttachmentUrl,
        'timeSpentSeconds': ?timeSpentSeconds,
      },
    );
    return response as Map<String, dynamic>;
  }

  /// Submits exam answers with flexible data structures and idempotency header support.
  Future<Map<String, dynamic>> submitExamAnswers(
    String id,
    dynamic answers, {
    String? submissionToken,
    String? paperAttachmentUrl,
    int? timeSpentSeconds,
  }) async {
    final List<Map<String, dynamic>> formattedAnswers;
    if (answers is List<Map<String, dynamic>>) {
      formattedAnswers = answers;
    } else if (answers is List) {
      formattedAnswers = answers.map((e) {
        if (e is Map<String, dynamic>) return e;
        if (e is Map) return Map<String, dynamic>.from(e);
        try {
          return (e as dynamic).toJson() as Map<String, dynamic>;
        } catch (_) {
          return <String, dynamic>{'answer': e.toString()};
        }
      }).toList();
    } else {
      formattedAnswers = [];
    }

    final headers = <String, dynamic>{};
    if (submissionToken != null && submissionToken.isNotEmpty) {
      headers['Idempotency-Key'] = submissionToken;
      headers['X-Submission-Token'] = submissionToken;
      final sessionPrefix = '$id:';
      if (submissionToken.startsWith(sessionPrefix)) {
        final submissionId = submissionToken.substring(sessionPrefix.length);
        if (submissionId.isNotEmpty && submissionId != 'no-session') {
          await exitLog.flush(submissionId);
        }
      }
    }

    final response = await _client.post(
      ApiEndpoints.examSubmit(id),
      data: {
        'answers': formattedAnswers,
        if (submissionToken != null && submissionToken.isNotEmpty)
          'submissionToken': submissionToken,
        'paperAttachmentUrl': ?paperAttachmentUrl,
        'timeSpentSeconds': ?timeSpentSeconds,
      },
      options: headers.isNotEmpty ? Options(headers: headers) : null,
    );
    return response is Map<String, dynamic> ? response : <String, dynamic>{};
  }

  /// Retrieves previous exam submissions.
  Future<List<dynamic>> getSubmissions({
    String? examId,
    int page = 1,
    int limit = 20,
  }) async {
    final response = await _client.get(
      ApiEndpoints.examSubmissions,
      queryParameters: {'page': page, 'limit': limit, 'examId': ?examId},
    );
    if (response is Map && response['submissions'] is List) {
      return response['submissions'] as List<dynamic>;
    }
    return (response as List<dynamic>?) ?? [];
  }

  /// Retrieves a specific submission report.
  Future<Map<String, dynamic>> getSubmission(String submissionId) async {
    final response = await _client.get(
      ApiEndpoints.examSubmissionDetail(submissionId),
    );
    return response as Map<String, dynamic>;
  }

  /// Fetches in-video checkpoint quizzes for a specific lesson.
  Future<List<InVideoQuiz>> getLessonQuizzes(String lessonId) async {
    final response = await _client.get(ApiEndpoints.lessonQuizzes(lessonId));
    List<dynamic> items = [];
    if (response is Map && response['quizzes'] is List) {
      items = response['quizzes'] as List<dynamic>;
    } else if (response is List) {
      items = response;
    }
    return items
        .map((q) => InVideoQuiz.fromJson(q as Map<String, dynamic>))
        .toList();
  }

  /// Submits an answer for an in-video quiz checkpoint.
  Future<Map<String, dynamic>> submitQuiz(
    String quizId,
    int selectedOptionIndex,
  ) async {
    final response = await _client.post(
      ApiEndpoints.quizSubmit(quizId),
      data: {'selectedOptionIndex': selectedOptionIndex},
    );
    return response as Map<String, dynamic>;
  }
}
