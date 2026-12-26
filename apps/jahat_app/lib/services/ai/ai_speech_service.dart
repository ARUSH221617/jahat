import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_soloud/flutter_soloud.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/utils/env.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

/// Current playback state of Text-To-Speech engine.
enum TtsPlaybackState { idle, synthesizing, playing, paused, error }

/// Current recognition state of Speech-To-Text engine.
enum SttRecognitionState { idle, listening, processing, error }

/// Configuration for TTS and STT providers, models, and endpoints.
class AiSpeechConfig {
  final String ttsProvider; // '9router' | 'openai'
  final String ttsApiUrl;
  final String ttsApiKey;
  final String defaultTtsModel;

  final String sttProvider; // '9router' | 'openai'
  final String sttApiUrl;
  final String sttApiKey;
  final String defaultSttModel;

  const AiSpeechConfig({
    this.ttsProvider = '9router',
    this.ttsApiUrl = 'http://localhost:20128/v1/audio/speech',
    this.ttsApiKey = '',
    this.defaultTtsModel = 'edge-tts/fa-IR-DilaraNeural',
    this.sttProvider = '9router',
    this.sttApiUrl = 'http://localhost:20128/v1/audio/transcriptions',
    this.sttApiKey = '',
    this.defaultSttModel = 'gemini/gemini-2.5-flash-lite',
  });

  factory AiSpeechConfig.fromEnv() {
    final ninerouterUrl = Env.get(
      'NINEROUTER_URL',
      defaultValue: 'http://localhost:20128',
    );
    final ninerouterKey = Env.get('NINEROUTER_KEY');

    final ttsProvider = Env.get('TTS_PROVIDER', defaultValue: '9router');
    final ttsUrl = Env.get(
      'TTS_API_URL',
      defaultValue: '$ninerouterUrl/v1/audio/speech',
    );
    final ttsKey = Env.get('TTS_API_KEY', defaultValue: ninerouterKey);
    final ttsModel = Env.get(
      'TTS_MODEL',
      defaultValue: 'edge-tts/fa-IR-DilaraNeural',
    );

    final sttProvider = Env.get('STT_PROVIDER', defaultValue: '9router');
    final sttUrl = Env.get(
      'STT_API_URL',
      defaultValue: '$ninerouterUrl/v1/audio/transcriptions',
    );
    final sttKey = Env.get('STT_API_KEY', defaultValue: ninerouterKey);
    final sttModel = Env.get(
      'STT_MODEL',
      defaultValue: 'gemini/gemini-2.5-flash-lite',
    );

    return AiSpeechConfig(
      ttsProvider: ttsProvider,
      ttsApiUrl: ttsUrl,
      ttsApiKey: ttsKey,
      defaultTtsModel: ttsModel,
      sttProvider: sttProvider,
      sttApiUrl: sttUrl,
      sttApiKey: sttKey,
      defaultSttModel: sttModel,
    );
  }
}

/// AI Text-To-Speech service supporting 9Router & OpenAI providers with real audio playback.
class TtsService {
  final AiApi _aiApi;
  final AiSpeechConfig _config;
  final Dio _dio;
  final ValueNotifier<TtsPlaybackState> _state = ValueNotifier(
    TtsPlaybackState.idle,
  );

  AudioSource? _currentSource;
  SoundHandle? _currentHandle;
  Timer? _playbackTimer;
  String? _currentAudioPath;
  bool _isDisposed = false;

  TtsService(this._aiApi, {AiSpeechConfig? config, Dio? dio})
    : _config = config ?? AiSpeechConfig.fromEnv(),
      _dio = dio ?? createAppDio();

  ValueListenable<TtsPlaybackState> get state => _state;

  static Future<bool> ensureAudioInitialized() async {
    if (kIsWeb) return false;
    if (Platform.environment.containsKey('FLUTTER_TEST')) return false;
    try {
      if (SoLoud.instance.isInitialized) return true;
      await SoLoud.instance.init();
      return SoLoud.instance.isInitialized;
    } catch (e) {
      debugPrint('[TtsService] Audio engine init notice: $e');
      return false;
    }
  }

  /// Synthesizes speech audio bytes from text without direct playback.
  Future<Uint8List?> synthesize(TtsRequest request) async {
    if (_isDisposed) return null;
    _state.value = TtsPlaybackState.synthesizing;
    try {
      final model = request.model ?? _config.defaultTtsModel;
      final headers = <String, String>{
        'Content-Type': 'application/json',
        if (_config.ttsApiKey.isNotEmpty)
          'Authorization': 'Bearer ${_config.ttsApiKey}',
      };

      // Both 9Router and OpenAI support POST /v1/audio/speech
      // 9Router model format = voice ID directly (e.g. edge-tts/fa-IR-DilaraNeural)
      // OpenAI model format = model name (tts-1) with voice parameter
      final data = <String, dynamic>{
        'model': model,
        'input': request.text,
        if (_config.ttsProvider == 'openai' && request.voice != null)
          'voice': request.voice,
      };

      final response = await _dio.post<List<int>>(
        _config.ttsApiUrl,
        data: data,
        options: Options(headers: headers, responseType: ResponseType.bytes),
      );

      final bytes = Uint8List.fromList(response.data ?? const []);
      if (!_isDisposed) _state.value = TtsPlaybackState.idle;
      return bytes;
    } catch (_) {
      // Fallback to central AiApi
      try {
        final fallback = await _aiApi.synthesizeSpeech(
          request.model == null
              ? request.copyWith(model: _config.defaultTtsModel)
              : request,
        );
        if (!_isDisposed) _state.value = TtsPlaybackState.idle;
        return fallback;
      } catch (_) {
        if (!_isDisposed) _state.value = TtsPlaybackState.error;
        return null;
      }
    }
  }

  /// Speaks text directly through the audio output.
  Future<void> speak(String text, {TtsRequest? options}) async {
    if (_isDisposed) return;
    await stop();

    final req = options ?? TtsRequest(text: text);
    final audioBytes = await synthesize(req);
    if (audioBytes == null || audioBytes.isEmpty) {
      if (!_isDisposed) _state.value = TtsPlaybackState.idle;
      return;
    }

    try {
      final isAudioEngineReady = await ensureAudioInitialized();
      if (isAudioEngineReady) {
        final tempDir = await getTemporaryDirectory();
        final audioFile = File(
          '${tempDir.path}/tts_${DateTime.now().microsecondsSinceEpoch}.mp3',
        );
        await audioFile.writeAsBytes(audioBytes, flush: true);
        _currentAudioPath = audioFile.path;

        final source = await SoLoud.instance.loadFile(audioFile.path);
        _currentSource = source;
        final handle = SoLoud.instance.play(source);
        _currentHandle = handle;
        if (!_isDisposed) _state.value = TtsPlaybackState.playing;

        final duration = SoLoud.instance.getLength(source);
        _playbackTimer?.cancel();
        _playbackTimer = Timer.periodic(const Duration(milliseconds: 100), (
          timer,
        ) {
          if (_isDisposed) {
            timer.cancel();
            return;
          }
          final h = _currentHandle;
          if (h == null ||
              !SoLoud.instance.isInitialized ||
              !SoLoud.instance.getIsValidVoiceHandle(h)) {
            timer.cancel();
            _onPlaybackCompleted();
            return;
          }
          if (_state.value == TtsPlaybackState.paused) return;

          final pos = SoLoud.instance.getPosition(h);
          if (duration > Duration.zero && pos >= duration) {
            timer.cancel();
            _onPlaybackCompleted();
          }
        });
      } else {
        // Fallback simulated playback for environments without native audio hardware (tests/headless)
        _startSimulatedPlayback(audioBytes.length);
      }
    } catch (e) {
      debugPrint('[TtsService] Playback launch error: $e');
      _startSimulatedPlayback(audioBytes.length);
    }
  }

  void _startSimulatedPlayback(int byteCount) {
    if (_isDisposed) return;
    _state.value = TtsPlaybackState.playing;
    final durationMs = ((byteCount / 16000) * 1000).round().clamp(300, 4000);
    _playbackTimer?.cancel();
    _playbackTimer = Timer(Duration(milliseconds: durationMs), () {
      if (!_isDisposed) {
        _onPlaybackCompleted();
      }
    });
  }

  void _onPlaybackCompleted() {
    _cleanupAudioResources();
    if (!_isDisposed) {
      _state.value = TtsPlaybackState.idle;
    }
  }

  void _cleanupAudioResources() {
    _playbackTimer?.cancel();
    _playbackTimer = null;

    final handle = _currentHandle;
    _currentHandle = null;

    final source = _currentSource;
    _currentSource = null;

    if (SoLoud.instance.isInitialized) {
      try {
        if (handle != null && SoLoud.instance.getIsValidVoiceHandle(handle)) {
          SoLoud.instance.stop(handle);
        }
        if (source != null) {
          SoLoud.instance.disposeSource(source);
        }
      } catch (_) {}
    }

    if (_currentAudioPath != null) {
      try {
        final f = File(_currentAudioPath!);
        if (f.existsSync()) {
          f.deleteSync();
        }
      } catch (_) {}
      _currentAudioPath = null;
    }
  }

  /// Pauses current audio speech.
  Future<void> pause() async {
    if (_isDisposed) return;
    if (_state.value == TtsPlaybackState.playing) {
      final handle = _currentHandle;
      if (handle != null &&
          SoLoud.instance.isInitialized &&
          SoLoud.instance.getIsValidVoiceHandle(handle)) {
        try {
          if (!SoLoud.instance.getPause(handle)) {
            SoLoud.instance.pauseSwitch(handle);
          }
        } catch (_) {}
      }
      _state.value = TtsPlaybackState.paused;
    }
  }

  /// Resumes paused audio speech.
  Future<void> resume() async {
    if (_isDisposed) return;
    if (_state.value == TtsPlaybackState.paused) {
      final handle = _currentHandle;
      if (handle != null &&
          SoLoud.instance.isInitialized &&
          SoLoud.instance.getIsValidVoiceHandle(handle)) {
        try {
          if (SoLoud.instance.getPause(handle)) {
            SoLoud.instance.pauseSwitch(handle);
          }
        } catch (_) {}
      }
      _state.value = TtsPlaybackState.playing;
    }
  }

  /// Stops current speech playback and resets state to idle.
  Future<void> stop() async {
    _cleanupAudioResources();
    if (!_isDisposed) {
      _state.value = TtsPlaybackState.idle;
    }
  }

  /// Disposes resources, stops playback, and safely disposes state notifier.
  Future<void> dispose() async {
    if (_isDisposed) return;
    _isDisposed = true;
    await stop();
    _state.dispose();
  }
}

/// AI Speech-To-Text service supporting 9Router & OpenAI providers with real hardware recording.
class SttService {
  final AiApi _aiApi;
  final AiSpeechConfig _config;
  final Dio _dio;
  AudioRecorder? _customRecorder;
  AudioRecorder get _recorder => _customRecorder ??= AudioRecorder();

  final ValueNotifier<SttRecognitionState> _state = ValueNotifier(
    SttRecognitionState.idle,
  );

  String? _activeRecordingPath;
  SttOptions? _activeOptions;
  bool _isDisposed = false;

  SttService(
    this._aiApi, {
    AiSpeechConfig? config,
    Dio? dio,
    AudioRecorder? recorder,
  }) : _config = config ?? AiSpeechConfig.fromEnv(),
       _dio = dio ?? createAppDio(),
       _customRecorder = recorder;

  ValueListenable<SttRecognitionState> get state => _state;

  /// Transcribes pre-recorded audio file from disk.
  Future<SttResult> transcribeFile(
    String filePath, {
    SttOptions options = const SttOptions(),
  }) async {
    if (_isDisposed) return const SttResult(text: '');
    _state.value = SttRecognitionState.processing;
    try {
      final model = options.model ?? _config.defaultSttModel;
      final headers = <String, String>{
        if (_config.sttApiKey.isNotEmpty)
          'Authorization': 'Bearer ${_config.sttApiKey}',
      };

      // Both 9Router and OpenAI support POST /v1/audio/transcriptions
      // 9Router model: gemini/gemini-2.5-flash-lite, groq/whisper-large-v3, openai/whisper-1
      // OpenAI model: whisper-1
      final formData = FormData.fromMap({
        'file': await MultipartFile.fromFile(filePath),
        'model': model,
        'language': options.language,
        if (options.prompt != null) 'prompt': options.prompt,
        if (options.temperature != null) 'temperature': options.temperature,
        'response_format': 'json',
      });

      final response = await _dio.post(
        _config.sttApiUrl,
        data: formData,
        options: Options(headers: headers),
      );

      final data = response.data is Map<String, dynamic>
          ? response.data as Map<String, dynamic>
          : (response.data is String
                ? jsonDecode(response.data as String) as Map<String, dynamic>
                : <String, dynamic>{});

      final result = SttResult.fromJson(data);
      if (!_isDisposed) _state.value = SttRecognitionState.idle;
      return result;
    } catch (_) {
      // Fallback to central AiApi
      try {
        final fallback = await _aiApi.transcribeAudio(
          filePath: filePath,
          options: options.model == null
              ? SttOptions(
                  model: _config.defaultSttModel,
                  language: options.language,
                  prompt: options.prompt,
                  temperature: options.temperature,
                )
              : options,
        );
        if (!_isDisposed) _state.value = SttRecognitionState.idle;
        return fallback;
      } catch (_) {
        if (!_isDisposed) _state.value = SttRecognitionState.error;
        rethrow;
      }
    }
  }

  /// Starts listening to microphone stream for live transcription.
  Future<void> startListening({
    SttOptions options = const SttOptions(),
    void Function(String partialText)? onPartialResult,
  }) async {
    if (_isDisposed) return;
    if (_state.value == SttRecognitionState.listening) {
      await cancelListening();
    }

    try {
      final hasPermission = await _recorder.hasPermission();
      if (!hasPermission) {
        if (!_isDisposed) _state.value = SttRecognitionState.error;
        throw Exception('Microphone permission not granted');
      }

      final tempDir = await getTemporaryDirectory();
      final path =
          '${tempDir.path}/stt_${DateTime.now().microsecondsSinceEpoch}.m4a';
      _activeRecordingPath = path;
      _activeOptions = options;

      await _recorder.start(
        const RecordConfig(encoder: AudioEncoder.aacLc),
        path: path,
      );
      if (!_isDisposed) _state.value = SttRecognitionState.listening;
    } catch (e) {
      if (!_isDisposed) _state.value = SttRecognitionState.error;
      rethrow;
    }
  }

  /// Stops active listening and finalizes transcription result.
  Future<SttResult> stopListening() async {
    if (_isDisposed) return const SttResult(text: '');
    if (_state.value != SttRecognitionState.listening) {
      return const SttResult(text: '');
    }

    try {
      final recordedPath = await _recorder.stop();
      final effectivePath = recordedPath ?? _activeRecordingPath;
      final options = _activeOptions ?? const SttOptions();
      _activeRecordingPath = null;
      _activeOptions = null;

      if (effectivePath != null && await File(effectivePath).exists()) {
        try {
          final result = await transcribeFile(effectivePath, options: options);
          return result;
        } finally {
          try {
            final f = File(effectivePath);
            if (await f.exists()) {
              await f.delete();
            }
          } catch (_) {}
        }
      }

      if (!_isDisposed) _state.value = SttRecognitionState.idle;
      return const SttResult(text: '');
    } catch (e) {
      if (!_isDisposed) _state.value = SttRecognitionState.error;
      rethrow;
    } finally {
      if (!_isDisposed && _state.value != SttRecognitionState.error) {
        _state.value = SttRecognitionState.idle;
      }
    }
  }

  /// Cancels active listening session without producing a final result.
  Future<void> cancelListening() async {
    try {
      if (_customRecorder != null) {
        final path = await _customRecorder!.stop();
        final targetPath = path ?? _activeRecordingPath;
        if (targetPath != null) {
          final f = File(targetPath);
          if (await f.exists()) {
            await f.delete();
          }
        }
      }
    } catch (_) {}
    _activeRecordingPath = null;
    _activeOptions = null;
    if (!_isDisposed) _state.value = SttRecognitionState.idle;
  }

  /// Disposes recorder resources and recognition state safely.
  Future<void> dispose() async {
    if (_isDisposed) return;
    _isDisposed = true;
    await cancelListening();
    try {
      await _customRecorder?.dispose();
    } catch (_) {}
    _state.dispose();
  }
}

/// Riverpod provider for speech configuration.
final aiSpeechConfigProvider = Provider<AiSpeechConfig>((ref) {
  return AiSpeechConfig.fromEnv();
});

/// Riverpod provider exposing the [TtsService].
final ttsServiceProvider = Provider<TtsService>((ref) {
  final aiApi = ref.watch(aiApiProvider);
  final config = ref.watch(aiSpeechConfigProvider);
  final service = TtsService(aiApi, config: config);
  ref.onDispose(() => service.dispose());
  return service;
});

/// Riverpod provider exposing the [SttService].
final sttServiceProvider = Provider<SttService>((ref) {
  final aiApi = ref.watch(aiApiProvider);
  final config = ref.watch(aiSpeechConfigProvider);
  final service = SttService(aiApi, config: config);
  ref.onDispose(() => service.dispose());
  return service;
});
