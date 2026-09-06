import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';
import 'package:uuid/uuid.dart';

@immutable
class ChatState {
  final List<ChatRoom> rooms;
  final String? activeRoomId;
  final List<ChatMessage> activeRoomMessages;
  final bool isLoading;
  final String? error;

  const ChatState({
    this.rooms = const [],
    this.activeRoomId,
    this.activeRoomMessages = const [],
    this.isLoading = false,
    this.error,
  });

  ChatState copyWith({
    List<ChatRoom>? rooms,
    String? activeRoomId,
    List<ChatMessage>? activeRoomMessages,
    bool? isLoading,
    String? error,
  }) {
    return ChatState(
      rooms: rooms ?? this.rooms,
      activeRoomId: activeRoomId ?? this.activeRoomId,
      activeRoomMessages: activeRoomMessages ?? this.activeRoomMessages,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
    );
  }
}

class ChatNotifier extends StateNotifier<ChatState> {
  final ApiService _apiService;
  final DatabaseService _dbService;

  ChatNotifier(this._apiService, [DatabaseService? dbService])
      : _dbService = dbService ?? DatabaseService(),
        super(const ChatState());

  /// Loads chat rooms from local SQLite first, then fetches fresh list from API.
  Future<void> loadRooms() async {
    state = state.copyWith(isLoading: true);

    try {
      final cachedRooms = await _dbService.chatDao.getRooms();
      if (cachedRooms.isNotEmpty) {
        state = state.copyWith(rooms: cachedRooms, isLoading: false);
      }
    } catch (_) {}

    try {
      final comments = await _apiService.comments.getComments(
        targetType: 'CHAT_ROOM_LIST',
        targetId: 'global',
      );
      // If server provides rooms via comments/chat endpoint
      if (comments.isNotEmpty) {
        final freshRooms = comments
            .map((c) => ChatRoom.fromJson(c as Map<String, dynamic>))
            .toList();
        state = state.copyWith(rooms: freshRooms, isLoading: false);
        await _dbService.chatDao.saveRooms(freshRooms);
      } else {
        state = state.copyWith(isLoading: false);
      }
    } catch (_) {
      state = state.copyWith(isLoading: false);
    }
  }

  /// Selects active chat room and loads its messages.
  Future<void> selectRoom(String roomId) async {
    state = state.copyWith(activeRoomId: roomId, isLoading: true);

    try {
      final cachedMessages = await _dbService.chatDao.getMessages(roomId);
      state =
          state.copyWith(activeRoomMessages: cachedMessages, isLoading: false);
    } catch (_) {
      state = state.copyWith(isLoading: false);
    }
  }

  /// Sends a new message in the active room with offline-first persistence.
  Future<void> sendMessage({
    required String content,
    MessageType type = MessageType.text,
    String? mediaUrl,
    int? audioDurationSec,
    List<double>? waveformSamples,
    String? replyToId,
  }) async {
    if (state.activeRoomId == null || content.trim().isEmpty) return;

    final newMsg = ChatMessage(
      id: const Uuid().v4(),
      roomId: state.activeRoomId!,
      senderId: 'me',
      senderName: 'من',
      isFromMe: true,
      type: type,
      content: content.trim(),
      mediaUrl: mediaUrl,
      audioDurationSec: audioDurationSec,
      waveformSamples: waveformSamples,
      replyToMessageId: replyToId,
      status: MessageDeliveryStatus.pending,
      createdAt: DateTime.now(),
    );

    // 1. Immediately append to local state
    final updated = List<ChatMessage>.from(state.activeRoomMessages)
      ..add(newMsg);
    state = state.copyWith(activeRoomMessages: updated);
    await _dbService.chatDao.saveMessage(newMsg);

    // 2. Dispatch to server
    try {
      await _apiService.comments.createComment(
        targetType: 'CHAT_ROOM',
        targetId: state.activeRoomId!,
        content: content.trim(),
        parentId: replyToId,
      );

      final sentMsg = newMsg.copyWith(status: MessageDeliveryStatus.sent);
      await _dbService.chatDao.saveMessage(sentMsg);

      final finalMessages = state.activeRoomMessages.map((m) {
        return m.id == newMsg.id ? sentMsg : m;
      }).toList();
      state = state.copyWith(activeRoomMessages: finalMessages);
    } catch (_) {
      // Message stays pending in SQLite for offline sync
    }
  }
}

final chatProvider = StateNotifierProvider<ChatNotifier, ChatState>((ref) {
  final apiService = ref.watch(apiServiceProvider);
  return ChatNotifier(apiService);
});
