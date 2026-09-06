import 'dart:async';
import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:jahat/models/ai/remedial_model.dart';
import 'api_endpoints.dart';
import 'core_api_client.dart';

class AiApi {
  final CoreApiClient _client;
  AiApi(this._client);

  /// Streams real-time AI tutor conversation using Server-Sent Events (SSE).
  Future<void> streamChat({
    required List<Map<String, String>> messages,
    String? courseId,
    String? lessonId,
    required void Function(String chunk) onChunk,
    void Function(String reason)? onDone,
    void Function(dynamic error)? onError,
  }) async {
    try {
      final response = await _client.aiDio.post<ResponseBody>(
        ApiEndpoints.aiChatStream,
        data: {
          'messages': messages,
          if (courseId != null) 'courseId': courseId,
          if (lessonId != null) 'lessonId': lessonId,
        },
        options: Options(
          responseType: ResponseType.stream,
          headers: {'Accept': 'text/event-stream'},
        ),
      );

      final stream = response.data?.stream;
      if (stream == null) {
        throw const ApiException('No stream data received from AI service');
      }

      String buffer = '';
      await for (final rawBytes in stream) {
        final text = utf8.decode(rawBytes);
        buffer += text;

        final lines = buffer.split('\n');
        buffer = lines.removeLast(); // Keep unfinished line in buffer

        for (final line in lines) {
          final trimmed = line.trim();
          if (trimmed.startsWith('data:')) {
            final dataContent = trimmed.substring(5).trim();
            if (dataContent == '[DONE]') {
              onDone?.call('completed');
              return;
            }
            try {
              final json = jsonDecode(dataContent);
              if (json is Map && json['text'] != null) {
                onChunk(json['text'].toString());
              } else if (json is Map && json['content'] != null) {
                onChunk(json['content'].toString());
              }
            } catch (_) {
              // Raw string fallback
              onChunk(dataContent);
            }
          }
        }
      }
      onDone?.call('stream_ended');
    } catch (e) {
      onError?.call(e);
    }
  }

  /// Generates dynamic practice quizzes for a given topic or lesson.
  Future<List<Map<String, dynamic>>> generateQuiz({
    required String topic,
    String difficulty = 'MEDIUM',
    int count = 5,
    String? courseId,
    String? lessonId,
  }) async {
    final response = await _client.post(
      ApiEndpoints.aiQuizGenerate,
      data: {
        'topic': topic,
        'difficulty': difficulty,
        'count': count,
        if (courseId != null) 'courseId': courseId,
        if (lessonId != null) 'lessonId': lessonId,
      },
      isAiService: true,
    );
    if (response is Map && response['quizzes'] is List) {
      return (response['quizzes'] as List).cast<Map<String, dynamic>>();
    }
    return [];
  }

  /// Analyzes an exam submission to produce student weakness diagnosis & remedial cards.
  Future<ExamDiagnosticReport> analyzeExam({
    required String submissionId,
    required List<Map<String, dynamic>> questionsAndAnswers,
  }) async {
    final response = await _client.post(
      ApiEndpoints.aiExamAnalyze,
      data: {
        'submissionId': submissionId,
        'answers': questionsAndAnswers,
      },
      isAiService: true,
    );
    final data =
        response is Map<String, dynamic> ? response : <String, dynamic>{};
    final reportData = data['data'] is Map<String, dynamic>
        ? data['data'] as Map<String, dynamic>
        : data;
    return ExamDiagnosticReport.fromJson(reportData);
  }

  /// Checks AI service health and readiness.
  Future<bool> checkHealth() async {
    try {
      final res = await _client.get(ApiEndpoints.aiHealth, isAiService: true);
      return res != null;
    } catch (_) {
      return false;
    }
  }
}
