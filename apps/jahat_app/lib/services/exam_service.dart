import 'dart:async';

import 'package:jahat/models/exam_details.dart';
import 'package:jahat/models/exam_result.dart';
import 'package:jahat/models/exam_submission.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:dio/dio.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

final examServiceProvider = Provider<ExamService>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  return ExamService(apiService: apiService);
});

class ExamService {
  static const String statusCompleted = 'completed';
  static const String statusEvaluated = 'evaluated';

  final ApiService _apiService;
  final Dio _dio;

  ExamService({required this._apiService, Dio? dio})
    : _dio =
          dio ??
          createAppDio(
            BaseOptions(
              baseUrl: ApiService.baseUrl,
              headers: ApiService.defaultHeaders,
              connectTimeout: const Duration(seconds: 30),
              receiveTimeout: const Duration(seconds: 60),
            ),
          );

  Future<ExamDetails> getExamDetails(String examId) async {
    final response = await _apiService.getData('/exams/$examId');
    return ExamDetails.fromJson(response);
  }

  Future<ExamSession> startExamSession(String examId) async {
    final response = await _post('/exams/$examId/start');
    return ExamSession.fromJson(response);
  }

  Future<ExamSubmission> submitExamAnswers(
    String examIdOrSessionId,
    List<ExamAnswerSubmission> answers, {
    String? submissionToken,
    String? examId,
  }) async {
    final headers = <String, dynamic>{};
    if (submissionToken != null && submissionToken.isNotEmpty) {
      headers['Idempotency-Key'] = submissionToken;
      headers['X-Submission-Token'] = submissionToken;
    }

    final targetExamId = (examId != null && examId.isNotEmpty)
        ? examId
        : examIdOrSessionId;

    final response = await _post(
      '/exams/$targetExamId/submit',
      data: {
        if (examId != null && examId.isNotEmpty && examIdOrSessionId != examId)
          'submissionId': examIdOrSessionId,
        'examSessionId': examIdOrSessionId,
        'answers': answers.map((item) => item.toJson()).toList(),
        if (submissionToken != null && submissionToken.isNotEmpty)
          'submissionToken': submissionToken,
      },
      extraHeaders: headers,
    );
    return ExamSubmission.fromJson(response);
  }

  Future<ExamResult> getExamResult(String submissionId) async {
    final response = await _apiService.getData(
      '/exams/submissions/$submissionId',
    );
    return ExamResult.fromJson(response);
  }

  Future<ExamResult> waitForExamResult(
    String submissionId, {
    Duration timeout = const Duration(seconds: 45),
    Duration pollInterval = const Duration(seconds: 2),
  }) async {
    final stopAt = DateTime.now().add(timeout);
    while (true) {
      try {
        final result = await getExamResult(submissionId);
        return result;
      } on ApiException catch (e) {
        final status = e.statusCode;
        final canRetry = status == 404 || status == 409 || status == 425;
        if (!canRetry || DateTime.now().isAfter(stopAt)) {
          rethrow;
        }
      }

      if (DateTime.now().isAfter(stopAt)) {
        throw ApiException(
          'Exam evaluation timed out. Please retry in a moment.',
        );
      }
      await Future.delayed(pollInterval);
    }
  }

  Future<Map<String, dynamic>> _post(
    String endpoint, {
    Map<String, dynamic>? data,
    Map<String, dynamic>? extraHeaders,
  }) async {
    try {
      final token = await AuthService.getToken();
      final headers = <String, dynamic>{...ApiService.defaultHeaders};
      if (token != null && token.isNotEmpty) {
        headers['Authorization'] = 'Bearer $token';
      }
      if (extraHeaders != null) {
        headers.addAll(extraHeaders);
      }
      final response = await _dio.post(
        endpoint,
        data: data,
        options: Options(headers: headers),
      );

      if (response.data is Map<String, dynamic>) {
        return response.data as Map<String, dynamic>;
      }

      throw const FormatException(
        'Unexpected response format for exam endpoint.',
      );
    } on DioException catch (e) {
      throw ApiException.fromDioError(e, 'Exam request failed');
    }
  }
}
