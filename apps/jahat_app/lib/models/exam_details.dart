import 'package:jahat/models/question.dart';

class ExamDetails {
  final String id;
  final String title;
  final String? description;
  final int durationMinutes;
  final List<Question> questions;

  const ExamDetails({
    required this.id,
    required this.title,
    required this.description,
    required this.durationMinutes,
    required this.questions,
  });

  factory ExamDetails.fromJson(Map<String, dynamic> json) {
    final rawExam = json['exam'] is Map<String, dynamic>
        ? json['exam'] as Map<String, dynamic>
        : json;
    final rawQuestions = rawExam['questions'];
    return ExamDetails(
      id: (rawExam['id'] ?? '').toString(),
      title: (rawExam['title'] ?? '').toString(),
      description: rawExam['description']?.toString(),
      durationMinutes: _asInt(
        rawExam['durationMinutes'] ??
            rawExam['durationMin'] ??
            rawExam['duration_minutes'],
      ),
      questions: rawQuestions is List
          ? rawQuestions
                .whereType<Map<String, dynamic>>()
                .map(Question.fromJson)
                .toList()
          : const [],
    );
  }

  static int _asInt(dynamic value) {
    if (value is int) return value;
    return int.tryParse(value?.toString() ?? '') ?? 0;
  }
}
