import 'package:flutter/foundation.dart';

/// Represents a user's contact who is registered in the Jahat application.
/// Uses [mobile] as the main unique identifier.
@immutable
class ChatContact {
  /// Normalized mobile number (e.g., 09123456789) used as the primary identifier.
  final String mobile;

  /// The registered user ID in the backend, if available.
  final String? userId;

  /// Display name of the contact (from device contacts or registered profile).
  final String name;

  /// Original name saved on the user's device phonebook, if different.
  final String? deviceName;

  /// Avatar URL of the registered user.
  final String? avatarUrl;

  /// Whether this contact is confirmed registered in the app.
  final bool isRegistered;

  /// Timestamp when this contact entry was last synced/updated.
  final DateTime updatedAt;

  const ChatContact({
    required this.mobile,
    this.userId,
    required this.name,
    this.deviceName,
    this.avatarUrl,
    this.isRegistered = true,
    required this.updatedAt,
  });

  /// Effective display name for the contact (prefers device name if set, else profile name).
  String get displayName =>
      (deviceName != null && deviceName!.trim().isNotEmpty)
      ? deviceName!.trim()
      : (name.trim().isNotEmpty ? name.trim() : 'کاربر جهت');

  /// Normalizes raw phone numbers (including Persian/Arabic numerals, +98, 0098)
  /// into canonical Iranian mobile format `09XXXXXXXXX` as the main identifier.
  static String? normalizeMobile(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;

    var input = raw.trim();
    const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    for (var i = 0; i < 10; i++) {
      input = input
          .replaceAll(persianDigits[i], i.toString())
          .replaceAll(arabicDigits[i], i.toString());
    }

    // Strip all non-digit characters
    var digits = input.replaceAll(RegExp(r'[^\d]'), '');
    if (digits.isEmpty) return null;

    if (digits.startsWith('0098')) {
      digits = '0${digits.substring(4)}';
    } else if (digits.startsWith('98') && digits.length == 12) {
      digits = '0${digits.substring(2)}';
    } else if (digits.startsWith('9') && digits.length == 10) {
      digits = '0$digits';
    }

    if (!RegExp(r'^09\d{9}$').hasMatch(digits)) {
      return null;
    }
    return digits;
  }

  ChatContact copyWith({
    String? mobile,
    String? userId,
    String? name,
    String? deviceName,
    String? avatarUrl,
    bool? isRegistered,
    DateTime? updatedAt,
  }) {
    return ChatContact(
      mobile: mobile ?? this.mobile,
      userId: userId ?? this.userId,
      name: name ?? this.name,
      deviceName: deviceName ?? this.deviceName,
      avatarUrl: avatarUrl ?? this.avatarUrl,
      isRegistered: isRegistered ?? this.isRegistered,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }

  factory ChatContact.fromJson(Map<String, dynamic> json) {
    final rawMobile = (json['mobile'] ?? json['phone'] ?? '').toString().trim();
    final normalized = normalizeMobile(rawMobile) ?? rawMobile;
    final rawName =
        (json['name'] ?? json['appName'] ?? json['deviceName'] ?? '')
            .toString()
            .trim();

    return ChatContact(
      mobile: normalized,
      userId: (json['userId'] ?? json['id'] ?? json['user_id'])?.toString(),
      name: rawName.isNotEmpty ? rawName : 'کاربر جهت',
      deviceName: (json['deviceName'] ?? json['device_name'])?.toString(),
      avatarUrl: (json['avatarUrl'] ?? json['avatar'] ?? json['avatar_url'])
          ?.toString(),
      isRegistered: json['isRegistered'] == null
          ? true
          : (json['isRegistered'] == true || json['isRegistered'] == 1),
      updatedAt: json['updatedAt'] != null
          ? (DateTime.tryParse(json['updatedAt'].toString()) ?? DateTime.now())
          : (json['updated_at'] != null
                ? (DateTime.tryParse(json['updated_at'].toString()) ??
                      DateTime.now())
                : DateTime.now()),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'mobile': mobile,
      'userId': userId,
      'name': name,
      'deviceName': deviceName,
      'avatarUrl': avatarUrl,
      'isRegistered': isRegistered,
      'updatedAt': updatedAt.toIso8601String(),
    };
  }

  Map<String, dynamic> toDbMap() {
    return {
      'mobile': mobile,
      'user_id': userId,
      'name': name,
      'device_name': deviceName,
      'avatar_url': avatarUrl,
      'updated_at': updatedAt.toIso8601String(),
    };
  }

  factory ChatContact.fromDbMap(Map<String, dynamic> map) {
    return ChatContact(
      mobile: (map['mobile'] ?? '').toString(),
      userId: map['user_id']?.toString(),
      name: (map['name'] ?? 'کاربر جهت').toString(),
      deviceName: map['device_name']?.toString(),
      avatarUrl: map['avatar_url']?.toString(),
      isRegistered: true,
      updatedAt:
          DateTime.tryParse((map['updated_at'] ?? '').toString()) ??
          DateTime.now(),
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ChatContact &&
          runtimeType == other.runtimeType &&
          mobile == other.mobile;

  @override
  int get hashCode => mobile.hashCode;
}
