/// Represents a notification.
class Notification {
  /// The unique identifier of the notification.
  final dynamic id;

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
    final rawId = map['id'];
    final parsedId = rawId is int
        ? rawId
        : (rawId != null ? int.tryParse(rawId.toString()) ?? rawId : 0);
    final rawRead = map['read'] ?? map['is_read'];
    final isRead = (rawRead is bool)
        ? rawRead
        : (rawRead == 1 || rawRead == true || rawRead == 'true');
    final message = map['body'] ?? map['message'] ?? '';
    final createdAt = map['createdAt'] ?? map['created_at'] ?? '';
    final updatedAt = map['updatedAt'] ?? map['updated_at'] ?? '';

    return Notification(
      id: parsedId,
      title: map['title']?.toString() ?? '',
      message: message.toString(),
      type: map['type']?.toString() ?? 'info',
      isRead: isRead,
      createdAt: createdAt.toString(),
      updatedAt: updatedAt.toString(),
    );
  }

  /// Creates a copy of the [Notification] with the given fields replaced with the new values.
  Notification copyWith({
    dynamic id,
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
