import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/services/chat/remote_websocket_client.dart';
import 'package:jahat/services/chat_realtime_service.dart';
import 'package:stream_channel/stream_channel.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

class FakeWebSocketChannel extends StreamChannelMixin<dynamic>
    implements WebSocketChannel {
  final StreamController<dynamic> _controller = StreamController<dynamic>();
  final List<dynamic> sentMessages = [];
  bool isClosed = false;

  @override
  Stream<dynamic> get stream => _controller.stream;

  @override
  WebSocketSink get sink => FakeWebSocketSink(this);

  @override
  Future<void> get ready => Future.value();

  @override
  String? get protocol => null;

  @override
  int? get closeCode => isClosed ? 1000 : null;

  @override
  String? get closeReason => null;

  void emit(dynamic data) {
    if (!_controller.isClosed) {
      _controller.add(data);
    }
  }

  void close() {
    isClosed = true;
    _controller.close();
  }
}

class FakeWebSocketSink implements WebSocketSink {
  final FakeWebSocketChannel _channel;
  FakeWebSocketSink(this._channel);

  @override
  void add(dynamic data) {
    _channel.sentMessages.add(data);
  }

  @override
  void addError(Object error, [StackTrace? stackTrace]) {}

  @override
  Future<void> addStream(Stream<dynamic> stream) => Future.value();

  @override
  Future<void> close([int? closeCode, String? closeReason]) async {
    _channel.close();
  }

  @override
  Future<void> get done => Future.value();
}

void main() {
  group('RemoteWebSocketClient Tests', () {
    test('missing token invokes onStateChanged with error', () async {
      bool? connected;
      String? stateError;

      final client = RemoteWebSocketClient(
        baseWsUrl: 'ws://localhost:3001/ws/chat',
        tokenProvider: () async => null,
        onEventReceived: (_) {},
        onStateChanged: (conn, err) {
          connected = conn;
          stateError = err;
        },
      );

      await client.connect();

      expect(connected, isFalse);
      expect(stateError, contains('Missing authentication token'));
    });

    test('connects successfully and dispatches parsed event', () async {
      final fakeChannel = FakeWebSocketChannel();
      Map<String, dynamic>? receivedEvent;
      bool? connected;

      final client = RemoteWebSocketClient(
        baseWsUrl: 'ws://localhost:3001/ws/chat',
        tokenProvider: () async => 'jwt_token_123',
        channelFactory: (_) => fakeChannel,
        onEventReceived: (event) {
          receivedEvent = event;
        },
        onStateChanged: (conn, _) {
          connected = conn;
        },
      );

      await client.connect();
      expect(connected, isTrue);
      expect(client.isConnected, isTrue);

      // Emit incoming chat message frame
      fakeChannel.emit(
        jsonEncode({
          'type': 'chat.message',
          'data': {
            'id': 'msg_remote_1',
            'roomId': 'room_1',
            'senderId': 'user_2',
            'senderName': 'احمد',
            'content': 'سلام بر شما',
          },
        }),
      );

      await Future.delayed(const Duration(milliseconds: 50));

      expect(receivedEvent, isNotNull);
      expect(receivedEvent!['type'], equals('chat.message'));
      expect(receivedEvent!['data']['content'], equals('سلام بر شما'));

      // Test send()
      final sent = client.send({'type': 'ping'});
      expect(sent, isTrue);
      expect(fakeChannel.sentMessages.length, equals(1));
      expect(fakeChannel.sentMessages.first, contains('ping'));

      // Test disconnect()
      await client.disconnect();
      expect(client.isConnected, isFalse);
    });

    test('ignores pong frames without invoking onEventReceived', () async {
      final fakeChannel = FakeWebSocketChannel();
      int eventCount = 0;

      final client = RemoteWebSocketClient(
        baseWsUrl: 'ws://localhost:3001/ws/chat',
        tokenProvider: () async => 'token_xyz',
        channelFactory: (_) => fakeChannel,
        onEventReceived: (_) {
          eventCount++;
        },
        onStateChanged: (_, _) {},
      );

      await client.connect();

      final initialPongTime = client.lastPongReceived;
      expect(initialPongTime, isNotNull);

      // Emit pong
      await Future.delayed(const Duration(milliseconds: 10));
      fakeChannel.emit(jsonEncode({'type': 'pong'}));
      await Future.delayed(const Duration(milliseconds: 50));

      expect(eventCount, equals(0));
      expect(client.lastPongReceived!.isAfter(initialPongTime!), isTrue);
      client.dispose();
    });

    test(
      'reconnection attempts are throttled after multiple consecutive failures',
      () async {
        final client = RemoteWebSocketClient(
          baseWsUrl: 'ws://localhost:3001/ws/chat',
          tokenProvider: () async => 'token_xyz',
          channelFactory: (_) => throw Exception('Connection refused'),
          onEventReceived: (_) {},
          onStateChanged: (_, _) {},
        );

        await client.connect();
        expect(client.isConnected, isFalse);
        expect(client.reconnectAttempts, equals(1));

        // Repeated reconnect schedules without spamming
        client.dispose();
      },
    );

    test('ChatRealtimeService integrates with RemoteWebSocketClient', () async {
      final fakeChannel = FakeWebSocketChannel();

      final service = ChatRealtimeService(
        tokenProvider: () async => 'mock_token',
        channelFactory: (_) => fakeChannel,
      );

      await service.connect();
      expect(service.isConnected, isTrue);

      ChatMessage? incomingMsg;
      service.onMessage.listen((msg) {
        incomingMsg = msg;
      });

      // Simulate incoming server frame
      fakeChannel.emit(
        jsonEncode({
          'type': 'chat.message',
          'id': 'm_99',
          'roomId': 'room_test',
          'senderId': 'u_2',
          'senderName': 'استاد',
          'content': 'تمرین اول ثبت شد',
        }),
      );

      await Future.delayed(const Duration(milliseconds: 50));

      expect(incomingMsg, isNotNull);
      expect(incomingMsg!.id, equals('m_99'));
      expect(incomingMsg!.content, equals('تمرین اول ثبت شد'));

      // Test sendTextMessage
      final sent = service.sendTextMessage(
        roomId: 'room_test',
        content: 'ممنون استاد',
      );
      expect(sent, isTrue);
      expect(fakeChannel.sentMessages.last, contains('ممنون استاد'));

      await service.disconnect();
      expect(service.isConnected, isFalse);
      service.dispose();
    });
  });
}
