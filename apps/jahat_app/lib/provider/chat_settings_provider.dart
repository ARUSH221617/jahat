import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:shared_preferences/shared_preferences.dart';

enum ChatPrivacyLevel {
  everyone('everyone', 'همه کاربران'),
  contacts('contacts', 'مخاطبین من'),
  nobody('nobody', 'هیچ‌کس');

  final String value;
  final String labelFa;
  const ChatPrivacyLevel(this.value, this.labelFa);

  static ChatPrivacyLevel fromString(
    String? raw, {
    ChatPrivacyLevel fallback = ChatPrivacyLevel.everyone,
  }) {
    if (raw == null) return fallback;
    return ChatPrivacyLevel.values.firstWhere(
      (e) => e.value == raw,
      orElse: () => fallback,
    );
  }
}

@immutable
class ChatSettingsState {
  final ChatPrivacyLevel lastSeenPrivacy;
  final ChatPrivacyLevel phoneNumberPrivacy;
  final ChatPrivacyLevel directMessagePrivacy;
  final ChatPrivacyLevel groupInvitePrivacy;
  final bool readReceiptsEnabled;
  final bool syncContactsEnabled;
  final bool privateChatNotifications;
  final bool groupChatNotifications;
  final bool sendByEnter;
  final double messageFontSize;
  final bool isLoaded;

  const ChatSettingsState({
    this.lastSeenPrivacy = ChatPrivacyLevel.everyone,
    this.phoneNumberPrivacy = ChatPrivacyLevel.contacts,
    this.directMessagePrivacy = ChatPrivacyLevel.everyone,
    this.groupInvitePrivacy = ChatPrivacyLevel.everyone,
    this.readReceiptsEnabled = true,
    this.syncContactsEnabled = true,
    this.privateChatNotifications = true,
    this.groupChatNotifications = true,
    this.sendByEnter = false,
    this.messageFontSize = 14.0,
    this.isLoaded = false,
  });

  ChatSettingsState copyWith({
    ChatPrivacyLevel? lastSeenPrivacy,
    ChatPrivacyLevel? phoneNumberPrivacy,
    ChatPrivacyLevel? directMessagePrivacy,
    ChatPrivacyLevel? groupInvitePrivacy,
    bool? readReceiptsEnabled,
    bool? syncContactsEnabled,
    bool? privateChatNotifications,
    bool? groupChatNotifications,
    bool? sendByEnter,
    double? messageFontSize,
    bool? isLoaded,
  }) {
    return ChatSettingsState(
      lastSeenPrivacy: lastSeenPrivacy ?? this.lastSeenPrivacy,
      phoneNumberPrivacy: phoneNumberPrivacy ?? this.phoneNumberPrivacy,
      directMessagePrivacy: directMessagePrivacy ?? this.directMessagePrivacy,
      groupInvitePrivacy: groupInvitePrivacy ?? this.groupInvitePrivacy,
      readReceiptsEnabled: readReceiptsEnabled ?? this.readReceiptsEnabled,
      syncContactsEnabled: syncContactsEnabled ?? this.syncContactsEnabled,
      privateChatNotifications:
          privateChatNotifications ?? this.privateChatNotifications,
      groupChatNotifications:
          groupChatNotifications ?? this.groupChatNotifications,
      sendByEnter: sendByEnter ?? this.sendByEnter,
      messageFontSize: messageFontSize ?? this.messageFontSize,
      isLoaded: isLoaded ?? this.isLoaded,
    );
  }
}

class ChatSettingsNotifier extends AppNotifier<ChatSettingsState> {
  static const String _kLastSeen = 'chat_setting_last_seen_privacy';
  static const String _kPhone = 'chat_setting_phone_privacy';
  static const String _kDirectMsg = 'chat_setting_direct_msg_privacy';
  static const String _kGroupInvite = 'chat_setting_group_invite_privacy';
  static const String _kReadReceipts = 'chat_setting_read_receipts';
  static const String _kSyncContacts = 'chat_setting_sync_contacts';
  static const String _kPrivateNotif = 'chat_setting_private_notif';
  static const String _kGroupNotif = 'chat_setting_group_notif';
  static const String _kSendByEnter = 'chat_setting_send_by_enter';
  static const String _kFontSize = 'chat_setting_message_font_size';

  static bool get defaultSendByEnter =>
      kIsWeb ||
      (!kIsWeb &&
          (Platform.isWindows || Platform.isLinux || Platform.isMacOS));

  @override
  ChatSettingsState build() {
    Future.microtask(loadSettings);
    return ChatSettingsState(sendByEnter: defaultSendByEnter);
  }

  Future<void> loadSettings() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      state = ChatSettingsState(
        lastSeenPrivacy: ChatPrivacyLevel.fromString(
          prefs.getString(_kLastSeen),
          fallback: ChatPrivacyLevel.everyone,
        ),
        phoneNumberPrivacy: ChatPrivacyLevel.fromString(
          prefs.getString(_kPhone),
          fallback: ChatPrivacyLevel.contacts,
        ),
        directMessagePrivacy: ChatPrivacyLevel.fromString(
          prefs.getString(_kDirectMsg),
          fallback: ChatPrivacyLevel.everyone,
        ),
        groupInvitePrivacy: ChatPrivacyLevel.fromString(
          prefs.getString(_kGroupInvite),
          fallback: ChatPrivacyLevel.everyone,
        ),
        readReceiptsEnabled: prefs.getBool(_kReadReceipts) ?? true,
        syncContactsEnabled: prefs.getBool(_kSyncContacts) ?? true,
        privateChatNotifications: prefs.getBool(_kPrivateNotif) ?? true,
        groupChatNotifications: prefs.getBool(_kGroupNotif) ?? true,
        sendByEnter: prefs.getBool(_kSendByEnter) ?? defaultSendByEnter,
        messageFontSize: prefs.getDouble(_kFontSize) ?? 14.0,
        isLoaded: true,
      );
    } catch (_) {
      state = state.copyWith(isLoaded: true);
    }
  }

  Future<void> setLastSeenPrivacy(ChatPrivacyLevel level) async {
    state = state.copyWith(lastSeenPrivacy: level);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_kLastSeen, level.value);
    } catch (_) {}
  }

  Future<void> setPhoneNumberPrivacy(ChatPrivacyLevel level) async {
    state = state.copyWith(phoneNumberPrivacy: level);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_kPhone, level.value);
    } catch (_) {}
  }

  Future<void> setDirectMessagePrivacy(ChatPrivacyLevel level) async {
    state = state.copyWith(directMessagePrivacy: level);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_kDirectMsg, level.value);
    } catch (_) {}
  }

  Future<void> setGroupInvitePrivacy(ChatPrivacyLevel level) async {
    state = state.copyWith(groupInvitePrivacy: level);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_kGroupInvite, level.value);
    } catch (_) {}
  }

  Future<void> setReadReceiptsEnabled(bool enabled) async {
    state = state.copyWith(readReceiptsEnabled: enabled);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_kReadReceipts, enabled);
    } catch (_) {}
  }

  Future<void> setSyncContactsEnabled(bool enabled) async {
    state = state.copyWith(syncContactsEnabled: enabled);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_kSyncContacts, enabled);
    } catch (_) {}
  }

  Future<void> setPrivateChatNotifications(bool enabled) async {
    state = state.copyWith(privateChatNotifications: enabled);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_kPrivateNotif, enabled);
    } catch (_) {}
  }

  Future<void> setGroupChatNotifications(bool enabled) async {
    state = state.copyWith(groupChatNotifications: enabled);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_kGroupNotif, enabled);
    } catch (_) {}
  }

  Future<void> setSendByEnter(bool enabled) async {
    state = state.copyWith(sendByEnter: enabled);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_kSendByEnter, enabled);
    } catch (_) {}
  }

  Future<void> setMessageFontSize(double size) async {
    final clamped = size.clamp(12.0, 20.0);
    state = state.copyWith(messageFontSize: clamped);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setDouble(_kFontSize, clamped);
    } catch (_) {}
  }

  Future<void> resetToDefaults() async {
    state = ChatSettingsState(
      sendByEnter: defaultSendByEnter,
      isLoaded: true,
    );
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_kLastSeen);
      await prefs.remove(_kPhone);
      await prefs.remove(_kDirectMsg);
      await prefs.remove(_kGroupInvite);
      await prefs.remove(_kReadReceipts);
      await prefs.remove(_kSyncContacts);
      await prefs.remove(_kPrivateNotif);
      await prefs.remove(_kGroupNotif);
      await prefs.remove(_kSendByEnter);
      await prefs.remove(_kFontSize);
    } catch (_) {}
  }
}

final chatSettingsProvider =
    NotifierProvider<ChatSettingsNotifier, ChatSettingsState>(
      ChatSettingsNotifier.new,
    );
