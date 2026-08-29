/// Represents an instructor.
class Instructor {
  /// The name of the instructor.
  final String name;

  /// The avatar URL of the instructor.
  final String? avatarUrl;

  /// The title of the instructor.
  final String? title;

  /// Creates an [Instructor].
  const Instructor({
    required this.name,
    this.avatarUrl,
    this.title,
  });

  /// Creates an [Instructor] from a JSON object or string.
  factory Instructor.fromJson(dynamic json) {
    if (json is String) {
      return Instructor(name: json);
    } else if (json is Map<String, dynamic>) {
      return Instructor(
        name: json['name'] ?? '',
        avatarUrl: json['avatar_url'],
        title: json['title'],
      );
    }
    return const Instructor(name: 'Unknown');
  }

  /// Converts the [Instructor] to a map.
  Map<String, dynamic> toJson() {
    return {
      'name': name,
      'avatar_url': avatarUrl,
      'title': title,
    };
  }
}
