class Question {
  final int id;
  final String text;
  final String type;
  final List<String> options;

  const Question({
    required this.id,
    required this.text,
    required this.type,
    this.options = const [],
  });

  factory Question.fromJson(Map<String, dynamic> json) {
    final rawOptions = json['options'];
    return Question(
      id: _asInt(json['id']),
      text: (json['text'] ?? json['questionText'] ?? '').toString(),
      type: (json['type'] ?? '').toString(),
      options: rawOptions is List
          ? rawOptions.map((option) => option.toString()).toList()
          : const [],
    );
  }

  static int _asInt(dynamic value) {
    if (value is int) return value;
    return int.tryParse(value?.toString() ?? '') ?? 0;
  }
}
