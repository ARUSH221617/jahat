import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'api_endpoints.dart';
import 'core_api_client.dart';

class ChatApi {
  final CoreApiClient _client;
  ChatApi(this._client);

  /// Lists chat rooms for the authenticated user.
  Future<List<ChatRoom>> getRooms({
    int limit = 20,
    int offset = 0,
  }) async {
    final response = await _client.get(
      ApiEndpoints.chatRooms,
      queryParameters: {
        'limit': limit,
        'offset': offset,
      },
    );
    List items = [];
    if (response is Map && response['rooms'] is List) {
      items = response['rooms'];
    } else if (response is Map && response['data'] is List) {
      items = response['data'];
    } else if (response is List) {
      items = response;
    }
    return items
        .map((e) => e is ChatRoom
            ? e
            : (e is Map
                ? ChatRoom.fromJson(Map<String, dynamic>.from(e))
                : e as ChatRoom))
        .toList();
  }

  /// Gets chronological message history for a specific chat room.
  Future<List<ChatMessage>> getMessages(
    String roomId, {
    int limit = 50,
    String? before,
  }) async {
    final response = await _client.get(
      ApiEndpoints.chatRoomMessages(roomId),
      queryParameters: {
        'limit': limit,
        if (before != null) 'before': before,
      },
    );
    List items = [];
    if (response is Map && response['messages'] is List) {
      items = response['messages'];
    } else if (response is Map && response['data'] is List) {
      items = response['data'];
    } else if (response is List) {
      items = response;
    }
    return items
        .map((e) => e is ChatMessage
            ? e
            : (e is Map
                ? ChatMessage.fromJson(Map<String, dynamic>.from(e))
                : e as ChatMessage))
        .toList();
  }

  /// Posts a new text, voice note, or media message to the specified room.
  Future<ChatMessage> sendMessage(
    String roomId, {
    required String text,
    String type = 'text',
    String? mediaUrl,
    int? audioDurationSec,
    List<double>? waveformSamples,
    String? replyToId,
  }) async {
    final response = await _client.post(
      ApiEndpoints.chatRoomMessages(roomId),
      data: {
        'content': text,
        'text': text,
        'type': type,
        if (mediaUrl != null) 'mediaUrl': mediaUrl,
        if (audioDurationSec != null) 'audioDurationSec': audioDurationSec,
        if (waveformSamples != null) 'waveformSamples': waveformSamples,
        if (replyToId != null) ...{
          'replyToMessageId': replyToId,
          'replyToId': replyToId,
        },
      },
    );
    final data = response is Map<String, dynamic>
        ? response
        : (response is Map
            ? Map<String, dynamic>.from(response)
            : <String, dynamic>{});
    final msgMap = data['message'] is Map<String, dynamic>
        ? data['message'] as Map<String, dynamic>
        : (data['message'] is Map
            ? Map<String, dynamic>.from(data['message'])
            : (data['data'] is Map
                ? Map<String, dynamic>.from(data['data'])
                : data));
    return ChatMessage.fromJson(msgMap);
  }

  /// Marks a specific chat message as read.
  Future<Map<String, dynamic>> markAsRead(String messageId) async {
    final response = await _client.post(
      ApiEndpoints.chatMessageRead(messageId),
    );
    return response is Map<String, dynamic>
        ? response
        : (response is Map
            ? Map<String, dynamic>.from(response)
            : <String, dynamic>{});
  }
}
