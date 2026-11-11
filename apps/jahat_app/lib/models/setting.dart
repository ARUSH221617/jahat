/// Represents a setting.
class Setting {
  /// The unique identifier of the setting.
  int? id;

  /// The key of the setting.
  String key;

  /// The value of the setting.
  String value;

  /// The creation date of the setting.
  DateTime createdAt;

  /// The last update date of the setting.
  DateTime updatedAt;

  /// Creates a [Setting].
  Setting({
    this.id,
    required this.key,
    required this.value,
    required this.createdAt,
    required this.updatedAt,
  });

  /// Convert a Setting object into a Map object
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'key': key,
      'value': value,
      'created_at': createdAt.toIso8601String(),
      'updated_at': updatedAt.toIso8601String(),
    };
  }

  // Convert a Map object into a Setting object
  factory Setting.fromMap(Map<String, dynamic> map) {
    return Setting(
      id: map['id'] as int?,
      key: map['key'] as String,
      value: map['value'] as String,
      createdAt: DateTime.parse(map['created_at'] as String),
      updatedAt: DateTime.parse(map['updated_at'] as String),
    );
  }
}
