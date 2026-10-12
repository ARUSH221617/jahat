import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:jahat/models/chat/chat_contact_model.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Raw device contact entry read from the OS phonebook.
@immutable
class DeviceContactEntry {
  final String name;
  final String mobile;

  const DeviceContactEntry({
    required this.name,
    required this.mobile,
  });

  Map<String, String> toMap() => {
    'name': name,
    'mobile': mobile,
  };
}

/// Service responsible for requesting contacts permission on first chat open
/// and reading contacts from the device phonebook.
class ContactsService {
  static const String _channelName = 'jahat/contacts';
  static const String firstOpenPromptedKey = 'chat_contacts_first_open_asked';
  static const String permissionGrantedCacheKey =
      'chat_contacts_permission_granted';

  static const MethodChannel _channel = MethodChannel(_channelName);

  final Future<bool> Function()? customPermissionRequester;
  final Future<bool> Function()? customPermissionChecker;
  final Future<List<DeviceContactEntry>> Function()? customContactsReader;

  ContactsService({
    this.customPermissionRequester,
    this.customPermissionChecker,
    this.customContactsReader,
  });

  /// Checks whether the user has already been prompted for contacts permission
  /// when opening the chat page for the first time.
  Future<bool> hasAskedFirstOpenPermission() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getBool(firstOpenPromptedKey) ?? false;
    } catch (_) {
      return false;
    }
  }

  /// Marks that the first-open contacts permission prompt has been shown.
  Future<void> markFirstOpenPermissionAsked() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(firstOpenPromptedKey, true);
    } catch (_) {}
  }

  /// Resets the first-open permission flag (useful for testing or re-onboarding).
  Future<void> resetFirstOpenPermissionAsked() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(firstOpenPromptedKey);
    } catch (_) {}
  }

  /// Checks if contacts permission is currently granted.
  Future<bool> hasPermission() async {
    if (customPermissionChecker != null) {
      return await customPermissionChecker!();
    }
    try {
      final status = await Permission.contacts.status;
      final isGranted = status.isGranted || status.isLimited;
      await _savePermissionStatus(isGranted);
      return isGranted;
    } catch (_) {}

    return false;
  }

  /// Requests contacts permission from the user.
  Future<bool> requestPermission() async {
    if (customPermissionRequester != null) {
      final granted = await customPermissionRequester!();
      await _savePermissionStatus(granted);
      return granted;
    }

    try {
      final status = await Permission.contacts.status;
      if (status.isGranted || status.isLimited) {
        await _savePermissionStatus(true);
        return true;
      }
      final result = await Permission.contacts.request();
      final granted = result.isGranted || result.isLimited;
      await _savePermissionStatus(granted);
      return granted;
    } catch (_) {
      // Fallback to native contacts channel permission check if available
      try {
        final granted = await _channel.invokeMethod<bool>('requestPermission');
        final isGranted = granted ?? false;
        await _savePermissionStatus(isGranted);
        return isGranted;
      } catch (_) {
        return false;
      }
    }
  }

  Future<void> _savePermissionStatus(bool granted) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(permissionGrantedCacheKey, granted);
    } catch (_) {}
  }

  /// Reads contacts from the device phonebook and normalizes mobile numbers.
  /// Deduplicates entries using the normalized mobile number as main identifier.
  Future<List<DeviceContactEntry>> getDeviceContacts() async {
    List<DeviceContactEntry> rawList = [];

    if (customContactsReader != null) {
      rawList = await customContactsReader!();
    } else {
      try {
        final dynamic response = await _channel.invokeMethod('getContacts');
        if (response is List) {
          for (final item in response) {
            if (item is Map) {
              final name =
                  (item['name'] ?? item['displayName'] ?? '').toString().trim();
              final mobile =
                  (item['mobile'] ?? item['phone'] ?? item['number'] ?? '')
                      .toString()
                      .trim();
              if (mobile.isNotEmpty) {
                rawList.add(DeviceContactEntry(name: name, mobile: mobile));
              }
            }
          }
        }
      } catch (e) {
        debugPrint('[ContactsService] getDeviceContacts channel error: $e');
      }
    }

    // Deduplicate by normalized mobile number (main identifier)
    final Map<String, DeviceContactEntry> uniqueByMobile = {};
    for (final entry in rawList) {
      final normalized = ChatContact.normalizeMobile(entry.mobile);
      if (normalized != null) {
        final existing = uniqueByMobile[normalized];
        if (existing == null ||
            (existing.name.isEmpty && entry.name.isNotEmpty)) {
          uniqueByMobile[normalized] = DeviceContactEntry(
            name: entry.name.isNotEmpty ? entry.name : normalized,
            mobile: normalized,
          );
        }
      }
    }

    return uniqueByMobile.values.toList();
  }
}
