import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/models/chat/chat_contact_model.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/provider/chat_settings_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/audio/chat_audio_player.dart';
import 'package:jahat/services/audio/chat_media_uploader.dart';
import 'package:jahat/services/chat/contacts_service.dart';
import 'package:jahat/services/chat_realtime_service.dart';
import 'package:jahat/services/database/chat_dao.dart';
import 'package:jahat/services/database_service.dart';
import 'package:uuid/uuid.dart';

enum ChatCategory {
  all('ALL', 'همه'),
  group('GROUP', 'گروه کلاسی'),
  direct('DIRECT', 'چت استاد'),
  support('SUPPORT', 'پشتیبانی'),
  channel('CHANNEL', 'کانال‌ها'),
  ai('AI', 'دستیار AI');

  final String value;
  final String labelFa;
  const ChatCategory(this.value, this.labelFa);

  static ChatCategory fromString(String? val) {
    return ChatCategory.values.firstWhere(
      (c) => c.value.toUpperCase() == (val ?? '').toUpperCase(),
      orElse: () => ChatCategory.all,
    );
  }
}

@immutable
class ChatAttachment {
  final String path;
  final String name;
  final MessageType type;
  final int? sizeBytes;
  final int? durationSec;
  final List<double>? waveformSamples;

  const ChatAttachment({
    required this.path,
    required this.name,
    required this.type,
    this.sizeBytes,
    this.durationSec,
    this.waveformSamples,
  });

  String get filePath => path;
  String get fileName => name;
  int? get fileSizeBytes => sizeBytes;

  String get formattedSize {
    final bytes = sizeBytes;
    if (bytes == null || bytes <= 0) return '';
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }
}

@immutable
class ChatState {
  final List<ChatRoom> rooms;
  final String? activeRoomId;
  final List<ChatMessage> activeRoomMessages;
  final ChatCategory selectedCategory;
  final bool isLoading;
  final bool isRoomsLoading;
  final bool isMessagesLoading;
  final bool isLoadingOlder;
  final bool hasMoreOlderMessages;
  final String? error;
  final ChatMessage? replyToMessage;
  final ChatAttachment? pendingAttachment;
  final String? playingVoiceMessageId;
  final bool isPlayingVoice;
  final Duration voicePlaybackPosition;
  final Map<String, List<String>> typingUsers;
  final String searchQuery;
  final bool isSearchingInRoom;
  final Set<String> mutedRoomIds;
  final Set<String> archivedRoomIds;
  final List<ChatContact> contacts;
  final bool isSyncingContacts;
  final bool contactsPermissionGranted;
  final bool contactsFirstOpenChecked;

  const ChatState({
    this.rooms = const [],
    this.activeRoomId,
    this.activeRoomMessages = const [],
    this.selectedCategory = ChatCategory.all,
    this.isLoading = false,
    this.isRoomsLoading = false,
    this.isMessagesLoading = false,
    this.isLoadingOlder = false,
    this.hasMoreOlderMessages = true,
    this.error,
    this.replyToMessage,
    this.pendingAttachment,
    this.playingVoiceMessageId,
    this.isPlayingVoice = false,
    this.voicePlaybackPosition = Duration.zero,
    this.typingUsers = const {},
    this.searchQuery = '',
    this.isSearchingInRoom = false,
    this.mutedRoomIds = const {},
    this.archivedRoomIds = const {},
    this.contacts = const [],
    this.isSyncingContacts = false,
    this.contactsPermissionGranted = false,
    this.contactsFirstOpenChecked = false,
  });

  String? get playingVoiceId => playingVoiceMessageId;

  double get voiceProgress {
    final msgId = playingVoiceMessageId;
    if (msgId == null) return 0.0;
    try {
      final msg = activeRoomMessages.firstWhere((m) => m.id == msgId);
      final totalSec = msg.audioDurationSec ?? 0;
      if (totalSec <= 0) return 0.0;
      return (voicePlaybackPosition.inMilliseconds / (totalSec * 1000)).clamp(
        0.0,
        1.0,
      );
    } catch (_) {
      return 0.0;
    }
  }

  List<ChatMessage> get filteredActiveMessages {
    if (searchQuery.trim().isEmpty) return activeRoomMessages;
    final q = searchQuery.trim().toLowerCase();
    return activeRoomMessages
        .where(
          (m) =>
              m.content.toLowerCase().contains(q) ||
              (m.fileName?.toLowerCase().contains(q) ?? false),
        )
        .toList();
  }

  List<ChatRoom> get filteredRooms {
    switch (selectedCategory) {
      case ChatCategory.all:
        return rooms;
      case ChatCategory.group:
        return rooms.where((r) => r.type == ChatRoomType.group).toList();
      case ChatCategory.direct:
        return rooms
            .where(
              (r) =>
                  r.type == ChatRoomType.direct &&
                  !r.id.contains('ai') &&
                  !r.title.contains('هوش') &&
                  !r.title.contains('AI') &&
                  !r.title.contains('جهت‌یار') &&
                  !r.title.contains('هد‌هد') &&
                  !(r.subtitle?.contains('هوش') ?? false),
            )
            .toList();
      case ChatCategory.support:
        return rooms.where((r) => r.type == ChatRoomType.support).toList();
      case ChatCategory.channel:
        return rooms.where((r) => r.type == ChatRoomType.channel).toList();
      case ChatCategory.ai:
        return rooms
            .where(
              (r) =>
                  r.id.contains('ai') ||
                  r.title.contains('هوش') ||
                  r.title.contains('AI') ||
                  r.title.contains('جهت‌یار') ||
                  r.title.contains('هد‌هد') ||
                  (r.subtitle?.contains('هوش') ?? false) ||
                  (r.subtitle?.contains('AI') ?? false) ||
                  (r.subtitle?.contains('مربی') ?? false),
            )
            .toList();
    }
  }

  ChatRoom? get activeRoom {
    if (activeRoomId == null) return null;
    try {
      return rooms.firstWhere((r) => r.id == activeRoomId);
    } catch (_) {
      return null;
    }
  }

  List<String> get activeRoomTypingUsers => activeRoomId != null
      ? (typingUsers[activeRoomId!] ?? const [])
      : const [];

  bool isRoomMuted(String roomId) => mutedRoomIds.contains(roomId);

  bool isRoomArchived(String roomId) => archivedRoomIds.contains(roomId);

  ChatState copyWith({
    List<ChatRoom>? rooms,
    String? activeRoomId,
    bool clearActiveRoomId = false,
    List<ChatMessage>? activeRoomMessages,
    ChatCategory? selectedCategory,
    bool? isLoading,
    bool? isRoomsLoading,
    bool? isMessagesLoading,
    bool? isLoadingOlder,
    bool? hasMoreOlderMessages,
    String? error,
    bool clearError = false,
    ChatMessage? replyToMessage,
    bool clearReplyTo = false,
    ChatAttachment? pendingAttachment,
    bool clearAttachment = false,
    String? playingVoiceMessageId,
    bool clearPlayingVoice = false,
    bool? isPlayingVoice,
    Duration? voicePlaybackPosition,
    Map<String, List<String>>? typingUsers,
    String? searchQuery,
    bool? isSearchingInRoom,
    Set<String>? mutedRoomIds,
    Set<String>? archivedRoomIds,
    List<ChatContact>? contacts,
    bool? isSyncingContacts,
    bool? contactsPermissionGranted,
    bool? contactsFirstOpenChecked,
  }) {
    return ChatState(
      rooms: rooms ?? this.rooms,
      activeRoomId: clearActiveRoomId
          ? null
          : (activeRoomId ?? this.activeRoomId),
      activeRoomMessages: activeRoomMessages ?? this.activeRoomMessages,
      selectedCategory: selectedCategory ?? this.selectedCategory,
      isLoading: isLoading ?? this.isLoading,
      isRoomsLoading: isRoomsLoading ?? this.isRoomsLoading,
      isMessagesLoading: isMessagesLoading ?? this.isMessagesLoading,
      isLoadingOlder: isLoadingOlder ?? this.isLoadingOlder,
      hasMoreOlderMessages: hasMoreOlderMessages ?? this.hasMoreOlderMessages,
      error: clearError ? null : (error ?? this.error),
      replyToMessage: clearReplyTo
          ? null
          : (replyToMessage ?? this.replyToMessage),
      pendingAttachment: clearAttachment
          ? null
          : (pendingAttachment ?? this.pendingAttachment),
      playingVoiceMessageId: clearPlayingVoice
          ? null
          : (playingVoiceMessageId ?? this.playingVoiceMessageId),
      isPlayingVoice: isPlayingVoice ?? this.isPlayingVoice,
      voicePlaybackPosition:
          voicePlaybackPosition ?? this.voicePlaybackPosition,
      typingUsers: typingUsers ?? this.typingUsers,
      searchQuery: searchQuery ?? this.searchQuery,
      isSearchingInRoom: isSearchingInRoom ?? this.isSearchingInRoom,
      mutedRoomIds: mutedRoomIds ?? this.mutedRoomIds,
      archivedRoomIds: archivedRoomIds ?? this.archivedRoomIds,
      contacts: contacts ?? this.contacts,
      isSyncingContacts: isSyncingContacts ?? this.isSyncingContacts,
      contactsPermissionGranted:
          contactsPermissionGranted ?? this.contactsPermissionGranted,
      contactsFirstOpenChecked:
          contactsFirstOpenChecked ?? this.contactsFirstOpenChecked,
    );
  }
}

class ChatNotifier extends AppNotifier<ChatState> {
  ApiService? _apiService;
  ChatApi? _chatApi;
  DatabaseService? _dbService;
  final ChatRealtimeService? _realtimeService;
  ContactsService? _contactsService;

  StreamSubscription<ChatMessage>? _messageSub;
  StreamSubscription<ChatTypingEvent>? _typingSub;
  StreamSubscription<ChatDeliveryReceipt>? _receiptSub;
  final Map<String, Timer> _typingTimers = {};
  ChatAudioPlayer? _audioPlayer;

  ChatNotifier([
    this._apiService,
    this._dbService,
    this._realtimeService,
    ChatApi? chatApi,
    this._contactsService,
  ]) : _chatApi = chatApi ?? _apiService?.chat;

  @override
  ChatState build() {
    try {
      _apiService ??= ref.watch(apiServiceProvider);
      _chatApi ??= _apiService?.chat;
    } catch (_) {}
    _dbService ??= DatabaseService();
    _audioPlayer ??= ChatAudioPlayer();
    _contactsService ??= ContactsService();
    _initRealtimeListeners();
    try {
      ref.onDispose(() {
        _messageSub?.cancel();
        _typingSub?.cancel();
        _receiptSub?.cancel();
        _audioPlayer?.dispose();
        _audioPlayer = null;
        for (final timer in _typingTimers.values) {
          timer.cancel();
        }
      });
    } catch (_) {}
    return const ChatState();
  }

  void _initRealtimeListeners() {
    final rt = _realtimeService;
    if (rt != null) {
      _messageSub = rt.onMessage.listen(handleIncomingMessage);
      _typingSub = rt.onTyping.listen((event) {
        handleTypingStatus(event.roomId, event.userName, event.isTyping);
      });
      _receiptSub = rt.onReceipt.listen((receipt) {
        handleDeliveryReceipt(receipt.messageId, receipt.status);
      });
    }
  }

  void dispose() {
    _messageSub?.cancel();
    _typingSub?.cancel();
    _receiptSub?.cancel();
    for (final timer in _typingTimers.values) {
      timer.cancel();
    }
    _typingTimers.clear();
  }

  /// Sets category filter
  void setCategory(ChatCategory category) {
    state = state.copyWith(selectedCategory: category);
  }

  /// Sets reply target message
  void setReplyTo(ChatMessage? message) {
    state = state.copyWith(replyToMessage: message);
  }

  /// Clears reply target
  void clearReplyTo() {
    state = state.copyWith(clearReplyTo: true);
  }

  /// Sets media attachment pending sending
  void setPendingAttachment(ChatAttachment? attachment) {
    state = state.copyWith(pendingAttachment: attachment);
  }

  void setAttachment(ChatAttachment? attachment) =>
      setPendingAttachment(attachment);

  /// Clears pending attachment
  void clearPendingAttachment() {
    state = state.copyWith(clearAttachment: true);
  }

  void clearAttachment() => clearPendingAttachment();

  /// Controls voice playback state
  void playVoice(String messageId) {
    _audioPlayer ??= ChatAudioPlayer();
    if (state.playingVoiceMessageId == messageId && state.isPlayingVoice) {
      pauseVoice();
    } else if (state.playingVoiceMessageId == messageId &&
        !state.isPlayingVoice) {
      state = state.copyWith(isPlayingVoice: true);
      _audioPlayer?.resume();
    } else {
      state = state.copyWith(
        playingVoiceMessageId: messageId,
        isPlayingVoice: true,
        voicePlaybackPosition: Duration.zero,
      );

      final msg = state.activeRoomMessages
          .where((m) => m.id == messageId)
          .firstOrNull;
      final totalSec = (msg?.audioDurationSec ?? 3).clamp(1, 300);
      final mediaUrl = msg?.mediaUrl ?? '';

      _audioPlayer?.play(
        mediaUrl: mediaUrl,
        startPosition: state.voicePlaybackPosition,
        fallbackDurationSec: totalSec,
        onCompleted: () {
          stopVoice();
        },
        onPositionChanged: (position, duration) {
          if (state.playingVoiceMessageId != messageId) return;
          if (msg?.audioDurationSec == null &&
              duration.inSeconds > 0 &&
              state.activeRoomMessages.any(
                (m) => m.id == messageId && m.audioDurationSec == null,
              )) {
            state = state.copyWith(
              activeRoomMessages: [
                for (final m in state.activeRoomMessages)
                  if (m.id == messageId)
                    m.copyWith(audioDurationSec: duration.inSeconds)
                  else
                    m,
              ],
            );
          }
          updateVoicePosition(position);
        },
      );
    }
  }

  void pauseVoice() {
    _audioPlayer?.pause();
    state = state.copyWith(isPlayingVoice: false);
  }

  void stopVoice() {
    _audioPlayer?.stop();
    state = state.copyWith(
      clearPlayingVoice: true,
      isPlayingVoice: false,
      voicePlaybackPosition: Duration.zero,
    );
  }

  void updateVoicePosition(Duration position) {
    state = state.copyWith(voicePlaybackPosition: position);
  }

  void updateVoicePositionFraction(double progress) {
    final msgId = state.playingVoiceMessageId;
    if (msgId != null) {
      try {
        final msg = state.activeRoomMessages.firstWhere((m) => m.id == msgId);
        final totalMs = (msg.audioDurationSec ?? 0) * 1000;
        final targetMs = (totalMs * progress).toInt();
        final targetPos = Duration(milliseconds: targetMs);
        _audioPlayer?.seekTo(targetPos);
        updateVoicePosition(targetPos);
      } catch (_) {}
    }
  }

  Future<ChatDao?> _getChatDao() async {
    final db = _dbService;
    if (db == null) return null;
    try {
      await db.database;
      return db.chatDao;
    } catch (e) {
      debugPrint('[ChatProvider] _getChatDao error: $e');
      return null;
    }
  }

  static List<ChatRoom> sortRoomsByRecent(List<ChatRoom> rooms) {
    final sorted = List<ChatRoom>.from(rooms);
    sorted.sort((a, b) {
      final aTime = a.lastMessage?.createdAt ?? a.updatedAt;
      final bTime = b.lastMessage?.createdAt ?? b.updatedAt;
      return bTime.compareTo(aTime);
    });
    return sorted;
  }

  /// Loads chat rooms from API first, caching in DAO, falling back to local SQLite.
  Future<void> loadRooms() async {
    state = state.copyWith(
      isLoading: true,
      isRoomsLoading: true,
      clearError: true,
    );
    final chatApi = _chatApi ?? _apiService?.chat;
    final dao = await _getChatDao();
    final deletedIds = dao != null ? await dao.getDeletedRoomIds() : <String>{};
    final archivedIds = dao != null
        ? await dao.getArchivedRoomIds()
        : state.archivedRoomIds;

    if (chatApi != null) {
      try {
        final freshRooms = await chatApi.getRooms();
        final nonDeleted = freshRooms
            .where((r) => !deletedIds.contains(r.id))
            .toList();
        final sorted = sortRoomsByRecent(nonDeleted);
        state = state.copyWith(
          rooms: sorted,
          archivedRoomIds: archivedIds,
          isRoomsLoading: false,
          isLoading: state.isMessagesLoading,
        );
        if (dao != null) {
          await dao.saveRooms(sorted);
        }
        return;
      } catch (e) {
        debugPrint('[ChatProvider] loadRooms API error: $e');
      }
    }

    if (dao != null) {
      try {
        final cachedRooms = await dao.getRooms();
        if (cachedRooms.isNotEmpty) {
          final nonDeleted = cachedRooms
              .where((r) => !deletedIds.contains(r.id))
              .toList();
          state = state.copyWith(
            rooms: sortRoomsByRecent(nonDeleted),
            archivedRoomIds: archivedIds,
            isRoomsLoading: false,
            isLoading: state.isMessagesLoading,
          );
          return;
        }
      } catch (e) {
        debugPrint('[ChatProvider] loadRooms cache error: $e');
      }
    }

    state = state.copyWith(
      rooms: const [],
      archivedRoomIds: archivedIds,
      isRoomsLoading: false,
      isLoading: state.isMessagesLoading,
    );
  }

  /// Selects active chat room and loads its messages.
  Future<void> selectRoom(String roomId) async {
    stopVoice();
    await loadMessages(roomId);
  }

  /// Loads messages for room: tries API first, caches to DAO, falls back to DAO.
  Future<void> loadMessages(String roomId) async {
    final isDifferentRoom = state.activeRoomId != roomId;
    state = state.copyWith(
      activeRoomId: roomId,
      activeRoomMessages: isDifferentRoom ? const [] : state.activeRoomMessages,
      isLoading: true,
      isMessagesLoading: true,
      clearError: true,
    );
    _realtimeService?.subscribeToRoom(roomId);
    final rt = _realtimeService;
    if (rt != null && !rt.isConnected) {
      unawaited(rt.connect());
    }

    final chatApi = _chatApi ?? _apiService?.chat;
    final db = _dbService;

    if (chatApi != null) {
      try {
        final rawFresh = await chatApi.getMessages(roomId);
        final freshMessages = rawFresh.where((msg) {
          return !msg.content.contains(
            'من به عنوان جهت‌یار، دستیار هوشمند شما در مؤسسه جهت در کنار شما هستم!',
          );
        }).toList();
        final enrichedMessages = freshMessages.map((msg) {
          if ((msg.replyToMessageSnippet == null ||
                  msg.replyToMessageSnippet!.isEmpty) &&
              msg.replyToMessageId != null) {
            final target = freshMessages
                .where((m) => m.id == msg.replyToMessageId)
                .firstOrNull;
            if (target != null) {
              final snippet = target.content.isNotEmpty
                  ? target.content
                  : (target.isVoice
                        ? 'پیام صوتی'
                        : (target.isImage
                              ? 'تصویر'
                              : (target.isVideo
                                    ? 'ویدیو'
                                    : target.type.value)));
              return msg.copyWith(replyToMessageSnippet: snippet);
            }
          }
          return msg;
        }).toList();

        state = state.copyWith(
          activeRoomMessages: enrichedMessages,
          isMessagesLoading: false,
          isLoading: state.isRoomsLoading,
        );
        if (db != null) {
          await db.chatDao.saveMessages(enrichedMessages);
          await db.chatDao.markRoomMessagesAsRead(roomId);
        }
        _resetRoomUnread(roomId);
        return;
      } catch (e) {
        debugPrint('[ChatProvider] loadMessages API error: $e');
      }
    }

    if (db != null) {
      try {
        final rawCached = await db.chatDao.getMessages(roomId);
        final cachedMessages = rawCached.where((msg) {
          return !msg.content.contains(
            'من به عنوان جهت‌یار، دستیار هوشمند شما در مؤسسه جهت در کنار شما هستم!',
          );
        }).toList();
        final enrichedCache = cachedMessages.map((msg) {
          if ((msg.replyToMessageSnippet == null ||
                  msg.replyToMessageSnippet!.isEmpty) &&
              msg.replyToMessageId != null) {
            final target = cachedMessages
                .where((m) => m.id == msg.replyToMessageId)
                .firstOrNull;
            if (target != null) {
              final snippet = target.content.isNotEmpty
                  ? target.content
                  : (target.isVoice
                        ? 'پیام صوتی'
                        : (target.isImage
                              ? 'تصویر'
                              : (target.isVideo
                                    ? 'ویدیو'
                                    : target.type.value)));
              return msg.copyWith(replyToMessageSnippet: snippet);
            }
          }
          return msg;
        }).toList();

        state = state.copyWith(
          activeRoomMessages: enrichedCache,
          isMessagesLoading: false,
          isLoading: state.isRoomsLoading,
        );
        await db.chatDao.markRoomMessagesAsRead(roomId);
        _resetRoomUnread(roomId);
        return;
      } catch (e) {
        debugPrint('[ChatProvider] loadMessages cache error: $e');
      }
    }

    state = state.copyWith(
      activeRoomMessages: const [],
      isMessagesLoading: false,
      isLoading: state.isRoomsLoading,
    );
    _resetRoomUnread(roomId);
  }

  void _resetRoomUnread(String roomId) {
    final updatedRooms = state.rooms.map((r) {
      return r.id == roomId ? r.copyWith(unreadCount: 0) : r;
    }).toList();
    state = state.copyWith(rooms: updatedRooms);
  }

  /// Sends a new message (text, voice, image, document, video) with offline-first persistence.
  Future<void> sendMessage({
    required String content,
    MessageType type = MessageType.text,
    String? mediaUrl,
    String? fileName,
    int? fileSizeBytes,
    int? audioDurationSec,
    List<double>? waveformSamples,
    String? replyToId,
  }) async {
    final roomId = state.activeRoomId;
    if (roomId == null) return;

    final attachment = state.pendingAttachment;
    final effectiveType = (type != MessageType.text)
        ? type
        : (attachment != null ? attachment.type : MessageType.text);
    final effectiveMediaUrl = mediaUrl ?? attachment?.path;
    final effectiveFileName = fileName ?? attachment?.name;
    final effectiveSizeBytes = fileSizeBytes ?? attachment?.sizeBytes;
    final effectiveDuration = audioDurationSec ?? attachment?.durationSec;
    final effectiveWaveforms = waveformSamples ?? attachment?.waveformSamples;
    final effectiveReplyToId = replyToId ?? state.replyToMessage?.id;
    final effectiveReplySnippet = state.replyToMessage != null
        ? (state.replyToMessage!.content.isNotEmpty
              ? state.replyToMessage!.content
              : state.replyToMessage!.type.value)
        : null;

    final newMsg = ChatMessage(
      id: const Uuid().v4(),
      roomId: roomId,
      senderId: 'me',
      senderName: 'من',
      isFromMe: true,
      type: effectiveType,
      content: content.trim(),
      mediaUrl: effectiveMediaUrl,
      fileName: effectiveFileName,
      fileSizeBytes: effectiveSizeBytes,
      audioDurationSec: effectiveDuration,
      waveformSamples: effectiveWaveforms,
      replyToMessageId: effectiveReplyToId,
      replyToMessageSnippet: effectiveReplySnippet,
      status: MessageDeliveryStatus.pending,
      createdAt: DateTime.now(),
    );

    // 1. Immediately append to state and clear reply/attachment
    final updated = List<ChatMessage>.from(state.activeRoomMessages)
      ..add(newMsg);
    final updatedRooms = state.rooms.map((r) {
      return r.id == roomId
          ? r.copyWith(lastMessage: newMsg, updatedAt: DateTime.now())
          : r;
    }).toList();

    state = state.copyWith(
      activeRoomMessages: updated,
      rooms: sortRoomsByRecent(updatedRooms),
      clearReplyTo: true,
      clearAttachment: true,
    );

    final db = _dbService;
    final dao = await _getChatDao();
    if (dao != null) {
      try {
        await dao.saveMessage(newMsg);
      } catch (_) {}
    }

    // 2. Dispatch to server via ChatApi and broadcast via realtimeService
    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null) {
      try {
        // Upload local media file in background before remote send if needed
        String remoteMediaUrl = effectiveMediaUrl ?? '';
        if (remoteMediaUrl.isNotEmpty &&
            !remoteMediaUrl.startsWith('http') &&
            _apiService != null) {
          try {
            final uploader = ChatMediaUploader(_apiService!.media, _apiService);
            remoteMediaUrl = await uploader.uploadMedia(
              localPath: remoteMediaUrl,
              roomId: roomId,
              type: effectiveType,
              customFileName: effectiveFileName,
            );
          } catch (e) {
            debugPrint('[ChatProvider] Background media upload error: $e');
          }
        }

        final isRemoteUrl =
            remoteMediaUrl.startsWith('http://') ||
            remoteMediaUrl.startsWith('https://');

        if (remoteMediaUrl.isNotEmpty && !isRemoteUrl) {
          throw StateError('Attachment upload did not return a remote URL');
        }
        final serverMsg = await chatApi.sendMessage(
          roomId,
          text: content.trim(),
          type: effectiveType.value,
          mediaUrl: isRemoteUrl ? remoteMediaUrl : null,
          fileName: effectiveFileName,
          fileSizeBytes: effectiveSizeBytes,
          audioDurationSec: effectiveDuration,
          waveformSamples: effectiveWaveforms,
          replyToId: effectiveReplyToId,
          replyToSnippet: effectiveReplySnippet,
        );

        final sentMsg = serverMsg.copyWith(
          status: MessageDeliveryStatus.sent,
          isFromMe: true,
          mediaUrl:
              (serverMsg.mediaUrl != null && serverMsg.mediaUrl!.isNotEmpty)
              ? serverMsg.mediaUrl
              : (remoteMediaUrl.isNotEmpty
                    ? remoteMediaUrl
                    : effectiveMediaUrl),
          audioDurationSec: serverMsg.audioDurationSec ?? effectiveDuration,
          waveformSamples: serverMsg.waveformSamples ?? effectiveWaveforms,
          type: serverMsg.type != MessageType.text
              ? serverMsg.type
              : effectiveType,
          replyToMessageId:
              (serverMsg.replyToMessageId != null &&
                  serverMsg.replyToMessageId!.isNotEmpty)
              ? serverMsg.replyToMessageId
              : effectiveReplyToId,
          replyToMessageSnippet:
              (serverMsg.replyToMessageSnippet != null &&
                  serverMsg.replyToMessageSnippet!.isNotEmpty)
              ? serverMsg.replyToMessageSnippet
              : effectiveReplySnippet,
        );
        if (db != null) {
          if (newMsg.id != sentMsg.id) {
            try {
              await db.chatDao.deleteMessage(newMsg.id);
            } catch (_) {}
          }
          await db.chatDao.saveMessage(sentMsg);
        }
        _realtimeService?.broadcastMessage(sentMsg);

        final finalMessages = state.activeRoomMessages.map((m) {
          return m.id == newMsg.id ? sentMsg : m;
        }).toList();
        state = state.copyWith(activeRoomMessages: finalMessages);

        final currentRoom = state.rooms
            .where((r) => r.id == roomId)
            .firstOrNull;
        final isAiRoom =
            currentRoom != null &&
            (currentRoom.id.contains('ai') ||
                currentRoom.title.contains('جهت‌یار') ||
                currentRoom.title.contains('هد‌هد') ||
                currentRoom.title.contains('هوش') ||
                currentRoom.title.contains('صوتی') ||
                currentRoom.title.contains('AI'));
        if (isAiRoom) {
          // Immediately reload messages as server stores the assistant reply during sendMessage
          await loadMessages(roomId);
          Future.delayed(const Duration(milliseconds: 600), () {
            if (state.activeRoomId == roomId) {
              loadMessages(roomId);
            }
          });
        }
      } catch (e) {
        debugPrint('[ChatProvider] sendMessage failed: $e');
        final failedMsg = newMsg.copyWith(status: MessageDeliveryStatus.failed);
        if (db != null) {
          try {
            await db.chatDao.updateMessageStatus(
              newMsg.id,
              MessageDeliveryStatus.failed,
            );
          } catch (_) {}
        }
        final finalMessages = state.activeRoomMessages.map((m) {
          return m.id == newMsg.id ? failedMsg : m;
        }).toList();
        state = state.copyWith(activeRoomMessages: finalMessages);
        _realtimeService?.broadcastMessage(failedMsg);
      }
    } else {
      _realtimeService?.sendTextMessage(
        roomId: roomId,
        content: content.trim(),
        type: effectiveType.value,
        mediaUrl: effectiveMediaUrl,
        audioDurationSec: effectiveDuration,
        waveformSamples: effectiveWaveforms,
        replyToId: effectiveReplyToId,
        replyToSnippet: effectiveReplySnippet,
      );
      _realtimeService?.broadcastMessage(newMsg);
    }
  }

  /// Retries sending a message that previously failed or stayed pending.
  Future<void> retrySendMessage(String messageId) async {
    final msg = state.activeRoomMessages
        .where((m) => m.id == messageId)
        .firstOrNull;
    if (msg == null) return;

    final pendingMsg = msg.copyWith(status: MessageDeliveryStatus.pending);
    final updatedList = state.activeRoomMessages
        .map((m) => m.id == messageId ? pendingMsg : m)
        .toList();
    state = state.copyWith(activeRoomMessages: updatedList);

    final db = _dbService;
    if (db != null) {
      try {
        await db.chatDao.updateMessageStatus(
          messageId,
          MessageDeliveryStatus.pending,
        );
      } catch (_) {}
    }

    final roomId = msg.roomId;
    String remoteUrl = msg.mediaUrl ?? '';
    if (remoteUrl.isNotEmpty &&
        !remoteUrl.startsWith('http') &&
        _apiService != null) {
      try {
        final uploader = ChatMediaUploader(_apiService!.media, _apiService);
        remoteUrl = await uploader.uploadMedia(
          localPath: remoteUrl,
          roomId: roomId,
          type: msg.type,
          customFileName: msg.fileName,
        );
      } catch (e) {
        debugPrint('[ChatProvider] Retry upload error: $e');
      }
    }

    final isRemoteUrl =
        remoteUrl.startsWith('http://') || remoteUrl.startsWith('https://');

    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null) {
      try {
        if (remoteUrl.isNotEmpty && !isRemoteUrl) {
          throw StateError('Attachment upload did not return a remote URL');
        }
        final serverMsg = await chatApi.sendMessage(
          roomId,
          text: msg.content,
          type: msg.type.value,
          mediaUrl: isRemoteUrl ? remoteUrl : null,
          fileName: msg.fileName,
          fileSizeBytes: msg.fileSizeBytes,
          audioDurationSec: msg.audioDurationSec,
          waveformSamples: msg.waveformSamples,
          replyToId: msg.replyToMessageId,
          replyToSnippet: msg.replyToMessageSnippet,
        );

        final sentMsg = serverMsg.copyWith(
          id: msg.id,
          status: MessageDeliveryStatus.sent,
          isFromMe: true,
          mediaUrl:
              (serverMsg.mediaUrl != null && serverMsg.mediaUrl!.isNotEmpty)
              ? serverMsg.mediaUrl
              : (remoteUrl.isNotEmpty ? remoteUrl : msg.mediaUrl),
          audioDurationSec: serverMsg.audioDurationSec ?? msg.audioDurationSec,
          waveformSamples: serverMsg.waveformSamples ?? msg.waveformSamples,
          type: serverMsg.type != MessageType.text ? serverMsg.type : msg.type,
          replyToMessageId:
              (serverMsg.replyToMessageId != null &&
                  serverMsg.replyToMessageId!.isNotEmpty)
              ? serverMsg.replyToMessageId
              : msg.replyToMessageId,
          replyToMessageSnippet:
              (serverMsg.replyToMessageSnippet != null &&
                  serverMsg.replyToMessageSnippet!.isNotEmpty)
              ? serverMsg.replyToMessageSnippet
              : msg.replyToMessageSnippet,
        );

        if (db != null) {
          await db.chatDao.saveMessage(sentMsg);
        }
        _realtimeService?.broadcastMessage(sentMsg);

        final finalMessages = state.activeRoomMessages.map((m) {
          return m.id == messageId ? sentMsg : m;
        }).toList();
        state = state.copyWith(activeRoomMessages: finalMessages);
      } catch (e) {
        final failedMsg = msg.copyWith(status: MessageDeliveryStatus.failed);
        if (db != null) {
          try {
            await db.chatDao.updateMessageStatus(
              messageId,
              MessageDeliveryStatus.failed,
            );
          } catch (_) {}
        }
        final finalMessages = state.activeRoomMessages.map((m) {
          return m.id == messageId ? failedMsg : m;
        }).toList();
        state = state.copyWith(activeRoomMessages: finalMessages);
      }
    }
  }

  /// Deletes a specific message locally and from backend.
  Future<void> deleteMessage(String messageId) async {
    final currentMessages = state.activeRoomMessages;
    final updatedMessages = currentMessages
        .where((m) => m.id != messageId)
        .toList();
    state = state.copyWith(activeRoomMessages: updatedMessages);

    final db = _dbService;
    if (db != null) {
      try {
        await db.chatDao.deleteMessage(messageId);
      } catch (_) {}
    }

    final roomId = state.activeRoomId;
    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null && roomId != null) {
      try {
        await chatApi.deleteMessage(roomId, messageId);
      } catch (_) {}
    }
  }

  /// Clears message history for the given room.
  Future<void> clearRoomHistory(String roomId) async {
    if (state.activeRoomId == roomId) {
      state = state.copyWith(activeRoomMessages: const []);
    }

    final db = _dbService;
    if (db != null) {
      try {
        await db.chatDao.clearRoomMessages(roomId);
      } catch (_) {}
    }

    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null) {
      try {
        await chatApi.clearRoom(roomId);
      } catch (_) {}
    }
  }

  /// Deletes an entire room.
  Future<void> deleteRoom(String roomId) async {
    final updatedRooms = state.rooms.where((r) => r.id != roomId).toList();
    final updatedArchived = Set<String>.from(state.archivedRoomIds)
      ..remove(roomId);
    final isDeletingActive = state.activeRoomId == roomId;
    state = state.copyWith(
      rooms: sortRoomsByRecent(updatedRooms),
      archivedRoomIds: updatedArchived,
      clearActiveRoomId: isDeletingActive,
      activeRoomMessages: isDeletingActive
          ? const []
          : state.activeRoomMessages,
    );

    final dao = await _getChatDao();
    if (dao != null) {
      try {
        await dao.unarchiveRoom(roomId);
        await dao.deleteRoom(roomId);
      } catch (_) {}
    }

    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null) {
      try {
        await chatApi.deleteRoom(roomId);
      } catch (_) {}
    }
  }

  /// Toggles notification mute status for a room.
  void toggleMuteRoom(String roomId) {
    final newMuted = Set<String>.from(state.mutedRoomIds);
    if (newMuted.contains(roomId)) {
      newMuted.remove(roomId);
    } else {
      newMuted.add(roomId);
    }
    state = state.copyWith(mutedRoomIds: newMuted);
  }

  /// Archives a chat room locally.
  Future<void> archiveRoom(String roomId) async {
    final newArchived = Set<String>.from(state.archivedRoomIds)..add(roomId);
    state = state.copyWith(archivedRoomIds: newArchived);
    final dao = await _getChatDao();
    if (dao != null) {
      try {
        await dao.archiveRoom(roomId);
      } catch (_) {}
    }
  }

  /// Unarchives a chat room locally.
  Future<void> unarchiveRoom(String roomId) async {
    final newArchived = Set<String>.from(state.archivedRoomIds)..remove(roomId);
    state = state.copyWith(archivedRoomIds: newArchived);
    final dao = await _getChatDao();
    if (dao != null) {
      try {
        await dao.unarchiveRoom(roomId);
      } catch (_) {}
    }
  }

  /// Toggles archive status for a chat room.
  Future<void> toggleArchiveRoom(String roomId) async {
    if (state.isRoomArchived(roomId)) {
      await unarchiveRoom(roomId);
    } else {
      await archiveRoom(roomId);
    }
  }

  /// Sets in-room search query.
  void setRoomSearchQuery(String query) {
    state = state.copyWith(searchQuery: query);
  }

  /// Toggles in-room search bar.
  void toggleRoomSearch([bool? enabled]) {
    final target = enabled ?? !state.isSearchingInRoom;
    state = state.copyWith(
      isSearchingInRoom: target,
      searchQuery: target ? state.searchQuery : '',
    );
  }

  /// Loads older messages for pagination when scrolling to top.
  Future<void> loadOlderMessages(String roomId) async {
    if (state.isLoadingOlder || !state.hasMoreOlderMessages) return;
    state = state.copyWith(isLoadingOlder: true);

    final current = state.activeRoomMessages;
    final oldestMsg = current.isNotEmpty ? current.first : null;
    final before = oldestMsg?.createdAt.toIso8601String();

    final chatApi = _chatApi ?? _apiService?.chat;
    final db = _dbService;
    List<ChatMessage> older = [];

    if (chatApi != null && before != null) {
      try {
        older = await chatApi.getMessages(roomId, limit: 30, before: before);
      } catch (_) {}
    }

    if (older.isEmpty && db != null && before != null) {
      try {
        older = await db.chatDao.getMessages(roomId, limit: 30, before: before);
      } catch (_) {}
    }

    if (older.isEmpty) {
      state = state.copyWith(
        isLoadingOlder: false,
        hasMoreOlderMessages: false,
      );
      return;
    }

    if (db != null) {
      try {
        await db.chatDao.saveMessages(older);
      } catch (_) {}
    }

    final existingIds = current.map((m) => m.id).toSet();
    final uniqueOlder = older
        .where((m) => !existingIds.contains(m.id))
        .toList();

    state = state.copyWith(
      activeRoomMessages: [...uniqueOlder, ...current],
      isLoadingOlder: false,
      hasMoreOlderMessages: older.length >= 20,
    );
  }

  /// Handles incoming real-time message
  void handleIncomingMessage(ChatMessage message) {
    final roomId = message.roomId;
    final isActive = state.activeRoomId == roomId;

    ChatMessage resolvedMessage = message;
    if (resolvedMessage.replyToMessageId != null &&
        (resolvedMessage.replyToMessageSnippet == null ||
            resolvedMessage.replyToMessageSnippet!.isEmpty)) {
      final target = state.activeRoomMessages
          .where((m) => m.id == resolvedMessage.replyToMessageId)
          .firstOrNull;
      if (target != null) {
        final snippet = target.content.isNotEmpty
            ? target.content
            : (target.isVoice
                  ? 'پیام صوتی'
                  : (target.isImage
                        ? 'تصویر'
                        : (target.isVideo ? 'ویدیو' : target.type.value)));
        resolvedMessage = resolvedMessage.copyWith(
          replyToMessageSnippet: snippet,
        );
      }
    }

    if (isActive) {
      final exists = state.activeRoomMessages.any(
        (m) => m.id == resolvedMessage.id,
      );
      if (!exists) {
        state = state.copyWith(
          activeRoomMessages: [...state.activeRoomMessages, resolvedMessage],
        );
      } else {
        final updatedMessages = state.activeRoomMessages.map((m) {
          return m.id == resolvedMessage.id
              ? m.copyWith(
                  status: resolvedMessage.status,
                  replyToMessageSnippet:
                      (resolvedMessage.replyToMessageSnippet != null &&
                          resolvedMessage.replyToMessageSnippet!.isNotEmpty)
                      ? resolvedMessage.replyToMessageSnippet
                      : m.replyToMessageSnippet,
                )
              : m;
        }).toList();
        state = state.copyWith(activeRoomMessages: updatedMessages);
      }
    }

    final updatedRooms = state.rooms.map((r) {
      if (r.id == roomId) {
        return r.copyWith(
          lastMessage: resolvedMessage,
          unreadCount: isActive ? 0 : r.unreadCount + 1,
          updatedAt: resolvedMessage.createdAt,
        );
      }
      return r;
    }).toList();

    state = state.copyWith(rooms: sortRoomsByRecent(updatedRooms));
  }

  /// Handles real-time typing indicator
  void handleTypingStatus(String roomId, String userName, bool isTyping) {
    final currentMap = Map<String, List<String>>.from(state.typingUsers);
    final roomUsers = List<String>.from(currentMap[roomId] ?? []);

    if (isTyping) {
      if (!roomUsers.contains(userName)) {
        roomUsers.add(userName);
      }
      currentMap[roomId] = roomUsers;

      _typingTimers[roomId]?.cancel();
      _typingTimers[roomId] = Timer(const Duration(seconds: 4), () {
        handleTypingStatus(roomId, userName, false);
      });
    } else {
      roomUsers.remove(userName);
      if (roomUsers.isEmpty) {
        currentMap.remove(roomId);
      } else {
        currentMap[roomId] = roomUsers;
      }
    }

    state = state.copyWith(typingUsers: currentMap);
  }

  /// Handles real-time delivery receipt
  void handleDeliveryReceipt(String messageId, MessageDeliveryStatus status) {
    final updatedMessages = state.activeRoomMessages.map((m) {
      return m.id == messageId ? m.copyWith(status: status) : m;
    }).toList();

    state = state.copyWith(activeRoomMessages: updatedMessages);
  }

  /// Marks entire room as read locally and in database
  Future<void> markRoomAsRead(String roomId) async {
    final dao = await _getChatDao();
    if (dao != null) {
      try {
        await dao.markRoomMessagesAsRead(roomId);
      } catch (_) {}
    }

    final updatedRooms = state.rooms.map((r) {
      return r.id == roomId ? r.copyWith(unreadCount: 0) : r;
    }).toList();

    state = state.copyWith(rooms: updatedRooms);
  }

  /// Look up user by phone number for starting private chat
  Future<Map<String, dynamic>?> lookupUserByPhone(String phone) async {
    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null) {
      return await chatApi.lookupUserByPhone(phone);
    }
    return null;
  }

  /// Creates a new chat room via API.
  Future<ChatRoom?> createRoom({
    required String title,
    String type = 'DIRECT',
    String? subtitle,
    String? avatarUrl,
    String? targetMobile,
    String? targetUserId,
  }) async {
    final normalizedType = type.toUpperCase();
    if (refOrNull != null) {
      final userState = refOrNull!.read(userProviderNotifier);
      final hasUserData =
          userState.userData != null || userState.userRole != null;
      if (hasUserData &&
          !userState.isAdmin &&
          (normalizedType == 'GROUP' ||
              normalizedType == 'CHANNEL' ||
              normalizedType != 'DIRECT')) {
        debugPrint(
          '[ChatProvider] Permission denied: regular users can only create direct chat',
        );
        state = state.copyWith(
          error: 'تنها مدیران سیستم مجاز به ایجاد گروه و کانال هستند',
        );
        return null;
      }
    }

    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null) {
      try {
        final newRoom = await chatApi.createRoom(
          title: title,
          type: type,
          subtitle: subtitle,
          avatarUrl: avatarUrl,
          targetMobile: targetMobile,
          targetUserId: targetUserId,
        );
        final exists = state.rooms.any((r) => r.id == newRoom.id);
        final updatedRooms = exists
            ? state.rooms.map((r) => r.id == newRoom.id ? newRoom : r).toList()
            : [newRoom, ...state.rooms];
        final sorted = sortRoomsByRecent(updatedRooms);
        state = state.copyWith(rooms: sorted);
        final dao = await _getChatDao();
        if (dao != null) {
          await dao.unmarkRoomDeleted(newRoom.id);
          await dao.saveRooms([newRoom]);
        }
        return newRoom;
      } catch (e) {
        debugPrint('[ChatProvider] createRoom error: $e');
        state = state.copyWith(error: e.toString());
      }
    }
    return null;
  }

  /// Loads saved registered contacts from local SQLite and merges with server if available.
  Future<List<ChatContact>> loadContacts() async {
    final dao = await _getChatDao();
    List<ChatContact> localContacts = [];
    if (dao != null) {
      try {
        localContacts = await dao.getContacts();
        if (localContacts.isNotEmpty) {
          state = state.copyWith(contacts: localContacts);
        }
      } catch (_) {}
    }

    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null) {
      try {
        final remoteContacts = await chatApi.getContacts();
        if (remoteContacts.isNotEmpty) {
          final mergedByMobile = <String, ChatContact>{};
          for (final c in localContacts) {
            mergedByMobile[c.mobile] = c;
          }
          for (final c in remoteContacts) {
            if (c.isRegistered) {
              mergedByMobile[c.mobile] = c;
            }
          }
          final merged = mergedByMobile.values.toList()
            ..sort((a, b) => a.name.compareTo(b.name));
          state = state.copyWith(contacts: merged);
          if (dao != null) {
            await dao.saveContacts(merged);
          }
          return merged;
        }
      } catch (_) {}
    }

    return localContacts;
  }

  /// On first open of the chat page, asks the user for contacts permission.
  /// If approved, reads device contacts, checks which ones are registered in the app,
  /// and saves only the registered contacts using mobile number as main identifier.
  Future<void> initContactsOnFirstOpen() async {
    await loadContacts();

    final settings = ref.read(chatSettingsProvider);
    if (!settings.syncContactsEnabled) return;

    final service = _contactsService ?? ContactsService();
    _contactsService = service;

    final alreadyAsked = await service.hasAskedFirstOpenPermission();
    if (!alreadyAsked) {
      await service.markFirstOpenPermissionAsked();
      final granted = await service.requestPermission();
      state = state.copyWith(
        contactsPermissionGranted: granted,
        contactsFirstOpenChecked: true,
      );
      if (granted) {
        await syncContactsFromDevice(requestPermission: false);
      }
    } else {
      final hasPerm = await service.hasPermission();
      state = state.copyWith(
        contactsPermissionGranted: hasPerm,
        contactsFirstOpenChecked: true,
      );
      if (hasPerm && state.contacts.isEmpty) {
        await syncContactsFromDevice(requestPermission: false);
      }
    }
  }

  /// Requests contacts permission (if needed), reads device contacts,
  /// checks which ones are registered in the app, and saves only registered ones
  /// using mobile number as main identifier.
  Future<List<ChatContact>> syncContactsFromDevice({
    bool requestPermission = true,
  }) async {
    final settings = ref.read(chatSettingsProvider);
    if (!settings.syncContactsEnabled && !requestPermission) {
      return state.contacts;
    }

    final service = _contactsService ?? ContactsService();
    _contactsService = service;

    state = state.copyWith(isSyncingContacts: true);

    if (requestPermission) {
      final granted = await service.requestPermission();
      if (!granted) {
        state = state.copyWith(
          isSyncingContacts: false,
          contactsPermissionGranted: false,
        );
        return state.contacts;
      }
      state = state.copyWith(contactsPermissionGranted: true);
    }

    try {
      final deviceEntries = await service.getDeviceContacts();
      return await checkAndSaveRegisteredContacts(deviceEntries);
    } catch (e) {
      debugPrint('[ChatProvider] syncContactsFromDevice error: $e');
      state = state.copyWith(isSyncingContacts: false);
      return state.contacts;
    }
  }

  /// Checks which of the provided device contacts are registered in the app,
  /// and saves only registered contacts for the user using mobile number as main identifier.
  Future<List<ChatContact>> checkAndSaveRegisteredContacts(
    List<DeviceContactEntry> deviceEntries,
  ) async {
    state = state.copyWith(isSyncingContacts: true);

    // Deduplicate and normalize by mobile number (main identifier)
    final Map<String, DeviceContactEntry> normalizedMap = {};
    for (final entry in deviceEntries) {
      final norm = ChatContact.normalizeMobile(entry.mobile);
      if (norm != null) {
        normalizedMap[norm] = DeviceContactEntry(
          name: entry.name.trim(),
          mobile: norm,
        );
      }
    }

    final uniqueEntries = normalizedMap.values.toList();
    final chatApi = _chatApi ?? _apiService?.chat;
    final dao = await _getChatDao();
    final Map<String, ChatContact> registeredByMobile = {};

    // Keep already saved contacts
    if (dao != null) {
      try {
        final existing = await dao.getContacts();
        for (final c in existing) {
          registeredByMobile[c.mobile] = c;
        }
      } catch (_) {}
    }
    for (final c in state.contacts) {
      registeredByMobile[c.mobile] = c;
    }

    if (chatApi != null && uniqueEntries.isNotEmpty) {
      bool syncedViaBatch = false;
      try {
        final batchResult = await chatApi.syncContacts(
          uniqueEntries.map((e) => e.toMap()).toList(),
        );
        syncedViaBatch = true;
        for (final c in batchResult) {
          final norm = ChatContact.normalizeMobile(c.mobile);
          if (norm != null && c.isRegistered) {
            final devEntry = normalizedMap[norm];
            registeredByMobile[norm] = c.copyWith(
              mobile: norm,
              deviceName: c.deviceName ?? devEntry?.name,
            );
          }
        }
      } catch (_) {}

      // Fallback to individual phone lookup ONLY if batch request completely failed (network/endpoint error)
      if (!syncedViaBatch) {
        for (final entry in uniqueEntries) {
          try {
            final userMap = await chatApi.lookupUserByPhone(entry.mobile);
            if (userMap != null) {
              final mobile =
                  ChatContact.normalizeMobile(
                    (userMap['mobile'] ?? entry.mobile).toString(),
                  ) ??
                  entry.mobile;
              final appName = (userMap['name'] ?? '').toString().trim();
              final displayName = appName.isNotEmpty
                  ? appName
                  : (entry.name.isNotEmpty ? entry.name : 'کاربر جهت');
              registeredByMobile[mobile] = ChatContact(
                mobile: mobile,
                userId: userMap['id']?.toString(),
                name: displayName,
                deviceName: entry.name.isNotEmpty ? entry.name : null,
                avatarUrl: (userMap['avatarUrl'] ?? userMap['avatar'])
                    ?.toString(),
                isRegistered: true,
                updatedAt: DateTime.now(),
              );
            }
          } catch (_) {}
        }
      }
    }

    final savedList = registeredByMobile.values.toList()
      ..sort((a, b) => a.name.compareTo(b.name));

    if (dao != null && savedList.isNotEmpty) {
      try {
        await dao.saveContacts(savedList);
      } catch (_) {}
    }

    state = state.copyWith(contacts: savedList, isSyncingContacts: false);
    return savedList;
  }

  /// Clears all saved contacts locally and resets on server.
  Future<void> clearSyncedContacts() async {
    final dao = await _getChatDao();
    if (dao != null) {
      try {
        await dao.clearContacts();
      } catch (_) {}
    }
    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null) {
      try {
        await chatApi.clearContacts();
      } catch (_) {}
    }
    state = state.copyWith(contacts: const []);
  }
}

final chatProvider = NotifierProvider<ChatNotifier, ChatState>(() {
  return ChatNotifier();
});

final chatListProvider = Provider<List<ChatRoom>>((ref) {
  return ref.watch(chatProvider.select((s) => s.rooms));
});

final chatContactsProvider = Provider<List<ChatContact>>((ref) {
  return ref.watch(chatProvider.select((s) => s.contacts));
});

final chatMessagesProvider = Provider.family<List<ChatMessage>, String>((
  ref,
  roomId,
) {
  final chatState = ref.watch(chatProvider);
  if (chatState.activeRoomId == roomId) {
    return chatState.activeRoomMessages;
  }
  return const [];
});

final chatFilteredRoomsProvider = Provider<List<ChatRoom>>((ref) {
  return ref.watch(chatProvider.select((s) => s.filteredRooms));
});
