import 'package:jahat/utils/jdf.dart';

/// Represents a user.
class User {
  /// The unique identifier of the user.
  dynamic id;

  /// The name of the user.
  String name;

  /// The role of the user.
  String role;

  /// The mobile number of the user.
  String mobile;

  /// The password of the user.
  String password;

  /// The remember token of the user.
  String? rememberToken;

  /// The avatar of the user.
  String? avatar; // Added avatar field

  /// The grade/education level of the user.
  String? grade;

  /// The creation date of the user.
  DateTime createdAt;

  /// The last update date of the user.
  DateTime updatedAt;

  /// Creates a [User].
  User({
    this.id,
    required this.name,
    this.role = 'user',
    required this.mobile,
    required this.password,
    this.rememberToken,
    this.avatar, // Added avatar field
    this.grade,
    required this.createdAt,
    required this.updatedAt,
  });

  /// Whether the user has administrator privileges.
  bool get isAdmin => role.toLowerCase() == 'admin';

  /// Converts the [User] to a map.
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'name': name,
      'role': role,
      'mobile': mobile,
      'password': password,
      'remember_token': rememberToken,
      'avatar': avatar, // Added avatar field
      'grade': grade,
      'created_at': createdAt.toIso8601String(),
      'updated_at': updatedAt.toIso8601String(),
    };
  }

  factory User.fromMap(Map<String, dynamic> map) {
    (int, int, int, int) parseTime(String rawTime) {
      if (rawTime.isEmpty) {
        return (0, 0, 0, 0);
      }

      var time = rawTime.trim();
      if (time.endsWith('Z')) {
        time = time.substring(0, time.length - 1);
      }

      final offsetIndex = time.indexOf(RegExp(r'[+-]'), 2);
      if (offsetIndex != -1) {
        time = time.substring(0, offsetIndex);
      }

      final pieces = time.split(':');
      final hour = pieces.isNotEmpty ? int.tryParse(pieces[0]) ?? 0 : 0;
      final minute = pieces.length > 1 ? int.tryParse(pieces[1]) ?? 0 : 0;
      var second = 0;
      var millisecond = 0;
      if (pieces.length > 2) {
        final secPart = pieces[2];
        if (secPart.contains('.')) {
          final parts = secPart.split('.');
          second = int.tryParse(parts[0]) ?? 0;
          final msRaw = parts.length > 1 ? parts[1] : '';
          final msTrimmed = msRaw.length >= 3
              ? msRaw.substring(0, 3)
              : msRaw.padRight(3, '0');
          millisecond = int.tryParse(msTrimmed) ?? 0;
        } else {
          second = int.tryParse(secPart) ?? 0;
        }
      }
      return (hour, minute, second, millisecond);
    }

    DateTime parseFlexibleDate(Object? input) {
      if (input == null) {
        return DateTime.fromMillisecondsSinceEpoch(0);
      }
      if (input is DateTime) {
        return input;
      }
      if (input is int) {
        return DateTime.fromMillisecondsSinceEpoch(input);
      }

      final raw = input.toString().trim();
      if (raw.isEmpty) {
        return DateTime.fromMillisecondsSinceEpoch(0);
      }

      final segments = raw.split(RegExp(r'[T ]'));
      final datePart = segments.isNotEmpty ? segments.first : raw;
      final timePart = segments.length > 1 ? segments.sublist(1).join(' ') : '';

      final separator = datePart.contains('/') ? '/' : '-';
      final parts = datePart.split(separator);
      if (parts.length >= 3) {
        final year = int.tryParse(parts[0]);
        final month = int.tryParse(parts[1]);
        final day = int.tryParse(parts[2]);
        if (year != null && month != null && day != null) {
          if (year < 1700) {
            final g = jalaliToGregorian(year, month, day);
            final time = parseTime(timePart);
            return DateTime(
              g[0],
              g[1],
              g[2],
              time.$1,
              time.$2,
              time.$3,
              time.$4,
            );
          }
        }
      }

      final normalizedDate = datePart.replaceAll('/', '-');
      final normalizedInput = timePart.isNotEmpty
          ? '$normalizedDate $timePart'
          : normalizedDate;
      return DateTime.tryParse(normalizedInput) ??
          DateTime.tryParse(normalizedDate) ??
          DateTime.fromMillisecondsSinceEpoch(0);
    }

    final rawId = map['id'] ?? map['userId'] ?? map['user_id'];

    return User(
      id: rawId,
      name: map['name']?.toString() ?? '',
      role: map['role']?.toString() ?? 'student',
      mobile: map['mobile']?.toString() ?? '',
      password: map['password']?.toString() ?? '',
      rememberToken: (map['remember_token'] ?? map['rememberToken'])
          ?.toString(),
      avatar: map['avatar']?.toString(), // Added avatar field
      grade: map['grade']?.toString(),
      createdAt: parseFlexibleDate(map['created_at'] ?? map['createdAt']),
      updatedAt: parseFlexibleDate(map['updated_at'] ?? map['updatedAt']),
    );
  }

  User copyWith({
    dynamic id,
    String? name,
    String? role,
    String? mobile,
    String? password,
    String? rememberToken,
    String? avatar,
    String? grade,
    DateTime? createdAt,
    DateTime? updatedAt,
  }) {
    return User(
      id: id ?? this.id,
      name: name ?? this.name,
      role: role ?? this.role,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      rememberToken: rememberToken ?? this.rememberToken,
      avatar: avatar ?? this.avatar,
      grade: grade ?? this.grade,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}
