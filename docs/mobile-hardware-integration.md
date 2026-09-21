# 📱 Mobile Hardware & Remote Infrastructure Integration Guide (`mobile-hardware-integration.md`)

> **Production Implementation Guide for Deferred Hardware & Remote Systems in Jahat Mobile (`apps/jahat_app`)**  
> **Status:** Reference & Migration Blueprint  
> **Target Platforms:** Android (API 24+) & iOS (iOS 14+)  
> **Baseline Commit Baseline:** `apps/jahat_app` (Flutter 3.27+ / Dart 3.6+, Riverpod 2.6+, Dio 5.2+, Sqflite 2.3+)

---

## Executive Summary & Transition Triggers

To maintain rapid development velocity and ensure seamless CI/CD test passes across desktop (Windows/macOS/Linux) and headless web runners, three hardware-dependent and backend-gated subsystems were deliberately deferred with clean abstractions.

```text
skipped: [native microphone hardware recording, remote WebSocket server connection, Lottie pet animations]
→ add when: [testing on physical Android/iOS target, backend WebSocket gateway deployed, design team exports Lottie JSON assets]
```

### Transition Roadmap & Status Matrix

| Component | Current State | Target State | Transition Trigger | Est. Complexity | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Native Mic Recording** | Mock waveform arrays & metadata generation in `ChatMessage` / canvas preview | OS-level PCM capture, AAC-LC/Opus hardware encoder, presigned S3 upload | Testing on physical Android / iOS target device | Medium | Deferred (Ready for Hookup) |
| **Remote WebSocket Gateway** | Local reactive broadcast StreamControllers in `ChatRealtimeService` | Bidirectional WSS channel, Auth handshake, Ping/Pong heartbeat, Backoff retry | Backend WebSocket gateway service deployed (`wss://...`) | High | Deferred (Architecture Ready) |
| **Lottie Pet Companion** | Procedural Flutter canvas vectors & animated icon stacks in `PetSanctuaryPage` | Lottie vector json compositions bound to `PetMood` and `PetEvolutionStage` | Design team exports final production JSON assets | Low-Medium | Deferred (Drop-in Ready) |

---

```mermaid
graph TD
    subgraph Current_Simulation_State [Current Simulated Environment]
        A1[Mock Waveform Generator] -->|ChatMessage.voice| D1[(Local SQLite ChatDao)]
        A2[ChatRealtimeService Mock Controller] -->|Broadcast Streams| D1
        A3[Custom Canvas Pet Painter] -->|PetSanctuaryPage UI| D2[Procedural Render]
    end

    subgraph Production_Hardware_State [Target Production Integration]
        B1[Hardware Mic: record / audio_waveforms] -->|AAC-LC .m4a| B1Upload[Presigned S3 Upload via MediaApi]
        B1Upload -->|mediaUrl + AudioWaveform| B2WS[WebSocket Gateway Endpoint]
        B2WS -->|WSS Binary / JSON Frame| B2Client[web_socket_channel / Backoff Client]
        B2Client -->|Auto-Ingest & Cache| D1
        B3Lottie[Lottie Player / Controller Cache] -->|PetMood & Stage Binding| B3Assets[assets/animations/pet/*]
        B3Lottie -.->|Fallback on error| A3
    end

    style Current_Simulation_State fill:#f8f9fa,stroke:#6c757d,stroke-width:1px
    style Production_Hardware_State fill:#e8f4fd,stroke:#0d6efd,stroke-width:2px
```

---

## 1. Native Microphone Hardware Recording

### 1.1. Current State vs. Deferred Rationale
* **Reason Skipped:** Desktop and headless CI simulation environments lack physical mobile microphone chips, noise-canceling hardware arrays, and native OS permission runtime dialogs. Running hardware audio calls in desktop/web tests triggers missing plugin exceptions (`MissingPluginException` or `UnimplementedError`).
* **Current State:** `ChatMessage` accepts simulated voice payload (`MessageType.voice`, `audioDurationSec`, `waveformSamples`), while `VoiceRecorderWidget` provides interactive waveform animation scaffolding.
* **Add When:** Testing on a physical Android or iOS target device with working audio inputs.

---

### 1.2. Audio Engineering Specifications

To ensure optimal voice intelligibility, minimal payload size, and real-time upload performance over 3G/4G/5G networks in Persian educational voice interactions, the recording pipeline must adhere to the following specifications:

| Parameter | Recommended Voice Standard | High-Fidelity Voice Note | Rationale |
| :--- | :--- | :--- | :--- |
| **Codec** | **AAC-LC** (Advanced Audio Coding - Low Complexity) | **Opus** | Native hardware decoder support on 100% of iOS and Android devices without external FFMPEG binary. |
| **Container** | **MPEG-4 Audio (`.m4a`)** | **Ogg (`.ogg`)** | Standard container for AAC-LC; supported natively by Apple Safari, Android MediaCodec, and web browsers. |
| **Sampling Rate** | **16,000 Hz (16 kHz)** | **44,100 Hz (44.1 kHz)** | 16 kHz matches OpenAI Whisper and speech-to-text models; 44.1 kHz provides CD-like clarity. |
| **Channel Count** | **1 (Mono)** | 1 (Mono) | Voice recordings do not benefit from stereo; mono cuts file size and upload latency by 50%. |
| **Bitrate** | **32 kbps to 48 kbps** | **64 kbps** | Produces ~240 KB per 60 seconds of voice message; ideal for low-latency network transfer. |

---

### 1.3. Platform Permission & Manifest Configuration

#### Android Configuration
Add the required permissions to `android/app/src/main/AndroidManifest.xml`:

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="ir.arush.jahat">

    <!-- Audio recording permission -->
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    
    <!-- Audio routing & hardware configuration -->
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />

    <!-- Storage permissions: Only required for Android 9 (API <= 28) if writing to public storage.
         Android 10+ (API 29+) uses app-specific scoped storage cache (getTemporaryDirectory). -->
    <uses-permission 
        android:name="android.permission.WRITE_EXTERNAL_STORAGE" 
        android:maxSdkVersion="28" />

    <application
        android:label="جهت"
        android:icon="@mipmap/jahat_icon"
        android:requestLegacyExternalStorage="false">
        <!-- ... -->
    </application>
</manifest>
```

#### iOS Configuration
Add the microphone usage description to `ios/Runner/Info.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <!-- Bilingual Persian/English justification required for App Store App Review -->
    <key>NSMicrophoneUsageDescription</key>
    <string>جهت برای ضبط پیام‌های صوتی در چت و ارسال پرسش‌های درسی به میکروفون نیاز دارد. / Jahat requires microphone access to record voice notes and audio queries in chat.</string>
</dict>
</plist>
```

---

### 1.4. Package Recommendations

1. **Audio Recording:**
   * **Option A (Recommended for Chat Waveforms):** `audio_waveforms: ^2.0.1` (Already present in `apps/jahat_app/pubspec.yaml`). Provides simultaneous hardware recording and real-time visual waveform decibel extraction.
   * **Option B (Recommended for Headless/Background Tasks):** `record: ^5.2.0`. Clean, modern plugin maintained by the community with native web/desktop/mobile support.
2. **Audio Playback:**
   * `audioplayers: ^6.1.0` or `just_audio: ^0.9.40` for gapless voice message playback and seek control.
3. **Runtime Permissions:**
   * `permission_handler: ^11.4.0` for explicit OS permission flows before invoking recorder hardware.

---

### 1.5. Architecture & Data Flow

```text
[User Press & Hold Mic Button]
            │
            ▼
[Permission Check via permission_handler]
            │
            ├──► Denied ──► [Show SnackBar / Open App Settings]
            │
            ▼ Granted
[RecorderController.record()]
            │
            ├──► Hardware Capture: Mono 16kHz/44.1kHz AAC-LC
            ├──► Stream decibel levels into Waveform List
            │
[User Releases Button / Tap Send]
            │
            ▼
[RecorderController.stop()] ──► Local temp file: cache/recording_xxx.m4a
            │
            ▼
[MediaApi.getUploadUrl(filename, 'audio/m4a')] ──► Backend Presigned S3 URL
            │
            ▼
[MediaApi.uploadBytesToPresignedUrl(uploadUrl, bytes)] ──► Vercel Blob / S3
            │
            ▼
[ChatMessage Creation]
  id: uuid
  type: MessageType.voice
  mediaUrl: s3_public_url
  audioDurationSec: calculated_duration
  waveformSamples: normalized_samples (0.0 to 1.0)
            │
            ▼
[ChatDao.saveMessage() & ChatRealtimeService.sendMessage()]
```

---

### 1.6. Production Implementation Code

#### Step 1: Hardware Recording Controller (`lib/services/audio/hardware_audio_recorder.dart`)

```dart
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/foundation.dart';
import 'package:audio_waveforms/audio_waveforms.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';

class AudioRecordResult {
  final String localPath;
  final int durationSeconds;
  final List<double> normalizedWaveform;
  final int fileSizeBytes;

  const AudioRecordResult({
    required this.localPath,
    required this.durationSeconds,
    required this.normalizedWaveform,
    required this.fileSizeBytes,
  });
}

class HardwareAudioRecorder {
  late final RecorderController _recorder;
  bool _isInitialized = false;
  DateTime? _recordingStartTime;

  HardwareAudioRecorder() {
    _recorder = RecorderController()
      ..androidEncoder = AndroidEncoder.aacLc
      ..androidOutputFormat = AndroidOutputFormat.mpeg4
      ..iosEncoder = IosEncoder.kAudioFormatMPEG4AAC
      ..sampleRate = 44100
      ..bitRate = 48000;
  }

  RecorderController get controller => _recorder;

  Future<bool> checkAndRequestPermission() async {
    final status = await Permission.microphone.status;
    if (status.isGranted) return true;
    
    final result = await Permission.microphone.request();
    return result.isGranted;
  }

  Future<void> startRecording() async {
    final hasPermission = await checkAndRequestPermission();
    if (!hasPermission) {
      throw const SocketException('Microphone permission denied by user');
    }

    final tempDir = await getTemporaryDirectory();
    final timestamp = DateTime.now().millisecondsSinceEpoch;
    final filePath = '${tempDir.path}/voice_note_$timestamp.m4a';

    _recordingStartTime = DateTime.now();
    await _recorder.record(path: filePath);
    _isInitialized = true;
  }

  Future<AudioRecordResult?> stopRecording() async {
    if (!_isInitialized) return null;

    final recordedPath = await _recorder.stop();
    _isInitialized = false;

    if (recordedPath == null) return null;

    final file = File(recordedPath);
    if (!await file.exists()) return null;

    final durationSec = _recordingStartTime != null
        ? DateTime.now().difference(_recordingStartTime!).inSeconds
        : 0;

    final fileBytes = await file.length();
    final rawWaveform = _recorder.waveData;

    // Normalize waveform to 30 fixed float samples (0.0 to 1.0) for ChatMessage model
    final normalized = _normalizeSamples(rawWaveform, 30);

    return AudioRecordResult(
      localPath: recordedPath,
      durationSeconds: durationSec < 1 ? 1 : durationSec,
      normalizedWaveform: normalized,
      fileSizeBytes: fileBytes,
    );
  }

  Future<void> cancelRecording() async {
    if (_isInitialized) {
      final path = await _recorder.stop();
      _isInitialized = false;
      if (path != null) {
        final file = File(path);
        if (await file.exists()) {
          await file.delete();
        }
      }
    }
  }

  List<double> _normalizeSamples(List<double> raw, int targetCount) {
    if (raw.isEmpty) {
      return List.filled(targetCount, 0.2);
    }
    final List<double> result = [];
    final step = raw.length / targetCount;
    for (int i = 0; i < targetCount; i++) {
      final index = (i * step).floor().clamp(0, raw.length - 1);
      final val = (raw[index] / 100.0).clamp(0.05, 1.0);
      result.add(val);
    }
    return result;
  }

  void dispose() {
    _recorder.dispose();
  }
}
```

#### Step 2: Uploading & Constructing Voice `ChatMessage`

```dart
import 'dart:io';
import 'package:uuid/uuid.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/services/api/media_api.dart';
import 'package:jahat/services/chat_realtime_service.dart';

Future<ChatMessage?> uploadAndSendVoiceNote({
  required AudioRecordResult recording,
  required String roomId,
  required String currentUserId,
  required String currentUserName,
  required MediaApi mediaApi,
  required ChatRealtimeService realtimeService,
}) async {
  final file = File(recording.localPath);
  final fileBytes = await file.readAsBytes();
  final filename = 'voice_${DateTime.now().millisecondsSinceEpoch}.m4a';

  // 1. Request presigned upload URL from Jahat core API
  final uploadMeta = await mediaApi.getUploadUrl(
    filename: filename,
    contentType: 'audio/m4a',
    folder: 'chat_audio/$roomId',
    isPublic: true,
  );

  final uploadUrl = uploadMeta['uploadUrl'] as String;
  final publicMediaUrl = uploadMeta['publicUrl'] as String? ?? uploadUrl.split('?').first;

  // 2. Direct binary PUT upload to S3/Blob storage
  final success = await mediaApi.uploadBytesToPresignedUrl(
    uploadUrl: uploadUrl,
    fileBytes: fileBytes,
    contentType: 'audio/m4a',
  );

  if (!success) {
    throw Exception('Failed to upload audio payload to storage provider');
  }

  // 3. Construct ChatMessage conforming to apps/jahat_app models
  final message = ChatMessage(
    id: const Uuid().v4(),
    roomId: roomId,
    senderId: currentUserId,
    senderName: currentUserName,
    isFromMe: true,
    type: MessageType.voice,
    content: 'پیام صوتی',
    mediaUrl: publicMediaUrl,
    fileName: filename,
    fileSizeBytes: recording.fileSizeBytes,
    audioDurationSec: recording.durationSeconds,
    waveformSamples: recording.normalizedWaveform,
    status: MessageDeliveryStatus.sent,
    createdAt: DateTime.now(),
  );

  // 4. Save to local SQLite DAO and broadcast
  await realtimeService.ingestIncomingMessage(message);

  return message;
}
```

---

### 1.7. Step-by-Step Migration Checklist: Native Microphone

- [ ] Add `permission_handler: ^11.4.0` to `apps/jahat_app/pubspec.yaml` (or verify `audio_waveforms: ^2.0.1` permission helper).
- [ ] Add `android.permission.RECORD_AUDIO` to `apps/jahat_app/android/app/src/main/AndroidManifest.xml`.
- [ ] Add `NSMicrophoneUsageDescription` bilingual string to `apps/jahat_app/ios/Runner/Info.plist`.
- [ ] Replace mock voice note simulation in `apps/jahat_app/lib/pages/agent/chat.dart` (`_handleRecordingComplete`) with `HardwareAudioRecorder`.
- [ ] Test recording lifecycle: pause, cancel on swipe, lock-to-record, background interruption (incoming phone call).
- [ ] Verify audio payload playback using `audioplayers` on physical Samsung/Xiaomi (Android) and iPhone (iOS).

---

## 2. Remote WebSocket Server Connection

### 2.1. Current State vs. Deferred Rationale
* **Reason Skipped:** The production backend WebSocket gateway server (`wss://api.jahat.ir/ws/chat`) has not yet been provisioned in the hosting infrastructure.
* **Current State:** The client uses `ChatRealtimeService` (`apps/jahat_app/lib/services/chat_realtime_service.dart`), which utilizes local broadcast `StreamController` instances for `onMessage`, `onTyping`, `onReceipt`, and `onConnectionChange`. It writes directly to `ChatDao` SQLite for offline-first caching.
* **Add When:** Backend WebSocket gateway deployed and reachable over TLS/WSS.

---

### 2.2. Protocol & Handshake Specifications

```text
Client (Flutter)                                    Gateway Server (WSS)
      │                                                      │
      │── 1. HTTP Upgrade: wss://.../ws/chat?token=<JWT> ───►│
      │   (or STOMP CONNECT / connection_init)               │
      │◄─ 2. 101 Switching Protocols & ACK ──────────────────│
      │                                                      │
      │── 3. {"type": "chat.subscribe", "roomId": "..."} ───►│
      │◄─ 4. {"type": "chat.subscribed", "status": "ok"} ────│
      │                                                      │
      │── 5. Client Ping [Every 30s] ────────────────────────►│
      │◄─ 6. Server Pong ────────────────────────────────────│
      │                                                      │
      │◄─ 7. Inbound Event: {"type": "chat.message", ...} ───│
      │── 8. Delivery ACK: {"type": "chat.receipt", ...} ────►│
```

1. **Handshake & Auth:**
   * Transport: Secure WebSocket (`wss://`).
   * Authentication: Pass short-lived Bearer JWT via query param `wss://api.jahat.ir/ws/chat?token=<token>&v=1` (since browser and standard mobile WS clients cannot inject custom headers during the initial HTTP upgrade handshake) or via first-frame `{"type": "auth", "token": "<token>"}`.
2. **Event Types & JSON Schemas:**

| Wire Event Name | Direction | Payload Schema | Action in App |
| :--- | :--- | :--- | :--- |
| `chat.message` | Inbound / Outbound | `{ id, roomId, senderId, senderName, content, type, mediaUrl, audioDurationSec, waveformSamples, createdAt }` | Ingest via `ChatDao.saveMessage()`, stream to UI |
| `chat.typing` | Inbound / Outbound | `{ roomId, userId, userName, isTyping, timestamp }` | Emit to `ChatRealtimeService.onTyping` |
| `chat.receipt` | Inbound / Outbound | `{ messageId, roomId, status: "DELIVERED" \| "READ", timestamp }` | Update `ChatDao.updateMessageStatus()`, emit to `onReceipt` |
| `presence.update` | Inbound | `{ userId, status: "ONLINE" \| "OFFLINE", lastSeen }` | Update active user presence indicator |
| `ping` / `pong` | Bidirectional | `{ "type": "ping", "ts": 1718000000 }` | Reset watchdog timer; keep NAT tunnels alive |

---

### 2.3. Resilience & Reconnection Algorithm

Mobile network interfaces switch frequently between Wi-Fi and cellular networks, pass through tunnels, or suspend background sockets. The remote client must implement an **Exponential Backoff with Jitter** reconnection strategy:

$$\text{Delay}_n = \min\left(\text{InitialDelay} \times \text{Multiplier}^n + \text{RandomJitter}, \text{MaxDelay}\right)$$

* **Initial Delay:** `1.0` second.
* **Multiplier:** `2.0`.
* **Max Delay:** `30.0` seconds.
* **Jitter:** $\pm 20\%$ randomized delay to avoid thundering herd on server restarts.
* **Heartbeat Watchdog:** Send `ping` every 30 seconds; if no `pong` or frame received within 10 seconds, forcefully terminate socket and trigger reconnection.

---

### 2.4. Production Implementation Code

#### Step 1: WebSocket Transport Wrapper (`lib/services/chat/remote_websocket_channel.dart`)

```dart
import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:web_socket_channel/web_socket_channel.dart';
import 'package:web_socket_channel/status.dart' as ws_status;

typedef RawEventHandler = void Function(Map<String, dynamic> event);
typedef ConnectionStateChangeHandler = void Function(bool isConnected, String? error);

class RemoteWebSocketClient {
  final String baseWsUrl;
  final Future<String?> Function() tokenProvider;
  final RawEventHandler onEventReceived;
  final ConnectionStateChangeHandler onStateChanged;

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
  });

  Future<void> connect() async {
    if (_isDisposed || _isConnected) return;

    _reconnectTimer?.cancel();
    final token = await tokenProvider();
    if (token == null) {
      onStateChanged(false, 'Missing authentication token');
      return;
    }

    try {
      final uri = Uri.parse('$baseWsUrl?token=${Uri.encodeComponent(token)}');
      _channel = WebSocketChannel.connect(uri);
      await _channel!.ready;

      _isConnected = true;
      _reconnectAttempts = 0;
      onStateChanged(true, null);

      _startHeartbeat();

      _subscription = _channel!.stream.listen(
        (data) {
          _handleIncomingData(data);
        },
        onError: (error) {
          debugPrint('WebSocket stream error: $error');
          _handleDisconnect(error.toString());
        },
        onDone: () {
          debugPrint('WebSocket connection closed by server');
          _handleDisconnect('Connection closed');
        },
        cancelOnError: true,
      );
    } catch (e) {
      debugPrint('WebSocket connection failed: $e');
      _handleDisconnect(e.toString());
    }
  }

  void _handleIncomingData(dynamic raw) {
    try {
      final text = raw is String ? raw : utf8.decode(raw as List<int>);
      final decoded = jsonDecode(text);
      if (decoded is Map<String, dynamic>) {
        // Intercept ping/pong frames
        if (decoded['type'] == 'pong') {
          return;
        }
        onEventReceived(decoded);
      }
    } catch (e) {
      debugPrint('Failed to decode WS message: $e');
    }
  }

  void _startHeartbeat() {
    _heartbeatTimer?.cancel();
    _heartbeatTimer = Timer.periodic(_pingInterval, (_) {
      if (_isConnected && _channel != null) {
        send({'type': 'ping', 'timestamp': DateTime.now().millisecondsSinceEpoch});
      }
    });
  }

  void send(Map<String, dynamic> payload) {
    if (!_isConnected || _channel == null) {
      debugPrint('Cannot send payload: WebSocket disconnected');
      return;
    }
    try {
      _channel!.sink.add(jsonEncode(payload));
    } catch (e) {
      debugPrint('Error sending WS payload: $e');
    }
  }

  void _handleDisconnect(String reason) {
    _isConnected = false;
    _heartbeatTimer?.cancel();
    _subscription?.cancel();
    _channel = null;
    onStateChanged(false, reason);

    if (!_isDisposed) {
      _scheduleReconnect();
    }
  }

  void _scheduleReconnect() {
    _reconnectTimer?.cancel();
    _reconnectAttempts++;

    // Exponential backoff: 1s, 2s, 4s, 8s, 16s, up to 30s + jitter
    final baseDelayMs = min(1000 * pow(2, _reconnectAttempts - 1).toInt(), _maxReconnectDelay.inMilliseconds);
    final jitterMs = (Random().nextDouble() * 500).toInt();
    final delay = Duration(milliseconds: baseDelayMs + jitterMs);

    debugPrint('Reconnecting WebSocket in ${delay.inSeconds}s (attempt $_reconnectAttempts)');
    _reconnectTimer = Timer(delay, () => connect());
  }

  void disconnect() {
    _isDisposed = true;
    _heartbeatTimer?.cancel();
    _reconnectTimer?.cancel();
    _subscription?.cancel();
    _channel?.sink.close(ws_status.normalClosure);
    _isConnected = false;
    onStateChanged(false, 'Disconnected by user');
  }
}
```

#### Step 2: Integrating Remote Socket into `ChatRealtimeService`

In `apps/jahat_app/lib/services/chat_realtime_service.dart`, connect `RemoteWebSocketClient` directly to `handleRawEvent()`:

```dart
// Inside ChatRealtimeService:
RemoteWebSocketClient? _wsClient;

@override
Future<void> connect({String? endpoint, String? authToken, String? userId}) async {
  _updateState(ChatConnectionState.connecting);

  final wsUrl = endpoint ?? Env.get('WS_CHAT_URL', defaultValue: 'wss://api.jahat.ir/ws/chat');

  _wsClient = RemoteWebSocketClient(
    baseWsUrl: wsUrl,
    tokenProvider: () async => authToken ?? await AuthService.getToken(),
    onEventReceived: (event) async {
      // Ingest remote event into existing local SQLite ChatDao and notify broadcast streams
      await handleRawEvent(event);
    },
    onStateChanged: (connected, error) {
      if (connected) {
        _updateState(ChatConnectionState.connected);
        // Resubscribe to active chat rooms
        for (final roomId in _subscribedRooms) {
          _wsClient?.send({'type': 'chat.subscribe', 'roomId': roomId});
        }
      } else {
        _updateState(ChatConnectionState.reconnecting);
      }
    },
  );

  await _wsClient!.connect();
}
```

---

### 2.5. Step-by-Step Migration Checklist: WebSocket Connection

- [ ] Add `web_socket_channel: ^3.0.1` to `apps/jahat_app/pubspec.yaml`.
- [ ] Define `WS_CHAT_URL=wss://api.jahat.ir/ws/chat` in `.env` and `apps/jahat_app/lib/utils/env.dart`.
- [ ] Connect `RemoteWebSocketClient` to `ChatRealtimeService.connect()`.
- [ ] Implement network status listener (`connectivity_plus`) to trigger immediate reconnection when mobile switches from Cellular to Wi-Fi.
- [ ] Ensure offline message queue in `ChatDao`: outgoing messages sent while offline are stored as `status: PENDING` and dispatched immediately upon socket reconnection.
- [ ] Verify message deduplication by checking message `id` against `ChatDao` primary key before UI insertion.

---

## 3. Lottie Pet Animations (جهت‌یار Companion)

### 3.1. Current State vs. Deferred Rationale
* **Reason Skipped:** The graphic design team has not yet completed the final vector keyframe exports in After Effects (Bodymovin / Lottie JSON format).
* **Current State:** `PetSanctuaryPage` (`apps/jahat_app/lib/pages/gamification/pet_sanctuary_page.dart`) renders procedural animations using Flutter `CustomPainter`, `AnimatedBuilder`, `Tween<double>`, and layered vector containers (`_buildStageBody`).
* **Add When:** Production Lottie JSON vector assets are finalized and exported.

---

### 3.2. Asset Hierarchy & Packaging Guidelines

```text
apps/jahat_app/assets/animations/pet/
├── egg/
│   ├── idle.json           # Floating glow & subtle wobble
│   └── hatching.json       # Shell crack transition animation
├── infant/
│   ├── idle.json           # Gentle breathing and blinking
│   ├── happy.json          # Joyful hop with sparkle particles
│   ├── sleepy.json         # Snoring Zzz bubbles
│   ├── hungry.json         # Tummy-rubbing waiting state
│   └── studying.json       # Reading with small glasses
├── teen/
│   ├── idle.json           # Confident stance with floating pencil
│   ├── happy.json          # High-energy victory spin
│   ├── sleepy.json         # Head nodding off
│   ├── hungry.json         # Thought bubble of food
│   └── studying.json       # Writing on notebook with speed lines
├── master/
│   ├── idle.json           # Floating aura with scholar hat
│   ├── happy.json          # Aura explosion with gold fireworks
│   ├── sleepy.json         # Meditative levitation sleep
│   ├── hungry.json         # Demanding energy crystal
│   └── studying.json       # Summoning floating knowledge orbs
└── transitions/
    ├── evolve_celebration.json # Fullscreen particle explosion
    └── level_up_badge.json     # Shimmering crest animation
```

#### Pubspec Declaration (`apps/jahat_app/pubspec.yaml`):

```yaml
flutter:
  assets:
    - .env
    - assets/images/
    - assets/animations/pet/egg/
    - assets/animations/pet/infant/
    - assets/animations/pet/teen/
    - assets/animations/pet/master/
    - assets/animations/pet/transitions/
```

* **Asset Optimization Criteria:**
  - Maximum JSON payload per animation: $\le 150\text{ KB}$ (minify raw JSON; omit unused Bodymovin hidden layers).
  - Framerate: 60 FPS standard.
  - Image Assets: 100% pure vector paths (no embedded base64 raster PNGs).

---

### 3.3. State Machine Binding: `PetMood` & `PetEvolutionStage`

The application uses `PetProvider` (`apps/jahat_app/lib/provider/pet_provider.dart`), which exposes `PetModel`:

```dart
enum PetEvolutionStage { egg, infant, teen, master }
enum PetMood { happy, sleepy, hungry, studying }
```

#### Mapping Matrix

| `PetEvolutionStage` | `PetMood` | Target Asset Path | Controller Mode |
| :--- | :--- | :--- | :--- |
| `egg` | *Any* | `assets/animations/pet/egg/idle.json` | Infinite Loop |
| `infant` | `happy` | `assets/animations/pet/infant/happy.json` | 1-shot (3s) then return to `idle.json` |
| `infant` | `sleepy` | `assets/animations/pet/infant/sleepy.json` | Infinite Loop (Slow 0.8x) |
| `infant` | `hungry` | `assets/animations/pet/infant/hungry.json` | Infinite Loop |
| `infant` | `studying` | `assets/animations/pet/infant/studying.json` | Infinite Loop |
| `teen` / `master` | *Mapped accordingly* | `assets/animations/pet/{stage}/{mood}.json` | As specified |

---

### 3.4. Production Implementation Code

#### Step 1: Lottie Companion Widget with Procedural Fallback (`lib/widgets/gamification/pet_lottie_view.dart`)

```dart
import 'package:flutter/material.dart';
import 'package:lottie/lottie.dart';
import 'package:jahat/models/gamification/pet_model.dart';

class PetLottieView extends StatefulWidget {
  final PetModel pet;
  final double size;
  final VoidCallback? onTap;
  final Widget Function(BuildContext context)? fallbackBuilder;

  const PetLottieView({
    super.key,
    required this.pet,
    this.size = 190.0,
    this.onTap,
    this.fallbackBuilder,
  });

  @override
  State<PetLottieView> createState() => _PetLottieViewState();
}

class _PetLottieViewState extends State<PetLottieView> with TickerProviderStateMixin {
  late final AnimationController _lottieController;
  bool _hasAssetError = false;

  @override
  void initState() {
    super.initState();
    _lottieController = AnimationController(vsync: this);
  }

  @override
  void didUpdateWidget(covariant PetLottieView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.pet.mood != widget.pet.mood || oldWidget.pet.stage != widget.pet.stage) {
      _hasAssetError = false;
      _lottieController.reset();
    }
  }

  @override
  void dispose() {
    _lottieController.dispose();
    super.dispose();
  }

  String _resolveAssetPath(PetEvolutionStage stage, PetMood mood) {
    final stageFolder = stage.value.toLowerCase(); // egg, infant, teen, master
    if (stage == PetEvolutionStage.egg) {
      return 'assets/animations/pet/egg/idle.json';
    }

    final moodFile = switch (mood) {
      PetMood.happy => 'happy.json',
      PetMood.sleepy => 'sleepy.json',
      PetMood.hungry => 'hungry.json',
      PetMood.studying => 'studying.json',
    };

    return 'assets/animations/pet/$stageFolder/$moodFile';
  }

  @override
  Widget build(BuildContext context) {
    if (_hasAssetError && widget.fallbackBuilder != null) {
      return widget.fallbackBuilder!(context);
    }

    final assetPath = _resolveAssetPath(widget.pet.stage, widget.pet.mood);

    return GestureDetector(
      onTap: widget.onTap,
      child: SizedBox(
        width: widget.size,
        height: widget.size,
        child: Lottie.asset(
          assetPath,
          controller: _lottieController,
          fit: BoxFit.contain,
          onLoaded: (composition) {
            _lottieController
              ..duration = composition.duration
              ..repeat();
          },
          errorBuilder: (context, error, stackTrace) {
            debugPrint('Lottie asset missing [$assetPath], engaging procedural fallback: $error');
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) setState(() => _hasAssetError = true);
            });
            return widget.fallbackBuilder != null
                ? widget.fallbackBuilder!(context)
                : const Center(child: Icon(Icons.pets_rounded, size: 64));
          },
        ),
      ),
    );
  }
}
```

#### Step 2: Drop-in Replacement in `PetSanctuaryPage`

Replace `_buildPetAvatar` in `apps/jahat_app/lib/pages/gamification/pet_sanctuary_page.dart`:

```dart
Widget _buildPetAvatar(PetModel pet, bool isDark) {
  final skinColor = _getSkinColor(pet.equippedSkin);

  return PetLottieView(
    pet: pet,
    size: 210,
    onTap: () {
      HapticFeedback.lightImpact();
      ref.read(petProvider.notifier).interact(newMood: PetMood.happy, bonusXp: 10);
      setState(() {
        _dialogueText = 'ایول! بزن بریم مرحله بعدی رو با هم تموم کنیم!';
      });
    },
    // Graceful fallback to existing custom canvas procedural body
    fallbackBuilder: (context) => _buildLegacyProceduralBody(pet, skinColor, isDark),
  );
}
```

---

### 3.5. Step-by-Step Migration Checklist: Lottie Animations

- [ ] Add `lottie: ^3.1.0` to `apps/jahat_app/pubspec.yaml`.
- [ ] Create folder structure `assets/animations/pet/{egg,infant,teen,master}/` and register in `pubspec.yaml`.
- [ ] Place exported JSON files into respective stage and mood directories.
- [ ] Verify rendering on high-DPI iOS Retina and low-end Android (Mali/Adreno GPU) at sustained 60 FPS.
- [ ] Confirm that `errorBuilder` gracefully triggers the fallback canvas vector painter if an asset path is unavailable.

---

## 4. End-to-End Verification & Validation Plan

When the transition triggers are met, execute the following test protocol on physical devices:

```text
[Device Test Matrix]
├── Samsung Galaxy A-series (Android 11, Mid-range Exynos)
├── Xiaomi Redmi Note (Android 13, MIUI/HyperOS background killer)
└── iPhone 13/15 (iOS 17+, Strict Apple AudioSession & Permissions)
```

1. **Audio Hardware Test:**
   * Record 10s voice note $\rightarrow$ verify waveform rendered $\rightarrow$ upload to S3 presigned URL $\rightarrow$ verify playback duration matches within $\pm 0.2\text{s}$.
   * Trigger phone call during active recording $\rightarrow$ verify audio session cleanly suspends and resumes without memory leaks.
2. **WebSocket Gateway Test:**
   * Connect to WSS $\rightarrow$ send message $\rightarrow$ verify peer receives within $\le 100\text{ ms}$.
   * Turn on Airplane mode for 15s $\rightarrow$ turn off $\rightarrow$ verify client reconnects via exponential backoff and synchronizes unread messages.
3. **Lottie Performance Profile:**
   * Open Flutter DevTools Performance overlay $\rightarrow$ verify raster thread stays below $16.6\text{ ms}$ budget per frame during pet interaction and evolution transitions.

---

## 5. Architectural Footnote

```text
ponytail: [hardware voice capture, remote WSS, Lottie vectors]
ceiling: [desktop simulation, local StreamController, procedural canvas]
upgrade path: [record / audio_waveforms, web_socket_channel, lottie: ^3.1.0]
```
