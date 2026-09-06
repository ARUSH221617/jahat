import 'dart:convert';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:sqflite/sqflite.dart';

class ChatDao {
  final Database _db;

  ChatDao(this._db);

  static const String roomsTable = 'chat_rooms';
  static const String messagesTable = 'chat_messages';

  static Future<void> createTables(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS $roomsTable (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        subtitle TEXT,
        avatar_url TEXT,
        type TEXT NOT NULL,
        unread_count INTEGER DEFAULT 0,
        is_online INTEGER DEFAULT 0,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $messagesTable (
        id TEXT PRIMARY KEY,
        room_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        sender_avatar TEXT,
        is_from_me INTEGER NOT NULL,
        type TEXT NOT NULL,
        content TEXT NOT NULL,
        media_url TEXT,
        audio_duration_sec INTEGER,
        waveform_samples TEXT,
        reply_to_id TEXT,
        reply_to_snippet TEXT,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    ''');
  }

  /// Inserts or updates chat rooms.
  Future<void> saveRooms(List<ChatRoom> rooms) async {
    final batch = _db.batch();
    for (final r in rooms) {
      batch.insert(
        roomsTable,
        {
          'id': r.id,
          'title': r.title,
          'subtitle': r.subtitle,
          'avatar_url': r.avatarUrl,
          'type': r.type.value,
          'unread_count': r.unreadCount,
          'is_online': r.isOnline ? 1 : 0,
          'updated_at': r.updatedAt.toIso8601String(),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  /// Retrieves cached chat rooms.
  Future<List<ChatRoom>> getRooms() async {
    final rows = await _db.query(roomsTable, orderBy: 'updated_at DESC');
    return rows.map((r) {
      return ChatRoom(
        id: r['id'] as String,
        title: r['title'] as String,
        subtitle: r['subtitle'] as String?,
        avatarUrl: r['avatar_url'] as String?,
        type: ChatRoomType.fromString(r['type'] as String?),
        unreadCount: (r['unread_count'] as int?) ?? 0,
        isOnline: (r['is_online'] as int? ?? 0) == 1,
        updatedAt:
            DateTime.tryParse(r['updated_at'] as String) ?? DateTime.now(),
      );
    }).toList();
  }

  /// Inserts a message into local database.
  Future<void> saveMessage(ChatMessage msg) async {
    await _db.insert(
      messagesTable,
      {
        'id': msg.id,
        'room_id': msg.roomId,
        'sender_id': msg.senderId,
        'sender_name': msg.senderName,
        'sender_avatar': msg.senderAvatar,
        'is_from_me': msg.isFromMe ? 1 : 0,
        'type': msg.type.value,
        'content': msg.content,
        'media_url': msg.mediaUrl,
        'audio_duration_sec': msg.audioDurationSec,
        'waveform_samples': msg.waveformSamples != null
            ? jsonEncode(msg.waveformSamples)
            : null,
        'reply_to_id': msg.replyToMessageId,
        'reply_to_snippet': msg.replyToMessageSnippet,
        'status': msg.status.value,
        'created_at': msg.createdAt.toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Retrieves messages for a specific room.
  Future<List<ChatMessage>> getMessages(String roomId, {int limit = 50}) async {
    final rows = await _db.query(
      messagesTable,
      where: 'room_id = ?',
      whereArgs: [roomId],
      orderBy: 'created_at ASC',
      limit: limit,
    );
    return rows.map((r) {
      List<double>? waveforms;
      if (r['waveform_samples'] is String) {
        try {
          waveforms = (jsonDecode(r['waveform_samples'] as String) as List)
              .map((e) => (e as num).toDouble())
              .toList();
        } catch (_) {}
      }

      return ChatMessage(
        id: r['id'] as String,
        roomId: r['room_id'] as String,
        senderId: r['sender_id'] as String,
        senderName: r['sender_name'] as String,
        senderAvatar: r['sender_avatar'] as String?,
        isFromMe: (r['is_from_me'] as int? ?? 0) == 1,
        type: MessageType.fromString(r['type'] as String?),
        content: r['content'] as String,
        mediaUrl: r['media_url'] as String?,
        audioDurationSec: r['audio_duration_sec'] as int?,
        waveformSamples: waveforms,
        replyToMessageId: r['reply_to_id'] as String?,
        replyToMessageSnippet: r['reply_to_snippet'] as String?,
        status: MessageDeliveryStatus.fromString(r['status'] as String?),
        createdAt:
            DateTime.tryParse(r['created_at'] as String) ?? DateTime.now(),
      );
    }).toList();
  }

  /// Retrieves pending messages that need to be synchronized with the server.
  Future<List<ChatMessage>> getPendingMessages() async {
    final rows = await _db.query(
      messagesTable,
      where: 'status = ?',
      whereArgs: [MessageDeliveryStatus.pending.value],
    );
    return rows.map((r) {
      return ChatMessage(
        id: r['id'] as String,
        roomId: r['room_id'] as String,
        senderId: r['sender_id'] as String,
        senderName: r['sender_name'] as String,
        senderAvatar: r['sender_avatar'] as String?,
        isFromMe: true,
        type: MessageType.fromString(r['type'] as String?),
        content: r['content'] as String,
        mediaUrl: r['media_url'] as String?,
        audioDurationSec: r['audio_duration_sec'] as int?,
        status: MessageDeliveryStatus.pending,
        createdAt:
            DateTime.tryParse(r['created_at'] as String) ?? DateTime.now(),
      );
    }).toList();
  }
}
