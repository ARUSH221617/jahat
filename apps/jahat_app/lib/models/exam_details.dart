import 'package:jahat/models/question.dart';

class ExamDetails {
  final int id;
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
    final rawQuestions = json['questions'];
    return ExamDetails(
      id: _asInt(json['id']),
      title: (json['title'] ?? '').toString(),
      description: json['description']?.toString(),
      durationMinutes: _asInt(
        json['durationMinutes'] ?? json['duration_minutes'],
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
