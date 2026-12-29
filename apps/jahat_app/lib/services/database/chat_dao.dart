import 'dart:convert';

import 'package:jahat/models/chat/chat_contact_model.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:sqflite/sqflite.dart';

class ChatDao {
  final Database _db;

  ChatDao(this._db);

  static const String roomsTable = 'chat_rooms';
  static const String messagesTable = 'chat_messages';
  static const String deletedRoomsTable = 'deleted_chat_rooms';
  static const String archivedRoomsTable = 'archived_chat_rooms';
  static const String contactsTable = 'user_contacts';

  static Future<void> createTables(DatabaseExecutor db) async {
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
        file_name TEXT,
        file_size_bytes INTEGER,
        audio_duration_sec INTEGER,
        waveform_samples TEXT,
        reply_to_id TEXT,
        reply_to_snippet TEXT,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $deletedRoomsTable (
        id TEXT PRIMARY KEY,
        deleted_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $archivedRoomsTable (
        id TEXT PRIMARY KEY,
        archived_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS $contactsTable (
        mobile TEXT PRIMARY KEY,
        user_id TEXT,
        name TEXT NOT NULL,
        device_name TEXT,
        avatar_url TEXT,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE INDEX IF NOT EXISTS idx_chat_messages_room_created
      ON $messagesTable (room_id, created_at DESC)
    ''');

    // Migration compatibility for existing installs
    try {
      await db.execute('ALTER TABLE $messagesTable ADD COLUMN file_name TEXT');
    } catch (_) {}
    try {
      await db.execute(
        'ALTER TABLE $messagesTable ADD COLUMN file_size_bytes INTEGER',
      );
    } catch (_) {}
  }

  Future<void> _ensureContactsTable() async {
    try {
      await _db.execute('''
        CREATE TABLE IF NOT EXISTS $contactsTable (
          mobile TEXT PRIMARY KEY,
          user_id TEXT,
          name TEXT NOT NULL,
          device_name TEXT,
          avatar_url TEXT,
          updated_at TEXT NOT NULL
        )
      ''');
    } catch (_) {}
  }

  Future<void> _ensureDeletedRoomsTable() async {
    try {
      await _db.execute('''
        CREATE TABLE IF NOT EXISTS $deletedRoomsTable (
          id TEXT PRIMARY KEY,
          deleted_at TEXT NOT NULL
        )
      ''');
    } catch (_) {}
  }

  Future<void> _ensureArchivedRoomsTable() async {
    try {
      await _db.execute('''
        CREATE TABLE IF NOT EXISTS $archivedRoomsTable (
          id TEXT PRIMARY KEY,
          archived_at TEXT NOT NULL
        )
      ''');
    } catch (_) {}
  }

  /// Marks a room as archived locally.
  Future<void> archiveRoom(String roomId) async {
    await _ensureArchivedRoomsTable();
    try {
      await _db.insert(archivedRoomsTable, {
        'id': roomId,
        'archived_at': DateTime.now().toIso8601String(),
      }, conflictAlgorithm: ConflictAlgorithm.replace);
    } catch (_) {}
  }

  /// Removes a room from the local archive.
  Future<void> unarchiveRoom(String roomId) async {
    await _ensureArchivedRoomsTable();
    try {
      await _db.delete(
        archivedRoomsTable,
        where: 'id = ?',
        whereArgs: [roomId],
      );
    } catch (_) {}
  }

  /// Retrieves IDs of rooms archived locally by the user.
  Future<Set<String>> getArchivedRoomIds() async {
    await _ensureArchivedRoomsTable();
    try {
      final rows = await _db.query(archivedRoomsTable, columns: ['id']);
      return rows.map((r) => r['id'] as String).toSet();
    } catch (_) {
      return {};
    }
  }

  /// Clears tombstone for a room if it is created or active again.
  Future<void> unmarkRoomDeleted(String roomId) async {
    await _ensureDeletedRoomsTable();
    try {
      await _db.delete(deletedRoomsTable, where: 'id = ?', whereArgs: [roomId]);
    } catch (_) {}
  }

  /// Retrieves IDs of rooms deleted locally by the user.
  Future<Set<String>> getDeletedRoomIds() async {
    await _ensureDeletedRoomsTable();
    try {
      final rows = await _db.query(deletedRoomsTable, columns: ['id']);
      return rows.map((r) => r['id'] as String).toSet();
    } catch (_) {
      return {};
    }
  }

  /// Inserts or updates chat rooms.
  Future<void> saveRooms(List<ChatRoom> rooms) async {
    final deletedIds = await getDeletedRoomIds();
    final batch = _db.batch();
    for (final r in rooms) {
      if (deletedIds.contains(r.id)) continue;
      batch.insert(roomsTable, {
        'id': r.id,
        'title': r.title,
        'subtitle': r.subtitle,
        'avatar_url': r.avatarUrl,
        'type': r.type.value,
        'unread_count': r.unreadCount,
        'is_online': r.isOnline ? 1 : 0,
        'updated_at': r.updatedAt.toIso8601String(),
      }, conflictAlgorithm: ConflictAlgorithm.replace);
    }
    await batch.commit(noResult: true);
  }

  /// Inserts or updates a single room.
  Future<void> saveRoom(ChatRoom r) async {
    final deletedIds = await getDeletedRoomIds();
    if (deletedIds.contains(r.id)) return;
    await _db.insert(roomsTable, {
      'id': r.id,
      'title': r.title,
      'subtitle': r.subtitle,
      'avatar_url': r.avatarUrl,
      'type': r.type.value,
      'unread_count': r.unreadCount,
      'is_online': r.isOnline ? 1 : 0,
      'updated_at': r.updatedAt.toIso8601String(),
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  /// Retrieves cached chat rooms, filtered by not-deleted and sorted by latest message / update.
  Future<List<ChatRoom>> getRooms() async {
    final deletedIds = await getDeletedRoomIds();
    final rows = await _db.query(roomsTable, orderBy: 'updated_at DESC');
    final rooms = <ChatRoom>[];

    final latestMessagesByRoom = <String, ChatMessage>{};
    try {
      final latestRows = await _db.rawQuery('''
        SELECT m.* FROM $messagesTable m
        INNER JOIN (
          SELECT room_id, MAX(created_at) AS max_created_at
          FROM $messagesTable
          GROUP BY room_id
        ) latest ON m.room_id = latest.room_id AND m.created_at = latest.max_created_at
      ''');
      for (final row in latestRows) {
        final msg = _mapRowToMessage(row);
        latestMessagesByRoom[msg.roomId] = msg;
      }
    } catch (_) {}

    for (final r in rows) {
      final id = r['id'] as String;
      if (deletedIds.contains(id)) continue;

      final lastMsg = latestMessagesByRoom[id];
      final roomUpdatedAt =
          DateTime.tryParse(r['updated_at'] as String) ?? DateTime.now();
      final effectiveUpdatedAt =
          (lastMsg != null && lastMsg.createdAt.isAfter(roomUpdatedAt))
          ? lastMsg.createdAt
          : roomUpdatedAt;

      rooms.add(
        ChatRoom(
          id: id,
          title: r['title'] as String,
          subtitle: r['subtitle'] as String?,
          avatarUrl: r['avatar_url'] as String?,
          type: ChatRoomType.fromString(r['type'] as String?),
          unreadCount: (r['unread_count'] as int?) ?? 0,
          isOnline: (r['is_online'] as int? ?? 0) == 1,
          lastMessage: lastMsg,
          updatedAt: effectiveUpdatedAt,
        ),
      );
    }

    rooms.sort((a, b) {
      final aTime = a.lastMessage?.createdAt ?? a.updatedAt;
      final bTime = b.lastMessage?.createdAt ?? b.updatedAt;
      return bTime.compareTo(aTime);
    });

    return rooms;
  }

  /// Retrieves a specific room by its ID.
  Future<ChatRoom?> getRoom(String roomId) async {
    final rows = await _db.query(
      roomsTable,
      where: 'id = ?',
      whereArgs: [roomId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final r = rows.first;
    return ChatRoom(
      id: r['id'] as String,
      title: r['title'] as String,
      subtitle: r['subtitle'] as String?,
      avatarUrl: r['avatar_url'] as String?,
      type: ChatRoomType.fromString(r['type'] as String?),
      unreadCount: (r['unread_count'] as int?) ?? 0,
      isOnline: (r['is_online'] as int? ?? 0) == 1,
      updatedAt: DateTime.tryParse(r['updated_at'] as String) ?? DateTime.now(),
    );
  }

  /// Inserts a message into local database.
  Future<void> saveMessage(ChatMessage msg) async {
    await _db.insert(messagesTable, {
      'id': msg.id,
      'room_id': msg.roomId,
      'sender_id': msg.senderId,
      'sender_name': msg.senderName,
      'sender_avatar': msg.senderAvatar,
      'is_from_me': msg.isFromMe ? 1 : 0,
      'type': msg.type.value,
      'content': msg.content,
      'media_url': msg.mediaUrl,
      'file_name': msg.fileName,
      'file_size_bytes': msg.fileSizeBytes,
      'audio_duration_sec': msg.audioDurationSec,
      'waveform_samples': msg.waveformSamples != null
          ? jsonEncode(msg.waveformSamples)
          : null,
      'reply_to_id': msg.replyToMessageId,
      'reply_to_snippet': msg.replyToMessageSnippet,
      'status': msg.status.value,
      'created_at': msg.createdAt.toIso8601String(),
    }, conflictAlgorithm: ConflictAlgorithm.replace);

    try {
      await _db.update(
        roomsTable,
        {'updated_at': msg.createdAt.toIso8601String()},
        where: 'id = ?',
        whereArgs: [msg.roomId],
      );
    } catch (_) {}
  }

  /// Inserts multiple messages.
  Future<void> saveMessages(List<ChatMessage> messages) async {
    final batch = _db.batch();
    for (final msg in messages) {
      batch.insert(messagesTable, {
        'id': msg.id,
        'room_id': msg.roomId,
        'sender_id': msg.senderId,
        'sender_name': msg.senderName,
        'sender_avatar': msg.senderAvatar,
        'is_from_me': msg.isFromMe ? 1 : 0,
        'type': msg.type.value,
        'content': msg.content,
        'media_url': msg.mediaUrl,
        'file_name': msg.fileName,
        'file_size_bytes': msg.fileSizeBytes,
        'audio_duration_sec': msg.audioDurationSec,
        'waveform_samples': msg.waveformSamples != null
            ? jsonEncode(msg.waveformSamples)
            : null,
        'reply_to_id': msg.replyToMessageId,
        'reply_to_snippet': msg.replyToMessageSnippet,
        'status': msg.status.value,
        'created_at': msg.createdAt.toIso8601String(),
      }, conflictAlgorithm: ConflictAlgorithm.replace);
    }
    await batch.commit(noResult: true);
  }

  /// Retrieves messages for a specific room with optional cursor pagination.
  Future<List<ChatMessage>> getMessages(
    String roomId, {
    int limit = 50,
    int offset = 0,
    String? before,
  }) async {
    if (before != null && before.isNotEmpty) {
      final rows = await _db.query(
        messagesTable,
        where: 'room_id = ? AND created_at < ?',
        whereArgs: [roomId, before],
        orderBy: 'created_at DESC',
        limit: limit,
      );
      final list = rows.map((r) => _mapRowToMessage(r)).toList();
      return list.reversed.toList();
    }

    final rows = await _db.query(
      messagesTable,
      where: 'room_id = ?',
      whereArgs: [roomId],
      orderBy: 'created_at ASC',
      limit: limit,
      offset: offset,
    );
    return rows.map((r) => _mapRowToMessage(r)).toList();
  }

  /// Deletes a specific message by its ID.
  Future<void> deleteMessage(String messageId) async {
    await _db.delete(messagesTable, where: 'id = ?', whereArgs: [messageId]);
  }

  /// Clears all messages inside a room.
  Future<void> clearRoomMessages(String roomId) async {
    await _db.delete(messagesTable, where: 'room_id = ?', whereArgs: [roomId]);
    await _db.update(
      roomsTable,
      {'unread_count': 0},
      where: 'id = ?',
      whereArgs: [roomId],
    );
  }

  /// Deletes an entire room and its associated messages, persisting deletion record.
  Future<void> deleteRoom(String roomId) async {
    await _ensureDeletedRoomsTable();
    try {
      await _db.insert(deletedRoomsTable, {
        'id': roomId,
        'deleted_at': DateTime.now().toIso8601String(),
      }, conflictAlgorithm: ConflictAlgorithm.replace);
    } catch (_) {}

    await _db.delete(messagesTable, where: 'room_id = ?', whereArgs: [roomId]);
    await _db.delete(roomsTable, where: 'id = ?', whereArgs: [roomId]);
  }

  /// Finds the oldest cached message in a room.
  Future<ChatMessage?> getOldestMessage(String roomId) async {
    final rows = await _db.query(
      messagesTable,
      where: 'room_id = ?',
      whereArgs: [roomId],
      orderBy: 'created_at ASC',
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return _mapRowToMessage(rows.first);
  }

  /// Retrieves a single message by ID.
  Future<ChatMessage?> getMessage(String messageId) async {
    final rows = await _db.query(
      messagesTable,
      where: 'id = ?',
      whereArgs: [messageId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return _mapRowToMessage(rows.first);
  }

  /// Marks a specific message as delivered.
  Future<void> markAsDelivered(String messageId) async {
    await _db.update(
      messagesTable,
      {'status': MessageDeliveryStatus.delivered.value},
      where: 'id = ?',
      whereArgs: [messageId],
    );
  }

  /// Marks a specific message or entire room as read.
  Future<void> markAsRead(String messageId) async {
    await _db.update(
      messagesTable,
      {'status': MessageDeliveryStatus.read.value},
      where: 'id = ?',
      whereArgs: [messageId],
    );
  }

  /// Marks all incoming messages in a room as read and resets unread count.
  Future<void> markRoomMessagesAsRead(String roomId) async {
    await _db.update(
      messagesTable,
      {'status': MessageDeliveryStatus.read.value},
      where: 'room_id = ? AND is_from_me = 0',
      whereArgs: [roomId],
    );
    await _db.update(
      roomsTable,
      {'unread_count': 0},
      where: 'id = ?',
      whereArgs: [roomId],
    );
  }

  /// Updates status for a specific message.
  Future<void> updateMessageStatus(
    String messageId,
    MessageDeliveryStatus status,
  ) async {
    await _db.update(
      messagesTable,
      {'status': status.value},
      where: 'id = ?',
      whereArgs: [messageId],
    );
  }

  /// Retrieves pending messages that need to be synchronized with the server.
  Future<List<ChatMessage>> getPendingMessages() async {
    final rows = await _db.query(
      messagesTable,
      where: 'status = ?',
      whereArgs: [MessageDeliveryStatus.pending.value],
      orderBy: 'created_at ASC',
    );
    return rows.map((r) => _mapRowToMessage(r)).toList();
  }

  /// Synchronizes pending messages with server using caller-provided sender callback.
  Future<int> syncPendingMessages([
    Future<bool> Function(ChatMessage msg)? sendFunction,
  ]) async {
    final pending = await getPendingMessages();
    int syncedCount = 0;
    for (final msg in pending) {
      try {
        final success = sendFunction != null ? await sendFunction(msg) : true;
        if (success) {
          await updateMessageStatus(msg.id, MessageDeliveryStatus.sent);
          syncedCount++;
        }
      } catch (_) {}
    }
    return syncedCount;
  }

  /// Saves registered contacts for the user using mobile number as primary key.
  Future<void> saveContacts(List<ChatContact> contacts) async {
    await _ensureContactsTable();
    final batch = _db.batch();
    for (final c in contacts) {
      if (!c.isRegistered) continue;
      final normalized =
          ChatContact.normalizeMobile(c.mobile) ?? c.mobile.trim();
      if (normalized.isEmpty) continue;
      batch.insert(
        contactsTable,
        c.copyWith(mobile: normalized).toDbMap(),
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  /// Saves a single registered contact using mobile number as primary key.
  Future<void> saveContact(ChatContact contact) async {
    if (!contact.isRegistered) return;
    await _ensureContactsTable();
    final normalized =
        ChatContact.normalizeMobile(contact.mobile) ?? contact.mobile.trim();
    if (normalized.isEmpty) return;
    await _db.insert(
      contactsTable,
      contact.copyWith(mobile: normalized).toDbMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  /// Retrieves all saved registered contacts of the user ordered by name.
  Future<List<ChatContact>> getContacts() async {
    await _ensureContactsTable();
    try {
      final rows = await _db.query(contactsTable, orderBy: 'name ASC');
      return rows.map((r) => ChatContact.fromDbMap(r)).toList();
    } catch (_) {
      return [];
    }
  }

  /// Retrieves a saved contact by mobile number (main identifier).
  Future<ChatContact?> getContactByMobile(String mobile) async {
    await _ensureContactsTable();
    final normalized = ChatContact.normalizeMobile(mobile) ?? mobile.trim();
    if (normalized.isEmpty) return null;
    try {
      final rows = await _db.query(
        contactsTable,
        where: 'mobile = ?',
        whereArgs: [normalized],
        limit: 1,
      );
      if (rows.isEmpty) return null;
      return ChatContact.fromDbMap(rows.first);
    } catch (_) {
      return null;
    }
  }

  /// Deletes a saved contact by mobile number.
  Future<void> deleteContact(String mobile) async {
    await _ensureContactsTable();
    final normalized = ChatContact.normalizeMobile(mobile) ?? mobile.trim();
    try {
      await _db.delete(
        contactsTable,
        where: 'mobile = ?',
        whereArgs: [normalized],
      );
    } catch (_) {}
  }

  /// Clears all saved contacts of the user.
  Future<void> clearContacts() async {
    await _ensureContactsTable();
    try {
      await _db.delete(contactsTable);
    } catch (_) {}
  }

  ChatMessage _mapRowToMessage(Map<String, dynamic> r) {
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
      fileName: r['file_name'] as String?,
      fileSizeBytes: r['file_size_bytes'] as int?,
      audioDurationSec: r['audio_duration_sec'] as int?,
      waveformSamples: waveforms,
      replyToMessageId: r['reply_to_id'] as String?,
      replyToMessageSnippet: r['reply_to_snippet'] as String?,
      status: MessageDeliveryStatus.fromString(r['status'] as String?),
      createdAt: DateTime.tryParse(r['created_at'] as String) ?? DateTime.now(),
    );
  }
}
