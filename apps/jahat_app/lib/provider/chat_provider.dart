import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/chat_realtime_service.dart';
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
  final String? error;
  final ChatMessage? replyToMessage;
  final ChatAttachment? pendingAttachment;
  final String? playingVoiceMessageId;
  final bool isPlayingVoice;
  final Duration voicePlaybackPosition;
  final Map<String, List<String>> typingUsers;

  const ChatState({
    this.rooms = const [],
    this.activeRoomId,
    this.activeRoomMessages = const [],
    this.selectedCategory = ChatCategory.all,
    this.isLoading = false,
    this.error,
    this.replyToMessage,
    this.pendingAttachment,
    this.playingVoiceMessageId,
    this.isPlayingVoice = false,
    this.voicePlaybackPosition = Duration.zero,
    this.typingUsers = const {},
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
                  !r.title.contains('AI'),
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
                  r.title.contains('AI'),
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

  ChatState copyWith({
    List<ChatRoom>? rooms,
    String? activeRoomId,
    List<ChatMessage>? activeRoomMessages,
    ChatCategory? selectedCategory,
    bool? isLoading,
    String? error,
    ChatMessage? replyToMessage,
    bool clearReplyTo = false,
    ChatAttachment? pendingAttachment,
    bool clearAttachment = false,
    String? playingVoiceMessageId,
    bool clearPlayingVoice = false,
    bool? isPlayingVoice,
    Duration? voicePlaybackPosition,
    Map<String, List<String>>? typingUsers,
  }) {
    return ChatState(
      rooms: rooms ?? this.rooms,
      activeRoomId: activeRoomId ?? this.activeRoomId,
      activeRoomMessages: activeRoomMessages ?? this.activeRoomMessages,
      selectedCategory: selectedCategory ?? this.selectedCategory,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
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
    );
  }
}

class ChatNotifier extends StateNotifier<ChatState> {
  final ApiService? _apiService;
  final ChatApi? _chatApi;
  final DatabaseService? _dbService;
  final ChatRealtimeService? _realtimeService;

  StreamSubscription<ChatMessage>? _messageSub;
  StreamSubscription<ChatTypingEvent>? _typingSub;
  StreamSubscription<ChatDeliveryReceipt>? _receiptSub;
  final Map<String, Timer> _typingTimers = {};

  ChatNotifier([
    this._apiService,
    this._dbService,
    this._realtimeService,
    ChatApi? chatApi,
  ]) : _chatApi = chatApi ?? _apiService?.chat,
       super(const ChatState()) {
    _initRealtimeListeners();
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

  @override
  void dispose() {
    _messageSub?.cancel();
    _typingSub?.cancel();
    _receiptSub?.cancel();
    for (final timer in _typingTimers.values) {
      timer.cancel();
    }
    _typingTimers.clear();
    super.dispose();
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
    if (state.playingVoiceMessageId == messageId && state.isPlayingVoice) {
      pauseVoice();
    } else {
      state = state.copyWith(
        playingVoiceMessageId: messageId,
        isPlayingVoice: true,
        voicePlaybackPosition: Duration.zero,
      );
    }
  }

  void pauseVoice() {
    state = state.copyWith(isPlayingVoice: false);
  }

  void stopVoice() {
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
        updateVoicePosition(Duration(milliseconds: targetMs));
      } catch (_) {}
    }
  }

  /// Loads chat rooms from API first, caching in DAO, falling back to local SQLite.
  Future<void> loadRooms() async {
    state = state.copyWith(isLoading: true);
    final chatApi = _chatApi ?? _apiService?.chat;
    final db = _dbService;

    if (chatApi != null) {
      try {
        final freshRooms = await chatApi.getRooms();
        if (freshRooms.isNotEmpty) {
          state = state.copyWith(rooms: freshRooms, isLoading: false);
          if (db != null) {
            await db.chatDao.saveRooms(freshRooms);
          }
          return;
        }
      } catch (_) {}
    }

    if (db != null) {
      try {
        final cachedRooms = await db.chatDao.getRooms();
        if (cachedRooms.isNotEmpty) {
          state = state.copyWith(rooms: cachedRooms, isLoading: false);
          return;
        }
      } catch (_) {}
    }

    if (state.rooms.isEmpty) {
      state = state.copyWith(rooms: _getDefaultRooms(), isLoading: false);
    } else {
      state = state.copyWith(isLoading: false);
    }
  }

  /// Selects active chat room and loads its messages.
  Future<void> selectRoom(String roomId) async {
    await loadMessages(roomId);
  }

  /// Loads messages for room: tries API first, caches to DAO, falls back to DAO.
  Future<void> loadMessages(String roomId) async {
    state = state.copyWith(activeRoomId: roomId, isLoading: true);
    _realtimeService?.subscribeToRoom(roomId);

    final chatApi = _chatApi ?? _apiService?.chat;
    final db = _dbService;

    if (chatApi != null) {
      try {
        final freshMessages = await chatApi.getMessages(roomId);
        if (freshMessages.isNotEmpty) {
          state = state.copyWith(
            activeRoomMessages: freshMessages,
            isLoading: false,
          );
          if (db != null) {
            await db.chatDao.saveMessages(freshMessages);
            await db.chatDao.markRoomMessagesAsRead(roomId);
          }
          _resetRoomUnread(roomId);
          return;
        }
      } catch (_) {}
    }

    if (db != null) {
      try {
        final cachedMessages = await db.chatDao.getMessages(roomId);
        if (cachedMessages.isNotEmpty) {
          state = state.copyWith(
            activeRoomMessages: cachedMessages,
            isLoading: false,
          );
          await db.chatDao.markRoomMessagesAsRead(roomId);
          _resetRoomUnread(roomId);
          return;
        }
      } catch (_) {}
    }

    state = state.copyWith(
      activeRoomMessages: _getDefaultMessagesForRoom(roomId),
      isLoading: false,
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
      rooms: updatedRooms,
      clearReplyTo: true,
      clearAttachment: true,
    );

    final db = _dbService;
    if (db != null) {
      try {
        await db.chatDao.saveMessage(newMsg);
      } catch (_) {}
    }

    // 2. Dispatch to server via ChatApi and broadcast via realtimeService
    final chatApi = _chatApi ?? _apiService?.chat;
    if (chatApi != null) {
      try {
        final serverMsg = await chatApi.sendMessage(
          roomId,
          text: content.trim(),
          type: effectiveType.value,
          mediaUrl: effectiveMediaUrl,
          audioDurationSec: effectiveDuration,
          waveformSamples: effectiveWaveforms,
          replyToId: effectiveReplyToId,
        );

        final sentMsg = serverMsg.copyWith(
          status: MessageDeliveryStatus.sent,
          isFromMe: true,
        );
        if (db != null) {
          await db.chatDao.saveMessage(sentMsg);
        }
        _realtimeService?.broadcastMessage(sentMsg);

        final finalMessages = state.activeRoomMessages.map((m) {
          return m.id == newMsg.id ? sentMsg : m;
        }).toList();
        state = state.copyWith(activeRoomMessages: finalMessages);
      } catch (_) {
        // Keeps status as pending for offline sync
        _realtimeService?.broadcastMessage(newMsg);
      }
    } else {
      _realtimeService?.broadcastMessage(newMsg);
    }
  }

  /// Handles incoming real-time message
  void handleIncomingMessage(ChatMessage message) {
    final roomId = message.roomId;
    final isActive = state.activeRoomId == roomId;

    if (isActive) {
      final exists = state.activeRoomMessages.any((m) => m.id == message.id);
      if (!exists) {
        state = state.copyWith(
          activeRoomMessages: [...state.activeRoomMessages, message],
        );
      }
    }

    final updatedRooms = state.rooms.map((r) {
      if (r.id == roomId) {
        return r.copyWith(
          lastMessage: message,
          unreadCount: isActive ? 0 : r.unreadCount + 1,
          updatedAt: message.createdAt,
        );
      }
      return r;
    }).toList();

    state = state.copyWith(rooms: updatedRooms);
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
    final db = _dbService;
    if (db != null) {
      try {
        await db.chatDao.markRoomMessagesAsRead(roomId);
      } catch (_) {}
    }

    final updatedRooms = state.rooms.map((r) {
      return r.id == roomId ? r.copyWith(unreadCount: 0) : r;
    }).toList();

    state = state.copyWith(rooms: updatedRooms);
  }

  List<ChatRoom> _getDefaultRooms() {
    return [
      ChatRoom(
        id: 'room_group_math',
        title: 'گروه کلاسی ریاضی پایه دهم',
        subtitle: 'استاد حسینی: تکالیف فصل اول در رودمپ قرار گرفت.',
        type: ChatRoomType.group,
        unreadCount: 3,
        isOnline: true,
        updatedAt: DateTime.now().subtract(const Duration(minutes: 15)),
      ),
      ChatRoom(
        id: 'room_tutor_direct',
        title: 'استاد احمدی (مدرس فیزیک)',
        subtitle: 'درود، راه حل تمرین شماره ۴ ارسال شد.',
        type: ChatRoomType.direct,
        unreadCount: 0,
        isOnline: false,
        updatedAt: DateTime.now().subtract(const Duration(hours: 4)),
      ),
      ChatRoom(
        id: 'room_support',
        title: 'پشتیبانی فنی و آموزشی جهت',
        subtitle: 'کارشناس: سلام، سوال شما بررسی شد.',
        type: ChatRoomType.support,
        unreadCount: 1,
        isOnline: true,
        updatedAt: DateTime.now().subtract(const Duration(hours: 1)),
      ),
      ChatRoom(
        id: 'room_channel_announcements',
        title: 'کانال اطلاعیه‌های موسسه جهت',
        subtitle: 'برنامه آزمون‌های جامع پایان ماه اعلام شد.',
        type: ChatRoomType.channel,
        unreadCount: 0,
        isOnline: false,
        updatedAt: DateTime.now().subtract(const Duration(days: 2)),
      ),
      ChatRoom(
        id: 'room_ai_assistant',
        title: 'دستیار هوشمند جهت‌یار AI',
        subtitle: 'هر سوالی درباره دروس و کارنامه داری بپرس!',
        type: ChatRoomType.direct,
        unreadCount: 0,
        isOnline: true,
        updatedAt: DateTime.now().subtract(const Duration(days: 1)),
      ),
    ];
  }

  List<ChatMessage> _getDefaultMessagesForRoom(String roomId) {
    return [
      ChatMessage(
        id: 'm1',
        roomId: roomId,
        senderId: 'tutor_1',
        senderName: 'استاد حسینی',
        isFromMe: false,
        content: 'سلام به همه دانش‌آموزان عزیز. کوئیز مبحث معادلات فعال شد.',
        createdAt: DateTime.now().subtract(const Duration(hours: 3)),
      ),
      ChatMessage(
        id: 'm2',
        roomId: roomId,
        senderId: 'me',
        senderName: 'من',
        isFromMe: true,
        content:
            'سلام استاد، سوال سوم بخش دلتای منفی مربوط به کدام فصل کتاب است؟',
        status: MessageDeliveryStatus.read,
        createdAt: DateTime.now().subtract(const Duration(hours: 2)),
      ),
      ChatMessage(
        id: 'm3',
        roomId: roomId,
        senderId: 'tutor_1',
        senderName: 'استاد حسینی',
        isFromMe: false,
        content: 'مربوط به صفحه ۴۸ کتاب است. حتماً تمرین‌های تکمیلی آن را هم بررسی کن.',
        createdAt: DateTime.now().subtract(const Duration(minutes: 45)),
      ),
    ];
  }
}

final chatProvider = StateNotifierProvider<ChatNotifier, ChatState>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  final chatApi = ref.watch(chatApiProvider);
  final realtimeService = ref.watch(chatRealtimeServiceProvider);
  final dbService = DatabaseService();
  return ChatNotifier(apiService, dbService, realtimeService, chatApi);
});

final chatListProvider = Provider<List<ChatRoom>>((ref) {
  return ref.watch(chatProvider).rooms;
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
  return ref.watch(chatProvider).filteredRooms;
});
