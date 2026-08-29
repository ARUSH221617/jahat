/// Represents a notification.
class Notification {
  /// The unique identifier of the notification.
  final int id;

  /// The title of the notification.
  final String title;

  /// The message of the notification.
  final String message;

  /// The type of the notification (info, warning, error, success).
  final String type;

  /// Whether the notification has been read.
  final bool isRead;

  /// The creation date of the notification.
  final String createdAt;

  /// The last update date of the notification.
  final String updatedAt;

  /// Creates a [Notification].
  const Notification({
    required this.id,
    required this.title,
    required this.message,
    this.type = 'info',
    this.isRead = false,
    required this.createdAt,
    required this.updatedAt,
  });

  /// Converts the [Notification] to a map.
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'title': title,
      'message': message,
      'type': type,
      'is_read': isRead,
      'created_at': createdAt,
      'updated_at': updatedAt,
    };
  }

  /// Creates a [Notification] from a map.
  factory Notification.fromJson(Map<String, dynamic> map) {
    return Notification(
      id: map['id']?.toInt() ?? 0,
      title: map['title'] ?? '',
      message: map['message'] ?? '',
      type: map['type'] ?? 'info',
      isRead: (map['is_read'] is bool)
          ? map['is_read']
          : (map['is_read'] == 1 || map['is_read'] == true),
      createdAt: map['created_at'] ?? '',
      updatedAt: map['updated_at'] ?? '',
    );
  }

  /// Creates a copy of the [Notification] with the given fields replaced with the new values.
  Notification copyWith({
    int? id,
    String? title,
    String? message,
    String? type,
    bool? isRead,
    String? createdAt,
    String? updatedAt,
  }) {
    return Notification(
      id: id ?? this.id,
      title: title ?? this.title,
      message: message ?? this.message,
      type: type ?? this.type,
      isRead: isRead ?? this.isRead,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
