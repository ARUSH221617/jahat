import 'package:jahat/models/chat/chat_contact_model.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';

import 'api_endpoints.dart';
import 'core_api_client.dart';

class ChatApi {
  final CoreApiClient _client;
  ChatApi(this._client);

  /// Lists chat rooms for the authenticated user.
  Future<List<ChatRoom>> getRooms({int limit = 20, int offset = 0}) async {
    final response = await _client.get(
      ApiEndpoints.chatRooms,
      queryParameters: {'limit': limit, 'offset': offset},
    );
    List<dynamic> items = [];
    if (response is Map && response['rooms'] is List) {
      items = response['rooms'] as List<dynamic>;
    } else if (response is Map && response['data'] is List) {
      items = response['data'] as List<dynamic>;
    } else if (response is List) {
      items = response;
    }
    return items
        .map(
          (e) => e is ChatRoom
              ? e
              : (e is Map
                    ? ChatRoom.fromJson(Map<String, dynamic>.from(e))
                    : e as ChatRoom),
        )
        .toList();
  }

  /// Creates a new chat room.
  Future<ChatRoom> createRoom({
    required String title,
    String type = 'DIRECT',
    String? subtitle,
    String? avatarUrl,
    String? targetMobile,
    String? targetUserId,
  }) async {
    final response = await _client.post(
      ApiEndpoints.chatRooms,
      data: {
        'title': title,
        'type': type,
        'subtitle': ?subtitle,
        'avatarUrl': ?avatarUrl,
        'targetMobile': ?targetMobile,
        'targetUserId': ?targetUserId,
      },
    );
    final data = response is Map && response['room'] is Map
        ? response['room']
        : (response is Map && response['data'] is Map
              ? response['data']
              : response);
    return ChatRoom.fromJson(Map<String, dynamic>.from(data as Map));
  }

  /// Look up user by phone / mobile for private chat.
  Future<Map<String, dynamic>?> lookupUserByPhone(String phone) async {
    try {
      final response = await _client.get(
        ApiEndpoints.chatUserLookup,
        queryParameters: {'phone': phone},
      );
      if (response is Map && response['user'] != null) {
        return Map<String, dynamic>.from(response['user'] as Map);
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  /// Syncs a list of device contacts with the backend and returns only those
  /// registered in the app, keyed by mobile number.
  Future<List<ChatContact>> syncContacts(
    List<Map<String, String>> contacts,
  ) async {
    final response = await _client.post(
      ApiEndpoints.chatContactsSync,
      data: {'contacts': contacts},
    );
    List<dynamic> items = [];
    if (response is Map && response['contacts'] is List) {
      items = response['contacts'] as List<dynamic>;
    } else if (response is Map && response['data'] is List) {
      items = response['data'] as List<dynamic>;
    } else if (response is List) {
      items = response;
    }
    return items
        .map(
          (e) => e is ChatContact
              ? e
              : ChatContact.fromJson(Map<String, dynamic>.from(e as Map)),
        )
        .toList();
  }

  /// Retrieves the user's saved registered contacts from the server.
  Future<List<ChatContact>> getContacts() async {
    final response = await _client.get(ApiEndpoints.chatContacts);
    List<dynamic> items = [];
    if (response is Map && response['contacts'] is List) {
      items = response['contacts'] as List<dynamic>;
    } else if (response is Map && response['data'] is List) {
      items = response['data'] as List<dynamic>;
    } else if (response is List) {
      items = response;
    }
    return items
        .map(
          (e) => e is ChatContact
              ? e
              : ChatContact.fromJson(Map<String, dynamic>.from(e as Map)),
        )
        .toList();
  }

  /// Deletes the user's saved registered contacts from the server.
  Future<void> clearContacts() async {
    try {
      await _client.delete(ApiEndpoints.chatContacts);
    } catch (_) {}
  }

  /// Gets chronological message history for a specific chat room.
  Future<List<ChatMessage>> getMessages(
    String roomId, {
    int limit = 50,
    String? before,
  }) async {
    final response = await _client.get(
      ApiEndpoints.chatRoomMessages(roomId),
      queryParameters: {'limit': limit, 'before': ?before},
    );
    List<dynamic> items = [];
    if (response is Map && response['messages'] is List) {
      items = response['messages'] as List<dynamic>;
    } else if (response is Map && response['data'] is List) {
      items = response['data'] as List<dynamic>;
    } else if (response is List) {
      items = response;
    }
    return items
        .map(
          (e) => e is ChatMessage
              ? e
              : (e is Map
                    ? ChatMessage.fromJson(Map<String, dynamic>.from(e))
                    : e as ChatMessage),
        )
        .toList();
  }

  /// Posts a new text, voice note, or media message to the specified room.
  Future<ChatMessage> sendMessage(
    String roomId, {
    required String text,
    String type = 'text',
    String? mediaUrl,
    String? fileName,
    int? fileSizeBytes,
    int? audioDurationSec,
    List<double>? waveformSamples,
    String? replyToId,
    String? replyToSnippet,
  }) async {
    final response = await _client.post(
      ApiEndpoints.chatRoomMessages(roomId),
      data: {
        'content': text,
        'text': text,
        'type': type,
        'mediaUrl': ?mediaUrl,
        'fileName': ?fileName,
        'fileSizeBytes': ?fileSizeBytes,
        'audioDurationSec': ?audioDurationSec,
        'waveformSamples': ?waveformSamples,
        if (replyToId != null) ...{
          'replyToMessageId': replyToId,
          'replyToId': replyToId,
        },
        if (replyToSnippet != null) ...{
          'replyToMessageSnippet': replyToSnippet,
          'replyToSnippet': replyToSnippet,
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
              ? Map<String, dynamic>.from(data['message'] as Map)
              : (data['data'] is Map
                    ? Map<String, dynamic>.from(data['data'] as Map)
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

  /// Deletes a specific message in a chat room.
  Future<bool> deleteMessage(String roomId, String messageId) async {
    try {
      await _client.delete(
        '${ApiEndpoints.chatRoomMessages(roomId)}/$messageId',
      );
      return true;
    } catch (_) {
      return false;
    }
  }

  /// Deletes an entire chat room.
  Future<bool> deleteRoom(String roomId) async {
    try {
      await _client.delete('${ApiEndpoints.chatRooms}/$roomId');
      return true;
    } catch (_) {
      return false;
    }
  }

  /// Clears message history for a specific room.
  Future<bool> clearRoom(String roomId) async {
    try {
      await _client.delete(ApiEndpoints.chatRoomMessages(roomId));
      return true;
    } catch (_) {
      return false;
    }
  }
}
