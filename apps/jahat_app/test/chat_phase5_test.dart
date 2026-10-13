import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/models/user.dart';
import 'package:jahat/pages/chat/chat_list_page.dart';
import 'package:jahat/pages/chat/chat_room_page.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/api/chat_api.dart';
import 'package:jahat/services/api/core_api_client.dart';
import 'package:jahat/services/audio/chat_media_uploader.dart';
import 'package:jahat/services/chat_realtime_service.dart';
import 'package:jahat/services/database/chat_dao.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/chat/chat_markdown_body.dart';
import 'package:jahat/widgets/chat/chat_room_info_sheet.dart';
import 'package:jahat/widgets/chat/telegram_waveform_widget.dart';
// ignore: depend_on_referenced_packages
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  sqfliteFfiInit();

  group('Phase 5 - Telegram-Style Chat Models & Serialization', () {
    test('ChatMessage voice message creation with duration and waveforms', () {
      final samples = [0.2, 0.5, 0.8, 0.9, 0.4, 0.1, 0.7];
      final voiceMsg = ChatMessage(
        id: 'msg_v1',
        roomId: 'room_1',
        senderId: 'user_a',
        senderName: 'علی رضایی',
        type: MessageType.voice,
        content: 'پیام صوتی',
        audioDurationSec: 75,
        waveformSamples: samples,
        status: MessageDeliveryStatus.sent,
        createdAt: DateTime(2025, 3, 1, 12, 0),
      );

      expect(voiceMsg.isMedia, isTrue);
      expect(voiceMsg.type, equals(MessageType.voice));
      expect(voiceMsg.formattedDuration, equals('01:15'));
      expect(voiceMsg.waveformSamples, equals(samples));

      final json = voiceMsg.toJson();
      expect(json['id'], equals('msg_v1'));
      expect(json['type'], equals('VOICE'));
      expect(json['audioDurationSec'], equals(75));
      expect(json['waveformSamples'], equals(samples));
      expect(json['status'], equals('SENT'));

      final restored = ChatMessage.fromJson(json);
      expect(restored.id, equals('msg_v1'));
      expect(restored.type, equals(MessageType.voice));
      expect(restored.audioDurationSec, equals(75));
      expect(restored.waveformSamples, equals(samples));
      expect(restored.formattedDuration, equals('01:15'));
    });

    test('ChatMessage document and image media formatting helpers', () {
      final docMsg = ChatMessage(
        id: 'msg_d1',
        roomId: 'room_1',
        senderId: 'user_b',
        senderName: 'مدرس فیزیک',
        type: MessageType.document,
        content: 'جزوه فصل دوم.pdf',
        fileName: 'جزوه فصل دوم.pdf',
        mediaUrl: 'https://jahat.ir/files/ch2.pdf',
        fileSizeBytes: 2048 * 1024, // 2 MB
        createdAt: DateTime.now(),
      );

      expect(docMsg.isMedia, isTrue);
      expect(docMsg.fileName, equals('جزوه فصل دوم.pdf'));
      expect(docMsg.fileExtension, equals('pdf'));
      expect(docMsg.formattedFileSize, equals('2.0 MB'));

      final smallDoc = docMsg.copyWith(fileSizeBytes: 512 * 1024);
      expect(smallDoc.formattedFileSize, equals('512.0 KB'));

      final tinyDoc = docMsg.copyWith(fileSizeBytes: 300);
      expect(tinyDoc.formattedFileSize, equals('300 B'));
    });

    test('ChatMessage reply-to metadata and JSON roundtrip', () {
      final parentMsg = ChatMessage(
        id: 'parent_msg_10',
        roomId: 'room_1',
        senderId: 'user_c',
        senderName: 'سارا',
        content: 'آیا سوال ۳ آزمون نهایی حذفی دارد؟',
        createdAt: DateTime.now(),
      );

      final replyMsg = ChatMessage(
        id: 'reply_msg_11',
        roomId: 'room_1',
        senderId: 'me',
        senderName: 'من',
        isFromMe: true,
        content: 'خیر، سوال ۳ جزو بودجه‌بندی است.',
        replyToMessageId: parentMsg.id,
        replyToMessageSnippet: parentMsg.content,
        createdAt: DateTime.now(),
      );

      expect(replyMsg.replyToMessageId, equals('parent_msg_10'));
      expect(replyMsg.replyToMessageSnippet, contains('آیا سوال ۳ آزمون'));

      final json = replyMsg.toJson();
      final restored = ChatMessage.fromJson(json);

      expect(restored.replyToMessageId, equals('parent_msg_10'));
      expect(
        restored.replyToMessageSnippet,
        equals(replyMsg.replyToMessageSnippet),
      );
      expect(restored.isFromMe, isTrue);
    });

    test('ChatRoom model creation, type parsing, and copyWith', () {
      final room = ChatRoom(
        id: 'r_group_math',
        title: 'کلاس هندسه ۱',
        subtitle: 'تکلیف هفتگی درج شد',
        type: ChatRoomType.group,
        unreadCount: 4,
        isOnline: true,
        updatedAt: DateTime(2025, 3, 1, 14, 0),
      );

      expect(room.type, equals(ChatRoomType.group));
      expect(room.unreadCount, equals(4));

      final updated = room.copyWith(
        unreadCount: 0,
        isOnline: false,
        title: 'کلاس هندسه پیشرفته',
      );

      expect(updated.unreadCount, equals(0));
      expect(updated.isOnline, isFalse);
      expect(updated.title, equals('کلاس هندسه پیشرفته'));
      expect(updated.id, equals('r_group_math'));

      expect(ChatRoomType.fromString('GROUP'), equals(ChatRoomType.group));
      expect(ChatRoomType.fromString('direct'), equals(ChatRoomType.direct));
      expect(ChatRoomType.fromString('CHANNEL'), equals(ChatRoomType.channel));
      expect(ChatRoomType.fromString('support'), equals(ChatRoomType.support));
      expect(ChatRoomType.fromString('invalid'), equals(ChatRoomType.direct));
    });
  });

  group('Phase 5 - ChatDao SQLite Storage & Retrieval', () {
    late Database db;
    late ChatDao chatDao;

    setUp(() async {
      db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await ChatDao.createTables(db);
      chatDao = ChatDao(db);
    });

    tearDown(() async {
      await db.close();
    });

    test(
      'saveRooms and getRooms retrieves cached rooms ordered by update time',
      () async {
        final rooms = [
          ChatRoom(
            id: 'room_older',
            title: 'اتاق قدیمی',
            type: ChatRoomType.direct,
            updatedAt: DateTime.now().subtract(const Duration(hours: 2)),
          ),
          ChatRoom(
            id: 'room_newer',
            title: 'اتاق جدید',
            type: ChatRoomType.group,
            unreadCount: 2,
            isOnline: true,
            updatedAt: DateTime.now(),
          ),
        ];

        await chatDao.saveRooms(rooms);

        final retrieved = await chatDao.getRooms();
        expect(retrieved.length, equals(2));
        expect(retrieved.first.id, equals('room_newer'));
        expect(retrieved.first.isOnline, isTrue);
        expect(retrieved.first.unreadCount, equals(2));

        final singleRoom = await chatDao.getRoom('room_older');
        expect(singleRoom, isNotNull);
        expect(singleRoom!.title, equals('اتاق قدیمی'));
        expect(singleRoom.type, equals(ChatRoomType.direct));
      },
    );

    test('saveMessage and getMessages persists full media attributes and waveforms', () async {
      final samples = [0.1, 0.4, 0.8, 0.3];
      final voiceMsg = ChatMessage(
        id: 'm_voice_100',
        roomId: 'room_test',
        senderId: 'u_1',
        senderName: 'محمد',
        type: MessageType.voice,
        content: 'ویس ضبط شده',
        audioDurationSec: 45,
        waveformSamples: samples,
        status: MessageDeliveryStatus.delivered,
        createdAt: DateTime.now().subtract(const Duration(minutes: 5)),
      );

      final docMsg = ChatMessage(
        id: 'm_doc_101',
        roomId: 'room_test',
        senderId: 'u_2',
        senderName: 'استاد',
        type: MessageType.document,
        content: 'جزوه ریاضی',
        mediaUrl: 'https://test.com/math.pdf',
        fileSizeBytes: 1048576,
        status: MessageDeliveryStatus.delivered,
        createdAt: DateTime.now(),
      );

      await chatDao.saveMessages([voiceMsg, docMsg]);

      final messages = await chatDao.getMessages('room_test');
      expect(messages.length, equals(2));

      final retrievedVoice = messages.firstWhere((m) => m.id == 'm_voice_100');
      expect(retrievedVoice.type, equals(MessageType.voice));
      expect(retrievedVoice.audioDurationSec, equals(45));
      expect(retrievedVoice.waveformSamples, equals(samples));

      final retrievedDoc = messages.firstWhere((m) => m.id == 'm_doc_101');
      expect(retrievedDoc.type, equals(MessageType.document));
      expect(retrievedDoc.mediaUrl, equals('https://test.com/math.pdf'));
      expect(retrievedDoc.fileSizeBytes, equals(1048576));
    });

    test('markAsDelivered and markAsRead updates message status', () async {
      final msg = ChatMessage(
        id: 'm_status_1',
        roomId: 'room_status',
        senderId: 'me',
        senderName: 'من',
        isFromMe: true,
        content: 'سلام استاد',
        status: MessageDeliveryStatus.sent,
        createdAt: DateTime.now(),
      );

      await chatDao.saveMessage(msg);

      await chatDao.markAsDelivered('m_status_1');
      var updated = await chatDao.getMessage('m_status_1');
      expect(updated!.status, equals(MessageDeliveryStatus.delivered));

      await chatDao.markAsRead('m_status_1');
      updated = await chatDao.getMessage('m_status_1');
      expect(updated!.status, equals(MessageDeliveryStatus.read));
    });

    test('markRoomMessagesAsRead clears unread count and marks incoming messages read', () async {
      final room = ChatRoom(
        id: 'room_unread_test',
        title: 'گروه تست',
        type: ChatRoomType.group,
        unreadCount: 5,
        updatedAt: DateTime.now(),
      );
      await chatDao.saveRoom(room);

      final msg1 = ChatMessage(
        id: 'in_1',
        roomId: 'room_unread_test',
        senderId: 'other',
        senderName: 'کاربر ۲',
        isFromMe: false,
        content: 'پیام دریافت شده ۱',
        status: MessageDeliveryStatus.delivered,
        createdAt: DateTime.now().subtract(const Duration(minutes: 2)),
      );
      final msg2 = ChatMessage(
        id: 'out_2',
        roomId: 'room_unread_test',
        senderId: 'me',
        senderName: 'من',
        isFromMe: true,
        content: 'پاسخ من',
        status: MessageDeliveryStatus.sent,
        createdAt: DateTime.now(),
      );

      await chatDao.saveMessages([msg1, msg2]);

      await chatDao.markRoomMessagesAsRead('room_unread_test');

      final updatedRoom = await chatDao.getRoom('room_unread_test');
      expect(updatedRoom!.unreadCount, equals(0));

      final updatedInMsg = await chatDao.getMessage('in_1');
      expect(updatedInMsg!.status, equals(MessageDeliveryStatus.read));

      final updatedOutMsg = await chatDao.getMessage('out_2');
      expect(updatedOutMsg!.status, equals(MessageDeliveryStatus.sent));
    });

    test(
      'syncPendingMessages flushes offline pending messages to sent',
      () async {
        final p1 = ChatMessage(
          id: 'p_1',
          roomId: 'room_pending',
          senderId: 'me',
          senderName: 'من',
          isFromMe: true,
          content: 'پیام آفلاین ۱',
          status: MessageDeliveryStatus.pending,
          createdAt: DateTime.now().subtract(const Duration(minutes: 10)),
        );
        final p2 = ChatMessage(
          id: 'p_2',
          roomId: 'room_pending',
          senderId: 'me',
          senderName: 'من',
          isFromMe: true,
          content: 'پیام آفلاین ۲',
          status: MessageDeliveryStatus.pending,
          createdAt: DateTime.now().subtract(const Duration(minutes: 5)),
        );

        await chatDao.saveMessages([p1, p2]);

        final pendingsBefore = await chatDao.getPendingMessages();
        expect(pendingsBefore.length, equals(2));

        await chatDao.syncPendingMessages();

        final pendingsAfter = await chatDao.getPendingMessages();
        expect(pendingsAfter.isEmpty, isTrue);

        final syncdP1 = await chatDao.getMessage('p_1');
        expect(syncdP1!.status, equals(MessageDeliveryStatus.sent));
      },
    );
  });

  group('Phase 5 - Chat Provider Category Filtering & State', () {
    test('ChatCategory string parsing and Persian labels', () {
      expect(ChatCategory.fromString('GROUP'), equals(ChatCategory.group));
      expect(ChatCategory.fromString('direct'), equals(ChatCategory.direct));
      expect(ChatCategory.fromString('SUPPORT'), equals(ChatCategory.support));
      expect(ChatCategory.fromString('channel'), equals(ChatCategory.channel));
      expect(ChatCategory.fromString('AI'), equals(ChatCategory.ai));
      expect(ChatCategory.fromString('all'), equals(ChatCategory.all));

      expect(ChatCategory.group.labelFa, equals('گروه کلاسی'));
      expect(ChatCategory.direct.labelFa, equals('چت استاد'));
      expect(ChatCategory.support.labelFa, equals('پشتیبانی'));
      expect(ChatCategory.ai.labelFa, equals('دستیار AI'));
    });

    test('ChatState.filteredRooms accurately filters by category tabs', () {
      final rooms = [
        ChatRoom(
          id: 'r_group',
          title: 'گروه ریاضی',
          type: ChatRoomType.group,
          updatedAt: DateTime.now(),
        ),
        ChatRoom(
          id: 'r_tutor',
          title: 'استاد فیزیک',
          type: ChatRoomType.direct,
          updatedAt: DateTime.now(),
        ),
        ChatRoom(
          id: 'r_channel',
          title: 'کانال آزمون',
          type: ChatRoomType.channel,
          updatedAt: DateTime.now(),
        ),
        ChatRoom(
          id: 'r_support',
          title: 'پشتیبانی فنی',
          type: ChatRoomType.support,
          updatedAt: DateTime.now(),
        ),
        ChatRoom(
          id: 'room_ai_assistant',
          title: 'جهت‌یار هوش مصنوعی AI',
          type: ChatRoomType.direct,
          updatedAt: DateTime.now(),
        ),
      ];

      final stateAll = ChatState(
        rooms: rooms,
        selectedCategory: ChatCategory.all,
      );
      expect(stateAll.filteredRooms.length, equals(5));

      final stateGroup = ChatState(
        rooms: rooms,
        selectedCategory: ChatCategory.group,
      );
      expect(stateGroup.filteredRooms.length, equals(1));
      expect(stateGroup.filteredRooms.first.id, equals('r_group'));

      final stateDirect = ChatState(
        rooms: rooms,
        selectedCategory: ChatCategory.direct,
      );
      expect(stateDirect.filteredRooms.length, equals(1));
      expect(stateDirect.filteredRooms.first.id, equals('r_tutor'));

      final stateChannel = ChatState(
        rooms: rooms,
        selectedCategory: ChatCategory.channel,
      );
      expect(stateChannel.filteredRooms.length, equals(1));
      expect(stateChannel.filteredRooms.first.id, equals('r_channel'));

      final stateSupport = ChatState(
        rooms: rooms,
        selectedCategory: ChatCategory.support,
      );
      expect(stateSupport.filteredRooms.length, equals(1));
      expect(stateSupport.filteredRooms.first.id, equals('r_support'));

      final stateAi = ChatState(
        rooms: rooms,
        selectedCategory: ChatCategory.ai,
      );
      expect(stateAi.filteredRooms.length, equals(1));
      expect(stateAi.filteredRooms.first.id, equals('room_ai_assistant'));
    });

    test('ChatAttachment models and size formatting', () {
      const attach = ChatAttachment(
        path: '/storage/voice_rec.m4a',
        name: 'voice_rec.m4a',
        type: MessageType.voice,
        sizeBytes: 153600, // 150 KB
        durationSec: 18,
      );

      expect(attach.filePath, equals('/storage/voice_rec.m4a'));
      expect(attach.fileName, equals('voice_rec.m4a'));
      expect(attach.durationSec, equals(18));
      expect(attach.formattedSize, equals('150.0 KB'));
    });
  });

  group('Phase 5 - ChatRealtimeService & Real-Time Ingestion', () {
    late ChatRealtimeService realtimeService;

    setUp(() {
      realtimeService = ChatRealtimeService();
      realtimeService.connect(userId: 'test_user_me');
    });

    tearDown(() {
      realtimeService.dispose();
    });

    test('Incoming message stream emits parsed ChatMessage event', () async {
      final completer = Completer<ChatMessage>();
      final sub = realtimeService.onMessageReceived.listen((msg) {
        if (!completer.isCompleted) completer.complete(msg);
      });

      realtimeService.simulateIncomingMessage(
        roomId: 'room_rt_1',
        senderId: 'user_x',
        senderName: 'رضا',
        content: 'سلام، فایل صوتی رو دریافت کردید؟',
        type: MessageType.voice,
        audioDurationSec: 22,
        waveformSamples: [0.3, 0.6, 0.9, 0.4],
      );

      final msg = await completer.future.timeout(const Duration(seconds: 10));
      expect(msg.roomId, equals('room_rt_1'));
      expect(msg.senderName, equals('رضا'));
      expect(msg.type, equals(MessageType.voice));
      expect(msg.audioDurationSec, equals(22));
      expect(msg.waveformSamples, isNotEmpty);

      await sub.cancel();
    });

    test('Incoming typing event emits typing state for room', () async {
      final completer = Completer<ChatTypingEvent>();
      final sub = realtimeService.onTypingChanged.listen((event) {
        if (!completer.isCompleted) completer.complete(event);
      });

      realtimeService.simulateTyping(
        roomId: 'room_rt_2',
        userId: 'user_y',
        userName: 'مریم',
        isTyping: true,
      );

      final event = await completer.future.timeout(const Duration(seconds: 10));
      expect(event.roomId, equals('room_rt_2'));
      expect(event.userId, equals('user_y'));
      expect(event.userName, equals('مریم'));
      expect(event.isTyping, isTrue);

      await sub.cancel();
    });

    test('Incoming delivery receipt emits receipt event', () async {
      final completer = Completer<ChatDeliveryReceipt>();
      final sub = realtimeService.onReceiptReceived.listen((receipt) {
        if (!completer.isCompleted) completer.complete(receipt);
      });

      realtimeService.simulateDeliveryReceipt(
        messageId: 'msg_receipt_99',
        roomId: 'room_rt_3',
        status: MessageDeliveryStatus.read,
      );

      final receipt = await completer.future.timeout(
        const Duration(seconds: 10),
      );
      expect(receipt.messageId, equals('msg_receipt_99'));
      expect(receipt.roomId, equals('room_rt_3'));
      expect(receipt.status, equals(MessageDeliveryStatus.read));

      await sub.cancel();
    });

    test('handleIncomingEvent correctly parses SSE JSON payloads', () async {
      final completer = Completer<ChatMessage>();
      final sub = realtimeService.onMessageReceived.listen((msg) {
        if (!completer.isCompleted) completer.complete(msg);
      });

      realtimeService.handleIncomingEvent({
        'type': 'chat.message',
        'data': {
          'id': 'json_msg_1',
          'roomId': 'room_json',
          'senderId': 'sender_1',
          'senderName': 'مدیر سامانه',
          'content': 'لینک کلاس آنلاین قرار گرفت',
          'type': 'TEXT',
          'status': 'SENT',
          'createdAt': DateTime.now().toIso8601String(),
        },
      });

      final msg = await completer.future.timeout(const Duration(seconds: 10));
      expect(msg.id, equals('json_msg_1'));
      expect(msg.content, equals('لینک کلاس آنلاین قرار گرفت'));
      expect(msg.senderName, equals('مدیر سامانه'));

      await sub.cancel();
    });
  });

  group('Phase 5 - TelegramWaveformWidget & Voice Player', () {
    testWidgets(
      'TelegramWaveformWidget renders play button, duration and waveform',
      (tester) async {
        double lastSeek = 0.0;
        bool playToggled = false;

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Center(
                child: SizedBox(
                  width: 280,
                  child: TelegramWaveformWidget(
                    samples: const [0.2, 0.4, 0.8, 1.0, 0.6, 0.3, 0.5],
                    duration: '00:42',
                    progress: 0.35,
                    isPlaying: false,
                    isFromMe: true,
                    onPlayPause: () {
                      playToggled = true;
                    },
                    onSeek: (val) {
                      lastSeek = val;
                    },
                  ),
                ),
              ),
            ),
          ),
        );

        expect(find.byType(TelegramWaveformWidget), findsOneWidget);
        expect(find.text('00:42'), findsOneWidget);
        expect(find.byIcon(Icons.play_arrow_rounded), findsOneWidget);

        await tester.tap(find.byIcon(Icons.play_arrow_rounded));
        await tester.pump();
        expect(playToggled, isTrue);

        // Tap waveform area to seek
        await tester.tap(find.byType(CustomPaint).first);
        await tester.pump();
        expect(lastSeek, isNotNull);
      },
    );
  });

  group('Phase 5 - Chat Notifier API Integration Without Mock Fallback', () {
    late Dio testDio;

    setUp(() {
      testDio = Dio(BaseOptions(baseUrl: 'http://localhost:3001'));
    });

    test('loadRooms fetches from ChatApi and does not inject fake mock rooms when empty', () async {
      testDio.httpClientAdapter = _CustomMockAdapter(
        onFetch: (options) {
          return '{"rooms": []}';
        },
      );

      final client = CoreApiClient(customCoreDio: testDio);
      final chatApi = ChatApi(client);
      final notifier = ChatNotifier(null, null, null, chatApi);

      await notifier.loadRooms();
      expect(notifier.state.rooms, isEmpty);
      expect(notifier.state.isLoading, isFalse);
    });

    test('loadRooms populates actual rooms from ChatApi', () async {
      testDio.httpClientAdapter = _CustomMockAdapter(
        onFetch: (options) {
          return '{"rooms": [{"id": "room_real_1", "title": "گفتگوی واقعی", "type": "DIRECT", "unreadCount": 0, "isOnline": true, "updatedAt": "2026-04-01T12:00:00.000Z"}]}';
        },
      );

      final client = CoreApiClient(customCoreDio: testDio);
      final chatApi = ChatApi(client);
      final notifier = ChatNotifier(null, null, null, chatApi);

      await notifier.loadRooms();
      expect(notifier.state.rooms.length, equals(1));
      expect(notifier.state.rooms.first.id, equals('room_real_1'));
      expect(notifier.state.rooms.first.title, equals('گفتگوی واقعی'));
    });

    test('loadMessages fetches from ChatApi and returns empty when room has no messages', () async {
      testDio.httpClientAdapter = _CustomMockAdapter(
        onFetch: (options) {
          return '{"messages": []}';
        },
      );

      final client = CoreApiClient(customCoreDio: testDio);
      final chatApi = ChatApi(client);
      final notifier = ChatNotifier(null, null, null, chatApi);

      await notifier.loadMessages('room_real_1');
      expect(notifier.state.activeRoomMessages, isEmpty);
      expect(notifier.state.isLoading, isFalse);
    });

    test('createRoom sends POST to API and adds to state', () async {
      testDio.httpClientAdapter = _CustomMockAdapter(
        onFetch: (options) {
          return '{"room": {"id": "room_created_1", "title": "کلاس جدید", "type": "GROUP", "unreadCount": 0, "isOnline": true, "updatedAt": "2026-04-01T12:00:00.000Z"}}';
        },
      );

      final client = CoreApiClient(customCoreDio: testDio);
      final chatApi = ChatApi(client);
      final notifier = ChatNotifier(null, null, null, chatApi);

      final created = await notifier.createRoom(
        title: 'کلاس جدید',
        type: 'GROUP',
      );
      expect(created, isNotNull);
      expect(created!.id, equals('room_created_1'));
      expect(notifier.state.rooms.length, equals(1));
      expect(notifier.state.rooms.first.title, equals('کلاس جدید'));
    });
  });

  group('Chat Room Access Control - Admin vs Regular User', () {
    test('User.isAdmin checks role correctly', () {
      final adminUser = User(
        id: '1',
        name: 'مدیر',
        role: 'admin',
        mobile: '09120000000',
        password: '',
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
      );
      final studentUser = User(
        id: '2',
        name: 'دانش‌آموز',
        role: 'student',
        mobile: '09121111111',
        password: '',
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
      );
      expect(adminUser.isAdmin, isTrue);
      expect(studentUser.isAdmin, isFalse);
    });

    test('UserState.isAdmin correctly reflects user role', () {
      const adminState = UserState(userRole: 'ADMIN');
      const studentState = UserState(userRole: 'USER');
      const emptyState = UserState();

      expect(adminState.isAdmin, isTrue);
      expect(studentState.isAdmin, isFalse);
      expect(emptyState.isAdmin, isFalse);
    });

    test(
      'Regular user cannot create group or channel in chat notifier container',
      () async {
        final container = ProviderContainer(
          overrides: [
            userProviderNotifier.overrideWith(() => _MockRegularUserProvider()),
          ],
        );

        final notifier = container.read(chatProvider.notifier);
        final groupRoom = await notifier.createRoom(
          title: 'گروه ممنوع',
          type: 'GROUP',
        );
        final channelRoom = await notifier.createRoom(
          title: 'کانال ممنوع',
          type: 'CHANNEL',
        );

        expect(groupRoom, isNull);
        expect(channelRoom, isNull);
        expect(notifier.state.error, contains('مدیر'));
      },
    );

    test('Admin user can create group and channel in chat notifier container', () async {
      final dio = Dio();
      dio.httpClientAdapter = _CustomMockAdapter(
        onFetch: (options) {
          return '{"room": {"id": "room_admin_grp", "title": "گروه مجاز", "type": "GROUP", "unreadCount": 0, "isOnline": true, "updatedAt": "2026-04-01T12:00:00.000Z"}}';
        },
      );

      final client = CoreApiClient(customCoreDio: dio);
      final chatApi = ChatApi(client);

      final container = ProviderContainer(
        overrides: [
          userProviderNotifier.overrideWith(() => _MockAdminUserProvider()),
          chatProvider.overrideWith(
            () => ChatNotifier(null, null, null, chatApi),
          ),
        ],
      );

      final notifier = container.read(chatProvider.notifier);
      final groupRoom = await notifier.createRoom(
        title: 'گروه مجاز',
        type: 'GROUP',
      );

      expect(groupRoom, isNotNull);
      expect(groupRoom!.id, equals('room_admin_grp'));
      expect(groupRoom.type, equals(ChatRoomType.group));
    });

    test('Regular user can create direct private chat in chat notifier container', () async {
      final dio = Dio();
      dio.httpClientAdapter = _CustomMockAdapter(
        onFetch: (options) {
          return '{"room": {"id": "room_direct_ok", "title": "چت خصوصی", "type": "DIRECT", "unreadCount": 0, "isOnline": true, "updatedAt": "2026-04-01T12:00:00.000Z"}}';
        },
      );

      final client = CoreApiClient(customCoreDio: dio);
      final chatApi = ChatApi(client);

      final container = ProviderContainer(
        overrides: [
          userProviderNotifier.overrideWith(() => _MockRegularUserProvider()),
          chatProvider.overrideWith(
            () => ChatNotifier(null, null, null, chatApi),
          ),
        ],
      );

      final notifier = container.read(chatProvider.notifier);
      final directRoom = await notifier.createRoom(
        title: 'چت خصوصی',
        type: 'DIRECT',
      );

      expect(directRoom, isNotNull);
      expect(directRoom!.id, equals('room_direct_ok'));
      expect(directRoom.type, equals(ChatRoomType.direct));
    });
  });

  group('Production Chat - ChatMediaUploader MIME Resolution', () {
    test('resolves proper MIME types for images, voice, docs, and video', () {
      expect(
        ChatMediaUploader.resolveContentType('photo.png', MessageType.image),
        equals('image/png'),
      );
      expect(
        ChatMediaUploader.resolveContentType('pic.jpg', MessageType.image),
        equals('image/jpeg'),
      );
      expect(
        ChatMediaUploader.resolveContentType('voice.m4a', MessageType.voice),
        equals('audio/m4a'),
      );
      expect(
        ChatMediaUploader.resolveContentType(
          'lesson.pdf',
          MessageType.document,
        ),
        equals('application/pdf'),
      );
      expect(
        ChatMediaUploader.resolveContentType('video.mp4', MessageType.video),
        equals('video/mp4'),
      );
    });
  });

  group('Production Chat - ChatDao Deletion & Pagination', () {
    late Database inMemoryDb;
    late ChatDao dao;

    setUp(() async {
      inMemoryDb = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await ChatDao.createTables(inMemoryDb);
      dao = ChatDao(inMemoryDb);
    });

    tearDown(() async {
      await inMemoryDb.close();
    });

    test('deleteMessage, clearRoomMessages, and deleteRoom', () async {
      final room = ChatRoom(
        id: 'r_del_test',
        title: 'اتاق آزمایشی',
        type: ChatRoomType.direct,
        updatedAt: DateTime.now(),
      );
      await dao.saveRoom(room);

      final msg1 = ChatMessage(
        id: 'm_1',
        roomId: 'r_del_test',
        senderId: 'u1',
        senderName: 'کاربر ۱',
        content: 'سلام',
        createdAt: DateTime.now().subtract(const Duration(minutes: 5)),
      );
      final msg2 = ChatMessage(
        id: 'm_2',
        roomId: 'r_del_test',
        senderId: 'u2',
        senderName: 'کاربر ۲',
        content: 'درود',
        createdAt: DateTime.now(),
      );
      await dao.saveMessages([msg1, msg2]);

      var msgs = await dao.getMessages('r_del_test');
      expect(msgs.length, equals(2));

      // Test delete single message
      await dao.deleteMessage('m_1');
      msgs = await dao.getMessages('r_del_test');
      expect(msgs.length, equals(1));
      expect(msgs.first.id, equals('m_2'));

      // Test clear room messages
      await dao.clearRoomMessages('r_del_test');
      msgs = await dao.getMessages('r_del_test');
      expect(msgs, isEmpty);

      // Test delete room
      await dao.deleteRoom('r_del_test');
      final fetchedRoom = await dao.getRoom('r_del_test');
      expect(fetchedRoom, isNull);
    });

    test(
      'getOldestMessage and cursor-based pagination with before parameter',
      () async {
        final t0 = DateTime(2026, 4, 1, 10, 0);
        final t1 = DateTime(2026, 4, 1, 10, 5);
        final t2 = DateTime(2026, 4, 1, 10, 10);

        await dao.saveMessages([
          ChatMessage(
            id: 'p_1',
            roomId: 'r_p',
            senderId: 'u1',
            senderName: 'الف',
            content: 'اول',
            createdAt: t0,
          ),
          ChatMessage(
            id: 'p_2',
            roomId: 'r_p',
            senderId: 'u1',
            senderName: 'ب',
            content: 'دوم',
            createdAt: t1,
          ),
          ChatMessage(
            id: 'p_3',
            roomId: 'r_p',
            senderId: 'u1',
            senderName: 'ج',
            content: 'سوم',
            createdAt: t2,
          ),
        ]);

        final oldest = await dao.getOldestMessage('r_p');
        expect(oldest?.id, equals('p_1'));

        final olderThanT2 = await dao.getMessages(
          'r_p',
          before: t2.toIso8601String(),
        );
        expect(olderThanT2.length, equals(2));
        expect(
          olderThanT2.map((m) => m.id),
          containsAllInOrder(['p_1', 'p_2']),
        );
      },
    );
  });

  group('Production Chat - ChatApi Endpoints', () {
    test(
      'deleteMessage, deleteRoom, and clearRoom dispatch correct requests',
      () async {
        final requests = <String>[];
        final dio = Dio();
        dio.httpClientAdapter = _CustomMockAdapter(
          onFetch: (options) {
            requests.add('${options.method} ${options.path}');
            return '{"success": true}';
          },
        );

        final client = CoreApiClient(customCoreDio: dio);
        final api = ChatApi(client);

        final delMsgOk = await api.deleteMessage('room_1', 'msg_1');
        expect(delMsgOk, isTrue);
        expect(
          requests,
          contains('DELETE /api/v1/chat/rooms/room_1/messages/msg_1'),
        );

        final delRoomOk = await api.deleteRoom('room_1');
        expect(delRoomOk, isTrue);
        expect(requests, contains('DELETE /api/v1/chat/rooms/room_1'));

        final clearRoomOk = await api.clearRoom('room_1');
        expect(clearRoomOk, isTrue);
        expect(requests, contains('DELETE /api/v1/chat/rooms/room_1/messages'));
      },
    );
  });

  group('Production Chat - ChatProvider State & Actions', () {
    test('muting room toggles muted state properly', () {
      final container = ProviderContainer();
      final notifier = container.read(chatProvider.notifier);

      expect(notifier.state.isRoomMuted('room_abc'), isFalse);
      notifier.toggleMuteRoom('room_abc');
      expect(notifier.state.isRoomMuted('room_abc'), isTrue);
      notifier.toggleMuteRoom('room_abc');
      expect(notifier.state.isRoomMuted('room_abc'), isFalse);
    });

    test('in-room search query filters messages', () {
      final container = ProviderContainer();
      final notifier = container.read(chatProvider.notifier);

      notifier.state = notifier.state.copyWith(
        activeRoomId: 'room_s',
        activeRoomMessages: [
          ChatMessage(
            id: 'm1',
            roomId: 'room_s',
            senderId: 'me',
            senderName: 'من',
            content: 'نرم‌افزار فتوشاپ',
            createdAt: DateTime.now(),
          ),
          ChatMessage(
            id: 'm2',
            roomId: 'room_s',
            senderId: 'teacher',
            senderName: 'استاد',
            content: 'تمرین فیزیک فصل ۳',
            createdAt: DateTime.now(),
          ),
        ],
      );

      notifier.toggleRoomSearch(true);
      notifier.setRoomSearchQuery('فتوشاپ');
      expect(notifier.state.filteredActiveMessages.length, equals(1));
      expect(notifier.state.filteredActiveMessages.first.id, equals('m1'));

      notifier.setRoomSearchQuery('فیزیک');
      expect(notifier.state.filteredActiveMessages.length, equals(1));
      expect(notifier.state.filteredActiveMessages.first.id, equals('m2'));
    });

    test('sendMessage preserves replyToMessageId and replyToMessageSnippet after server confirms delivery', () async {
      final dio = Dio();
      dio.httpClientAdapter = _CustomMockAdapter(
        onFetch: (options) {
          // Server response returns the sent message (even if server doesn't echo snippet)
          return '{"message": {"id": "srv_reply_1", "roomId": "r_rep", "content": "پاسخ من به سوال", "status": "SENT", "createdAt": "2026-04-01T12:00:00.000Z"}}';
        },
      );

      final client = CoreApiClient(customCoreDio: dio);
      final api = ChatApi(client);
      final notifier = ChatNotifier(null, null, null, api);

      final originalMsg = ChatMessage(
        id: 'orig_1',
        roomId: 'r_rep',
        senderId: 'teacher',
        senderName: 'استاد',
        content: 'لطفاً مسئله صفحه ۴۰ را حل کنید.',
        createdAt: DateTime.now(),
      );

      notifier.state = notifier.state.copyWith(
        activeRoomId: 'r_rep',
        activeRoomMessages: [originalMsg],
      );

      // User initiates reply
      notifier.setReplyTo(originalMsg);
      expect(notifier.state.replyToMessage, equals(originalMsg));

      // Send the reply message
      await notifier.sendMessage(content: 'پاسخ من به سوال');

      // 1. Reply banner in input bar is cleared
      expect(notifier.state.replyToMessage, isNull);

      // 2. Active room has both messages
      expect(notifier.state.activeRoomMessages.length, equals(2));

      // 3. Sent message in active room retains replyToMessageId and replyToMessageSnippet
      final sentReplyMsg = notifier.state.activeRoomMessages.last;
      expect(sentReplyMsg.replyToMessageId, equals('orig_1'));
      expect(
        sentReplyMsg.replyToMessageSnippet,
        equals('لطفاً مسئله صفحه ۴۰ را حل کنید.'),
      );
      expect(sentReplyMsg.status, equals(MessageDeliveryStatus.sent));
    });

    test('ChatState.copyWith properly clears activeRoomId and error using clear flags', () {
      const stateWithValues = ChatState(
        activeRoomId: 'room_123',
        error: 'یک خطا رخ داده است',
      );

      final clearedState = stateWithValues.copyWith(
        clearActiveRoomId: true,
        clearError: true,
      );

      expect(clearedState.activeRoomId, isNull);
      expect(clearedState.error, isNull);
    });
  });

  group('Production Chat - Widgets UI', () {
    testWidgets('ChatMarkdownBody renders markdown and code highlights', (
      tester,
    ) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: ChatMarkdownBody(
              data: '### عنوان هوش مصنوعی\n```dart\nvoid main() {}\n```',
              isDark: false,
            ),
          ),
        ),
      );

      expect(find.textContaining('عنوان هوش مصنوعی'), findsOneWidget);
      expect(find.textContaining('void main()'), findsOneWidget);
      expect(find.text('کپی'), findsOneWidget);
    });

    testWidgets('ChatRoomInfoSheet renders room details and actions', (
      tester,
    ) async {
      bool muteToggled = false;
      bool cleared = false;
      bool deleted = false;

      final testRoom = ChatRoom(
        id: 'r_sheet_test',
        title: 'گروه برنامه‌نویسی پایتون',
        type: ChatRoomType.group,
        updatedAt: DateTime.now(),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ChatRoomInfoSheet(
              room: testRoom,
              isMuted: false,
              onToggleMute: () => muteToggled = true,
              onClearHistory: () => cleared = true,
              onDeleteRoom: () => deleted = true,
            ),
          ),
        ),
      );

      expect(find.text('گروه برنامه‌نویسی پایتون'), findsOneWidget);
      expect(find.text('گروه کلاسی'), findsOneWidget);
      expect(find.text('بی‌صدا کردن اعلان‌ها'), findsOneWidget);
      expect(find.text('پاک‌سازی تاریخچه پیام‌ها'), findsOneWidget);
      expect(find.text('حذف و ترک گفتگو'), findsOneWidget);

      await tester.tap(find.text('بی‌صدا کردن اعلان‌ها'));
      expect(muteToggled, isTrue);

      await tester.tap(find.text('پاک‌سازی تاریخچه پیام‌ها'));
      expect(cleared, isTrue);

      await tester.tap(find.text('حذف و ترک گفتگو'));
      expect(deleted, isTrue);
    });

    test(
      'ChatDao persists deleted rooms and prevents resurrection on reload',
      () async {
        final db = await openDatabase(
          inMemoryDatabasePath,
          version: 1,
          onCreate: (db, _) => ChatDao.createTables(db),
        );
        final dao = ChatDao(db);

        final r1 = ChatRoom(
          id: 'room_del_1',
          title: 'اتاق تست حذف',
          type: ChatRoomType.direct,
          updatedAt: DateTime.now(),
        );
        final r2 = ChatRoom(
          id: 'room_keep_2',
          title: 'اتاق باقی مانده',
          type: ChatRoomType.direct,
          updatedAt: DateTime.now(),
        );

        await dao.saveRooms([r1, r2]);
        var loaded = await dao.getRooms();
        expect(loaded.length, equals(2));

        await dao.deleteRoom('room_del_1');
        loaded = await dao.getRooms();
        expect(loaded.length, equals(1));
        expect(loaded.first.id, equals('room_keep_2'));

        // If server or api sends room_del_1 again on loadRooms, saveRooms must not restore it
        await dao.saveRooms([r1, r2]);
        loaded = await dao.getRooms();
        expect(loaded.length, equals(1));
        expect(loaded.first.id, equals('room_keep_2'));

        await db.close();
      },
    );

    test(
      'ChatNotifier.sortRoomsByRecent sorts rooms by newest message createdAt',
      () {
        final now = DateTime.now();
        final rOld = ChatRoom(
          id: 'r_old',
          title: 'قدیمی',
          type: ChatRoomType.direct,
          updatedAt: now.subtract(const Duration(hours: 1)),
        );
        final rNewMsg = ChatRoom(
          id: 'r_new_msg',
          title: 'دارای پیام جدید',
          type: ChatRoomType.direct,
          lastMessage: ChatMessage(
            id: 'm1',
            roomId: 'r_new_msg',
            senderId: 'u1',
            senderName: 'علی',
            isFromMe: false,
            type: MessageType.text,
            content: 'سلام تازه',
            status: MessageDeliveryStatus.sent,
            createdAt: now,
          ),
          updatedAt: now.subtract(const Duration(hours: 2)),
        );

        final sorted = ChatNotifier.sortRoomsByRecent([rOld, rNewMsg]);
        expect(sorted.first.id, equals('r_new_msg'));
        expect(sorted.last.id, equals('r_old'));
      },
    );

    test(
      'ChatApi lookupUserByPhone and createRoom with targetMobile',
      () async {
        String? sentPath;
        Map<String, dynamic>? sentParams;
        dynamic sentBody;

        final dio = Dio();
        dio.httpClientAdapter = _CustomMockAdapter(
          onFetch: (options) {
            sentPath = options.path;
            sentParams = options.queryParameters;
            sentBody = options.data;

            if (options.path.contains('/chat/users/lookup')) {
              return jsonEncode({
                'user': {
                  'id': 'user_target_99',
                  'name': 'سارا احمدی',
                  'mobile': '09121112233',
                  'avatar': '/images/avatar.jpg',
                },
              });
            }
            if (options.path.contains('/chat/rooms')) {
              return jsonEncode({
                'room': {
                  'id': 'room_new_direct',
                  'title': 'گفتگو با سارا احمدی',
                  'subtitle': '09121112233',
                  'type': 'DIRECT',
                  'unreadCount': 0,
                  'isOnline': false,
                  'updatedAt': DateTime.now().toIso8601String(),
                },
              });
            }
            return '{}';
          },
        );

        final client = CoreApiClient(customCoreDio: dio);
        final api = ChatApi(client);

        final user = await api.lookupUserByPhone('09121112233');
        expect(user, isNotNull);
        expect(user!['name'], equals('سارا احمدی'));
        expect(sentParams?['phone'], equals('09121112233'));

        final room = await api.createRoom(
          title: 'گفتگو با سارا احمدی',
          type: 'DIRECT',
          targetMobile: '09121112233',
          targetUserId: 'user_target_99',
        );
        expect(room.id, equals('room_new_direct'));
        expect(room.title, equals('گفتگو با سارا احمدی'));
        expect(sentPath, contains('/chat/rooms'));
        expect(sentBody['targetMobile'], equals('09121112233'));
        expect(sentBody['targetUserId'], equals('user_target_99'));
      },
    );

    testWidgets(
      'ChatListPage renders distinct loading state with skeletons while loading and empty state after load completes',
      (tester) async {
        final loadRoomsCompleter = Completer<void>();
        final notifier = _ControlledChatNotifier(
          loadRoomsCompleter: loadRoomsCompleter,
        );

        final router = GoRouter(
          routes: [
            GoRoute(
              path: '/',
              builder: (_, _) => const ChatListPage(),
            ),
          ],
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              chatProvider.overrideWith(() => notifier),
              userProviderNotifier.overrideWith(_MockRegularUserProvider.new),
              chatConnectionStateProvider.overrideWith(
                (_) => Stream.value(ChatConnectionState.connected),
              ),
            ],
            child: MaterialApp.router(routerConfig: router),
          ),
        );

        // Allow initState microtask (loadRooms) to start
        await tester.pump();

        // While loading and rooms are empty: loading state is visible, empty state is NOT visible
        expect(
          find.byKey(const Key('chat_rooms_loading_state')),
          findsWidgets,
        );
        expect(find.text('در حال بارگذاری گفتگوها...'), findsWidgets);
        expect(find.byType(JahatSkeleton), findsWidgets);
        expect(find.text('گفتگویی در این بخش یافت نشد'), findsNothing);

        // Complete loading with empty rooms
        loadRoomsCompleter.complete();
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 50));

        // After loading finishes with 0 rooms: empty state is visible, loading state is gone
        expect(find.byKey(const Key('chat_rooms_loading_state')), findsNothing);
        expect(find.text('در حال بارگذاری گفتگوها...'), findsNothing);
        expect(find.text('گفتگویی در این بخش یافت نشد'), findsWidgets);
      },
    );

    testWidgets(
      'ChatRoomPage renders loading state while messages load even if loadRooms finishes first, then renders empty state',
      (tester) async {
        final loadRoomsCompleter = Completer<void>();
        final loadMessagesCompleter = Completer<void>();
        final notifier = _ControlledChatNotifier(
          loadRoomsCompleter: loadRoomsCompleter,
          loadMessagesCompleter: loadMessagesCompleter,
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              chatProvider.overrideWith(() => notifier),
              userProviderNotifier.overrideWith(_MockRegularUserProvider.new),
              chatConnectionStateProvider.overrideWith(
                (_) => Stream.value(ChatConnectionState.connected),
              ),
            ],
            child: const MaterialApp(
              home: ChatRoomPage(roomId: 'room_test_loading'),
            ),
          ),
        );

        // Allow initState microtask (loadRooms + selectRoom) to start
        await tester.pump();

        // loadRooms finishes first while loadMessages is still in flight
        loadRoomsCompleter.complete();
        await tester.pump();

        // Message list must STILL show loading state, NOT empty state
        expect(
          find.byKey(const Key('chat_messages_loading_state')),
          findsOneWidget,
        );
        expect(find.text('در حال بارگذاری پیام‌ها...'), findsOneWidget);
        expect(
          find.text('هنوز پیامی در این گفتگو ارسال نشده است.'),
          findsNothing,
        );

        // Now complete message loading with empty messages
        loadMessagesCompleter.complete();
        await tester.pump();

        expect(
          find.byKey(const Key('chat_messages_loading_state')),
          findsNothing,
        );
        expect(
          find.byKey(const Key('chat_messages_empty_state')),
          findsOneWidget,
        );
        expect(
          find.text('هنوز پیامی در این گفتگو ارسال نشده است.'),
          findsOneWidget,
        );
      },
    );
  });
}

class _ControlledChatNotifier extends ChatNotifier {
  final Completer<void>? loadRoomsCompleter;
  final Completer<void>? loadMessagesCompleter;

  _ControlledChatNotifier({
    this.loadRoomsCompleter,
    this.loadMessagesCompleter,
  }) : super(null, null, null, null);

  @override
  ChatState build() => const ChatState();

  @override
  Future<void> initContactsOnFirstOpen() async {}

  @override
  Future<void> loadRooms() async {
    state = state.copyWith(
      isLoading: true,
      isRoomsLoading: true,
      clearError: true,
    );
    if (loadRoomsCompleter != null) {
      await loadRoomsCompleter!.future;
    }
    state = state.copyWith(
      rooms: const [],
      isRoomsLoading: false,
      isLoading: state.isMessagesLoading,
    );
  }

  @override
  Future<void> loadMessages(String roomId) async {
    final isSwitchingRoom = state.activeRoomId != roomId;
    state = state.copyWith(
      isLoading: true,
      isMessagesLoading: true,
      activeRoomId: roomId,
      activeRoomMessages: isSwitchingRoom ? const [] : null,
      clearError: true,
    );
    if (loadMessagesCompleter != null) {
      await loadMessagesCompleter!.future;
    }
    state = state.copyWith(
      activeRoomMessages: const [],
      isMessagesLoading: false,
      isLoading: state.isRoomsLoading,
    );
  }
}

class _MockRegularUserProvider extends UserProvider {
  @override
  UserState build() {
    return const UserState(userRole: 'student');
  }
}

class _MockAdminUserProvider extends UserProvider {
  @override
  UserState build() {
    return const UserState(userRole: 'admin');
  }
}

class _CustomMockAdapter implements HttpClientAdapter {
  final String Function(RequestOptions options) onFetch;

  _CustomMockAdapter({required this.onFetch});

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final responseStr = onFetch(options);
    return ResponseBody.fromString(
      responseStr,
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}
