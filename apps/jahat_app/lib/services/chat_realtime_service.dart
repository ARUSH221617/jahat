import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/services/api/api_endpoints.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/services/chat/remote_websocket_client.dart';
import 'package:jahat/services/database/chat_dao.dart';
import 'package:jahat/services/database_service.dart';

enum ChatConnectionState {
  disconnected,
  connecting,
  connected,
  reconnecting,
  error,
}

class ChatTypingEvent {
  final String roomId;
  final String userId;
  final String userName;
  final bool isTyping;
  final DateTime timestamp;

  const ChatTypingEvent({
    required this.roomId,
    required this.userId,
    required this.userName,
    this.isTyping = true,
    required this.timestamp,
  });

  factory ChatTypingEvent.fromJson(Map<String, dynamic> json) {
    return ChatTypingEvent(
      roomId: json['roomId']?.toString() ?? json['room_id']?.toString() ?? '',
      userId: json['userId']?.toString() ?? json['user_id']?.toString() ?? '',
      userName:
          json['userName']?.toString() ??
          json['user_name']?.toString() ??
          json['senderName']?.toString() ??
          'کاربر',
      isTyping: (json['isTyping'] ?? json['is_typing'] ?? true) as bool,
      timestamp: json['timestamp'] != null
          ? (DateTime.tryParse(json['timestamp'].toString()) ?? DateTime.now())
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'roomId': roomId,
      'userId': userId,
      'userName': userName,
      'isTyping': isTyping,
      'timestamp': timestamp.toIso8601String(),
    };
  }
}

class ChatDeliveryReceipt {
  final String messageId;
  final String roomId;
  final MessageDeliveryStatus status;
  final DateTime timestamp;

  const ChatDeliveryReceipt({
    required this.messageId,
    required this.roomId,
    required this.status,
    required this.timestamp,
  });

  factory ChatDeliveryReceipt.fromJson(Map<String, dynamic> json) {
    return ChatDeliveryReceipt(
      messageId:
          json['messageId']?.toString() ?? json['message_id']?.toString() ?? '',
      roomId: json['roomId']?.toString() ?? json['room_id']?.toString() ?? '',
      status: MessageDeliveryStatus.fromString(json['status']?.toString()),
      timestamp: json['timestamp'] != null
          ? (DateTime.tryParse(json['timestamp'].toString()) ?? DateTime.now())
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'messageId': messageId,
      'roomId': roomId,
      'status': status.value,
      'timestamp': timestamp.toIso8601String(),
    };
  }
}

/// Real-time event listener for chat messages, typing events, and delivery receipts.
class ChatRealtimeService {
  final ChatDao? chatDao;
  final Future<String?> Function()? tokenProvider;
  final ChannelFactory? channelFactory;

  ChatDao? get _chatDao => chatDao;
  Future<String?> Function()? get _tokenProvider => tokenProvider;
  ChannelFactory? get _channelFactory => channelFactory;

  final _messageController = StreamController<ChatMessage>.broadcast();
  final _typingController = StreamController<ChatTypingEvent>.broadcast();
  final _receiptController = StreamController<ChatDeliveryReceipt>.broadcast();
  final _connectionController =
      StreamController<ChatConnectionState>.broadcast();

  final Set<String> _subscribedRooms = {};
  ChatConnectionState _connectionState = ChatConnectionState.disconnected;
  RemoteWebSocketClient? _remoteClient;

  ChatRealtimeService({this.chatDao, this.tokenProvider, this.channelFactory});

  ChatConnectionState get connectionState => _connectionState;
  bool get isConnected => _connectionState == ChatConnectionState.connected;
  Set<String> get subscribedRooms => Set.unmodifiable(_subscribedRooms);
  RemoteWebSocketClient? get remoteClient => _remoteClient;

  Stream<ChatMessage> get onMessage => _messageController.stream;
  Stream<ChatMessage> get onMessageReceived => _messageController.stream;
  Stream<ChatTypingEvent> get onTyping => _typingController.stream;
  Stream<ChatTypingEvent> get onTypingChanged => _typingController.stream;
  Stream<ChatDeliveryReceipt> get onReceipt => _receiptController.stream;
  Stream<ChatDeliveryReceipt> get onReceiptReceived =>
      _receiptController.stream;
  Stream<ChatConnectionState> get onConnectionChange =>
      _connectionController.stream;

  /// Connects to real-time service (SSE/WS).
  Future<void> connect({
    String? endpoint,
    String? authToken,
    String? userId,
  }) async {
    _updateState(ChatConnectionState.connecting);

    final wsUrl = endpoint ?? ApiEndpoints.wsChatUrl;
    _remoteClient?.dispose();

    _remoteClient = RemoteWebSocketClient(
      baseWsUrl: wsUrl,
      tokenProvider: () async {
        if (authToken != null && authToken.isNotEmpty) return authToken;
        final tp = _tokenProvider;
        if (tp != null) return await tp();
        return await AuthService.getToken();
      },
      channelFactory: _channelFactory,
      onEventReceived: (event) {
        handleRawEvent(event);
      },
      onStateChanged: (isConnected, error) {
        if (isConnected) {
          _updateState(ChatConnectionState.connected);
        } else if (error != null) {
          _updateState(ChatConnectionState.error);
        } else {
          _updateState(ChatConnectionState.disconnected);
        }
      },
    );

    await _remoteClient!.connect();
  }

  /// Sends an outgoing message over WebSocket if connected.
  bool sendTextMessage({
    required String roomId,
    required String content,
    String type = 'TEXT',
    String? mediaUrl,
    int? audioDurationSec,
    List<double>? waveformSamples,
    String? replyToId,
    String? replyToSnippet,
  }) {
    if (_remoteClient == null || !_remoteClient!.isConnected) {
      return false;
    }
    return _remoteClient!.send({
      'type': 'chat.message',
      'data': {
        'roomId': roomId,
        'content': content,
        'type': type,
        'mediaUrl': mediaUrl,
        'audioDurationSec': audioDurationSec,
        'waveformSamples': waveformSamples,
        'replyToId': replyToId,
        'replyToMessageId': replyToId,
        'replyToSnippet': replyToSnippet,
        'replyToMessageSnippet': replyToSnippet,
        'timestamp': DateTime.now().toIso8601String(),
      },
    });
  }

  /// Sends typing indicator notification over WebSocket.
  bool sendTypingIndicator({
    required String roomId,
    required String userId,
    required String userName,
    bool isTyping = true,
  }) {
    if (_remoteClient == null || !_remoteClient!.isConnected) {
      return false;
    }
    return _remoteClient!.send({
      'type': 'chat.typing',
      'data': {
        'roomId': roomId,
        'userId': userId,
        'userName': userName,
        'isTyping': isTyping,
        'timestamp': DateTime.now().toIso8601String(),
      },
    });
  }

  /// Sends message delivery or read receipt over WebSocket.
  bool sendDeliveryReceipt({
    required String messageId,
    required String roomId,
    required MessageDeliveryStatus status,
  }) {
    if (_remoteClient == null || !_remoteClient!.isConnected) {
      return false;
    }
    return _remoteClient!.send({
      'type': 'chat.receipt',
      'data': {
        'messageId': messageId,
        'roomId': roomId,
        'status': status.value,
        'timestamp': DateTime.now().toIso8601String(),
      },
    });
  }

  /// Disconnects from real-time stream.
  Future<void> disconnect() async {
    await _remoteClient?.disconnect();
    _updateState(ChatConnectionState.disconnected);
  }

  /// Subscribes to events for a specific chat room.
  void subscribeToRoom(String roomId) {
    _subscribedRooms.add(roomId);
  }

  /// Unsubscribes from events of a room.
  void unsubscribeFromRoom(String roomId) {
    _subscribedRooms.remove(roomId);
  }

  /// Alias for handleRawEvent
  Future<void> handleIncomingEvent(Map<String, dynamic> event) =>
      handleRawEvent(event);

  /// Processes raw payload received from SSE or WebSocket stream.
  Future<void> handleRawEvent(Map<String, dynamic> event) async {
    final type = (event['type'] ?? event['event'] ?? 'message')
        .toString()
        .toLowerCase();
    final data = (event['data'] is Map<String, dynamic>)
        ? event['data'] as Map<String, dynamic>
        : event;

    switch (type) {
      case 'typing':
      case 'chat.typing':
        final typingEvent = ChatTypingEvent.fromJson(data);
        ingestTyping(typingEvent);
        break;

      case 'receipt':
      case 'chat.receipt':
      case 'delivery_receipt':
      case 'deliveryreceipt':
        final receipt = ChatDeliveryReceipt.fromJson(data);
        await ingestDeliveryReceipt(receipt);
        break;

      case 'message':
      case 'chat.message':
      default:
        final message = ChatMessage.fromJson(data);
        await ingestIncomingMessage(message);
        break;
    }
  }

  /// Broadcasts an outgoing or incoming message to all subscribers.
  void broadcastMessage(ChatMessage message) {
    if (!_messageController.isClosed) {
      _messageController.add(message);
    }
  }

  /// Ingests an incoming message, saves to local SQLite DAO, and notifies streams.
  Future<void> ingestIncomingMessage(ChatMessage message) async {
    final dao = _chatDao;
    if (dao != null) {
      try {
        await dao.saveMessage(message);
      } catch (e) {
        debugPrint('ChatRealtimeService: failed to cache message in DAO: $e');
      }
    }
    if (!_messageController.isClosed) {
      _messageController.add(message);
    }
  }

  /// Ingests a typing indicator event.
  void ingestTyping(ChatTypingEvent event) {
    if (!_typingController.isClosed) {
      _typingController.add(event);
    }
  }

  /// Ingests a delivery receipt, updates local SQLite status, and notifies streams.
  Future<void> ingestDeliveryReceipt(ChatDeliveryReceipt receipt) async {
    final dao = _chatDao;
    if (dao != null) {
      try {
        if (receipt.status == MessageDeliveryStatus.read) {
          await dao.markAsRead(receipt.messageId);
        } else if (receipt.status == MessageDeliveryStatus.delivered) {
          await dao.markAsDelivered(receipt.messageId);
        } else {
          await dao.updateMessageStatus(receipt.messageId, receipt.status);
        }
      } catch (e) {
        debugPrint('ChatRealtimeService: failed to update status in DAO: $e');
      }
    }
    if (!_receiptController.isClosed) {
      _receiptController.add(receipt);
    }
  }

  /// Convenience simulation method for testing and mock mode
  void simulateIncomingMessage({
    required String roomId,
    required String senderId,
    required String senderName,
    required String content,
    MessageType type = MessageType.text,
    int? audioDurationSec,
    List<double>? waveformSamples,
    String? mediaUrl,
  }) {
    final msg = ChatMessage(
      id: 'sim_${DateTime.now().millisecondsSinceEpoch}',
      roomId: roomId,
      senderId: senderId,
      senderName: senderName,
      content: content,
      type: type,
      audioDurationSec: audioDurationSec,
      waveformSamples: waveformSamples,
      mediaUrl: mediaUrl,
      isFromMe: false,
      status: MessageDeliveryStatus.delivered,
      createdAt: DateTime.now(),
    );
    ingestIncomingMessage(msg);
  }

  /// Convenience simulation method for typing indicators
  void simulateTyping({
    required String roomId,
    required String userId,
    required String userName,
    bool isTyping = true,
  }) {
    ingestTyping(
      ChatTypingEvent(
        roomId: roomId,
        userId: userId,
        userName: userName,
        isTyping: isTyping,
        timestamp: DateTime.now(),
      ),
    );
  }

  /// Convenience simulation method for receipts
  void simulateDeliveryReceipt({
    required String messageId,
    required String roomId,
    required MessageDeliveryStatus status,
  }) {
    ingestDeliveryReceipt(
      ChatDeliveryReceipt(
        messageId: messageId,
        roomId: roomId,
        status: status,
        timestamp: DateTime.now(),
      ),
    );
  }

  void _updateState(ChatConnectionState newState) {
    _connectionState = newState;
    if (!_connectionController.isClosed) {
      _connectionController.add(newState);
    }
  }

  void dispose() {
    _remoteClient?.dispose();
    _messageController.close();
    _typingController.close();
    _receiptController.close();
    _connectionController.close();
  }
}

/// Riverpod provider for ChatRealtimeService
final chatRealtimeServiceProvider = Provider<ChatRealtimeService>((ref) {
  final dbService = DatabaseService();
  final service = ChatRealtimeService(chatDao: dbService.chatDao);
  ref.onDispose(() => service.dispose());
  return service;
});

/// Riverpod stream provider for all real-time incoming messages
final chatIncomingMessagesProvider = StreamProvider<ChatMessage>((ref) {
  final service = ref.watch(chatRealtimeServiceProvider);
  return service.onMessage;
});

/// Riverpod stream provider for room-specific typing indicators
final chatRoomTypingProvider = StreamProvider.family<ChatTypingEvent, String>((
  ref,
  roomId,
) {
  final service = ref.watch(chatRealtimeServiceProvider);
  return service.onTyping.where((event) => event.roomId == roomId);
});

/// Riverpod stream provider for real-time WebSocket connection state
final chatConnectionStateProvider = StreamProvider<ChatConnectionState>((ref) {
  final service = ref.watch(chatRealtimeServiceProvider);
  return service.onConnectionChange;
});
