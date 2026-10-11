import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:web_socket_channel/status.dart' as ws_status;
import 'package:web_socket_channel/web_socket_channel.dart';

typedef RawEventHandler = void Function(Map<String, dynamic> event);
typedef ConnectionStateChangeHandler = void Function(
  bool isConnected,
  String? error,
);
typedef ChannelFactory = WebSocketChannel Function(Uri uri);

/// Production WebSocket client connecting to the real-time chat gateway
/// with ping/pong heartbeats, JWT authentication, and exponential backoff retry.
class RemoteWebSocketClient {
  final String baseWsUrl;
  final Future<String?> Function() tokenProvider;
  final RawEventHandler onEventReceived;
  final ConnectionStateChangeHandler onStateChanged;
  final ChannelFactory? channelFactory;

  WebSocketChannel? _channel;
  StreamSubscription? _subscription;
  Timer? _heartbeatTimer;
  Timer? _reconnectTimer;

  bool _isDisposed = false;
  bool _isConnected = false;
  int _reconnectAttempts = 0;

  static const Duration _pingInterval = Duration(seconds: 30);
  static const Duration _maxReconnectDelay = Duration(seconds: 30);

  RemoteWebSocketClient({
    required this.baseWsUrl,
    required this.tokenProvider,
    required this.onEventReceived,
    required this.onStateChanged,
    this.channelFactory,
  });

  bool get isConnected => _isConnected;
  int get reconnectAttempts => _reconnectAttempts;

  /// Connects or reconnects to the WebSocket server.
  Future<void> connect() async {
    if (_isDisposed || _isConnected) return;

    _reconnectTimer?.cancel();
    final token = await tokenProvider();
    if (token == null || token.isEmpty) {
      onStateChanged(false, 'Missing authentication token');
      return;
    }

    try {
      final uri = Uri.parse(
        '$baseWsUrl?token=${Uri.encodeQueryComponent(token)}',
      );

      final channel = channelFactory != null
          ? channelFactory!(uri)
          : WebSocketChannel.connect(uri);

      _channel = channel;
      await channel.ready;

      _isConnected = true;
      _reconnectAttempts = 0;
      onStateChanged(true, null);

      _startHeartbeat();

      _subscription = channel.stream.listen(
        (data) {
          _handleIncomingData(data);
        },
        onError: (error) {
          debugPrint('[RemoteWebSocketClient] stream error: $error');
          _handleDisconnect(error.toString());
        },
        onDone: () {
          debugPrint('[RemoteWebSocketClient] stream closed');
          _handleDisconnect('Connection closed');
        },
        cancelOnError: true,
      );
    } catch (e) {
      debugPrint('[RemoteWebSocketClient] connection failed: $e');
      _handleDisconnect(e.toString());
    }
  }

  void _handleIncomingData(dynamic raw) {
    try {
      final text = raw is String ? raw : utf8.decode(raw as List<int>);
      final decoded = jsonDecode(text);
      if (decoded is Map<String, dynamic>) {
        // Intercept heartbeat pong frames
        final type = (decoded['type'] ?? decoded['event'])?.toString();
        if (type == 'pong') {
          return;
        }
        onEventReceived(decoded);
      }
    } catch (e) {
      debugPrint('[RemoteWebSocketClient] Failed to decode WS frame: $e');
    }
  }

  void _startHeartbeat() {
    _heartbeatTimer?.cancel();
    _heartbeatTimer = Timer.periodic(_pingInterval, (_) {
      if (_isConnected && _channel != null) {
        send({
          'type': 'ping',
          'timestamp': DateTime.now().millisecondsSinceEpoch,
        });
      }
    });
  }

  /// Sends a structured payload over the WebSocket connection.
  bool send(Map<String, dynamic> payload) {
    if (!_isConnected || _channel == null) {
      debugPrint('[RemoteWebSocketClient] Cannot send: disconnected');
      return false;
    }

    try {
      final encoded = jsonEncode(payload);
      _channel!.sink.add(encoded);
      return true;
    } catch (e) {
      debugPrint('[RemoteWebSocketClient] Error sending message: $e');
      return false;
    }
  }

  void _handleDisconnect(String? reason) {
    _isConnected = false;
    _heartbeatTimer?.cancel();
    _subscription?.cancel();
    _subscription = null;
    _channel = null;

    onStateChanged(false, reason);

    if (!_isDisposed) {
      _scheduleReconnect();
    }
  }

  void _scheduleReconnect() {
    _reconnectTimer?.cancel();
    _reconnectAttempts++;

    // Exponential backoff: min(2^attempts, 30s) + jitter
    final baseSeconds = math.min(
      math.pow(2, _reconnectAttempts).toInt(),
      _maxReconnectDelay.inSeconds,
    );
    final jitterMs = math.Random().nextInt(800);
    final delay = Duration(seconds: baseSeconds, milliseconds: jitterMs);

    debugPrint(
      '[RemoteWebSocketClient] Reconnecting in ${delay.inSeconds}s (attempt $_reconnectAttempts)...',
    );

    _reconnectTimer = Timer(delay, () {
      if (!_isDisposed && !_isConnected) {
        connect();
      }
    });
  }

  /// Gracefully closes connection without scheduling reconnect.
  Future<void> disconnect() async {
    _reconnectTimer?.cancel();
    _heartbeatTimer?.cancel();
    _subscription?.cancel();
    _subscription = null;

    if (_channel != null) {
      try {
        await _channel!.sink.close(ws_status.normalClosure);
      } catch (_) {}
      _channel = null;
    }

    _isConnected = false;
    _reconnectAttempts = 0;
    onStateChanged(false, null);
  }

  /// Disposes client completely.
  void dispose() {
    _isDisposed = true;
    disconnect();
  }
}
