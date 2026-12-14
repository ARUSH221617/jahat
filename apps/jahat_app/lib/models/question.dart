class Question {
  final String id;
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
      id: (json['id'] ?? '').toString(),
      text: (json['text'] ?? json['questionText'] ?? '').toString(),
      type: (json['type'] ?? '').toString(),
      options: rawOptions is List
          ? rawOptions
                .map(
                  (option) => option is Map
                      ? (option['text'] ??
                                option['label'] ??
                                option['id'] ??
                                '')
                            .toString()
                      : option.toString(),
                )
                .toList()
          : const [],
    );
  }
}
