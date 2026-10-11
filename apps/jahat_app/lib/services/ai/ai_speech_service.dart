import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/utils/env.dart';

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

/// AI Text-To-Speech service supporting 9Router & OpenAI providers.
// ponytail: basic API-delegating stub, functional audio output player hooked up in next phase
class TtsService {
  final AiApi _aiApi;
  final AiSpeechConfig _config;
  final Dio _dio;
  final ValueNotifier<TtsPlaybackState> _state = ValueNotifier(
    TtsPlaybackState.idle,
  );

  TtsService(this._aiApi, {AiSpeechConfig? config, Dio? dio})
    : _config = config ?? AiSpeechConfig.fromEnv(),
      _dio = dio ?? Dio();

  ValueListenable<TtsPlaybackState> get state => _state;

  /// Synthesizes speech audio bytes from text without direct playback.
  Future<Uint8List?> synthesize(TtsRequest request) async {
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
      _state.value = TtsPlaybackState.idle;
      return bytes;
    } catch (_) {
      // Fallback to central AiApi
      try {
        final fallback = await _aiApi.synthesizeSpeech(
          request.model == null
              ? request.copyWith(model: _config.defaultTtsModel)
              : request,
        );
        _state.value = TtsPlaybackState.idle;
        return fallback;
      } catch (_) {
        _state.value = TtsPlaybackState.error;
        return null;
      }
    }
  }

  /// Speaks text directly through the audio output.
  Future<void> speak(String text, {TtsRequest? options}) async {
    final req = options ?? TtsRequest(text: text);
    final audioBytes = await synthesize(req);
    if (audioBytes != null && audioBytes.isNotEmpty) {
      _state.value = TtsPlaybackState.playing;
    } else {
      _state.value = TtsPlaybackState.idle;
    }
  }

  /// Pauses current audio speech.
  Future<void> pause() async {
    if (_state.value == TtsPlaybackState.playing) {
      _state.value = TtsPlaybackState.paused;
    }
  }

  /// Resumes paused audio speech.
  Future<void> resume() async {
    if (_state.value == TtsPlaybackState.paused) {
      _state.value = TtsPlaybackState.playing;
    }
  }

  /// Stops current speech playback and resets state to idle.
  Future<void> stop() async {
    _state.value = TtsPlaybackState.idle;
  }
}

/// AI Speech-To-Text service supporting 9Router & OpenAI providers.
// ponytail: batch file upload transcription, streaming websocket recognition hooked up in next phase
class SttService {
  final AiApi _aiApi;
  final AiSpeechConfig _config;
  final Dio _dio;
  final ValueNotifier<SttRecognitionState> _state = ValueNotifier(
    SttRecognitionState.idle,
  );

  SttService(this._aiApi, {AiSpeechConfig? config, Dio? dio})
    : _config = config ?? AiSpeechConfig.fromEnv(),
      _dio = dio ?? Dio();

  ValueListenable<SttRecognitionState> get state => _state;

  /// Transcribes pre-recorded audio file from disk.
  Future<SttResult> transcribeFile(
    String filePath, {
    SttOptions options = const SttOptions(),
  }) async {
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
      _state.value = SttRecognitionState.idle;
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
        _state.value = SttRecognitionState.idle;
        return fallback;
      } catch (_) {
        _state.value = SttRecognitionState.error;
        rethrow;
      }
    }
  }

  /// Starts listening to microphone stream for live transcription.
  Future<void> startListening({
    SttOptions options = const SttOptions(),
    void Function(String partialText)? onPartialResult,
  }) async {
    _state.value = SttRecognitionState.listening;
  }

  /// Stops active listening and finalizes transcription result.
  Future<SttResult> stopListening() async {
    _state.value = SttRecognitionState.idle;
    return const SttResult(text: '');
  }

  /// Cancels active listening session without producing a final result.
  Future<void> cancelListening() async {
    _state.value = SttRecognitionState.idle;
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
  return TtsService(aiApi, config: config);
});

/// Riverpod provider exposing the [SttService].
final sttServiceProvider = Provider<SttService>((ref) {
  final aiApi = ref.watch(aiApiProvider);
  final config = ref.watch(aiSpeechConfigProvider);
  return SttService(aiApi, config: config);
});
