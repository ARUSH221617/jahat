import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_soloud/flutter_soloud.dart';
import 'package:jahat/services/ai/tinyasr_model_manager.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/utils/env.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import 'package:tinyasr_flutter/tinyasr_flutter.dart';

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
    } catch (error) {
      final failure = error is DioException
          ? error.response?.statusCode ?? error.type
          : error.runtimeType;
      debugPrint(
        '[SttService] Direct cloud STT failed ($failure); trying Jahat AI',
      );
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

/// Thrown when voice input is triggered before any local TinyASR language model
/// has been downloaded. Call sites should present the download bottom sheet
/// instead of silently calling cloud STT.
class TinyAsrModelRequiredException implements Exception {
  const TinyAsrModelRequiredException({
    this.suggestedLanguage = 'fa',
    this.message =
        'برای تبدیل گفتار به متن، ابتدا یک مدل زبانی را دانلود کنید.',
  });

  final String suggestedLanguage;
  final String message;

  @override
  String toString() =>
      'TinyAsrModelRequiredException($suggestedLanguage): $message';
}

/// AI Speech-To-Text service powered by on-device TinyASR with optional
/// TinyLID auto-detection and error-only fallback to existing cloud API STT.
class SttService {
  final AiApi _aiApi;
  final AiSpeechConfig _config;
  final Dio _dio;
  final TinyAsrModelManager _modelManager;
  final Future<Int16List?> Function(String filePath)? _pcmFileDecoder;

  TinyAsrEngine? _customEngine;
  TinyLidDetector? _customLidDetector;
  AudioRecorder? _customRecorder;
  AudioRecorder get _recorder => _customRecorder ??= AudioRecorder();
  TinyAsrEngine get _engine => _customEngine ??= TinyAsrEngine();
  TinyLidDetector get _lidDetector => _customLidDetector ??= TinyLidDetector();

  final ValueNotifier<SttRecognitionState> _state = ValueNotifier(
    SttRecognitionState.idle,
  );

  String? _loadedAsrPath;
  String? _loadedVadPath;
  String? _loadedParaPath;
  String? _loadedLidPath;
  String? _loadedLidVadPath;

  StreamSubscription<Uint8List>? _audioStreamSub;
  StreamSubscription<TinyAsrPartialUpdate>? _partialSub;
  Future<void> _pushChain = Future<void>.value();
  final List<int> _recordedPcmSamples = <int>[];
  bool _isLocalStreaming = false;
  String? _activeLocalLanguage;

  String? _activeRecordingPath;
  SttOptions? _activeOptions;
  bool _isDisposed = false;

  Object? _liveOwner;
  final Object _defaultLiveOwner = Object();
  Future<void> _liveOperation = Future<void>.value();

  bool get hasActiveLiveSession => _liveOwner != null;

  Future<T> _runLiveOperation<T>(Future<T> Function() operation) {
    final result = _liveOperation.then((_) => operation());
    _liveOperation = result.then<void>(
      (_) {},
      onError: (Object _, StackTrace _) {},
    );
    return result;
  }

  Stream<Amplitude> watchAmplitude(Duration interval) =>
      _recorder.onAmplitudeChanged(interval);

  SttService(
    this._aiApi, {
    AiSpeechConfig? config,
    Dio? dio,
    AudioRecorder? recorder,
    TinyAsrModelManager? modelManager,
    TinyAsrEngine? tinyAsrEngine,
    TinyLidDetector? tinyLidDetector,
    this._pcmFileDecoder,
  }) : _config = config ?? AiSpeechConfig.fromEnv(),
       _dio = dio ?? createAppDio(),
       _customRecorder = recorder,
       _modelManager = modelManager ?? TinyAsrModelManager(),
       _customEngine = tinyAsrEngine,
       _customLidDetector = tinyLidDetector;

  ValueListenable<SttRecognitionState> get state => _state;

  /// Resolves the best installed language code and its on-disk pack path.
  Future<({String language, String asrPath})?> _resolveInstalledModel(
    String preferredLanguage,
  ) async {
    final candidates = <String>[
      if (_modelManager.activeLanguage != null &&
          _modelManager.activeLanguage!.trim().isNotEmpty)
        _modelManager.activeLanguage!.trim(),
      if (preferredLanguage.trim().isNotEmpty) preferredLanguage.trim(),
      ..._modelManager.downloadedLanguageCodes,
    ];

    final seen = <String>{};
    for (final lang in candidates) {
      if (!seen.add(lang)) continue;
      final path = await _modelManager.getInstalledPackPath(lang);
      if (path != null) {
        return (language: lang, asrPath: path);
      }
    }
    return null;
  }

  /// Ensures the single-session [TinyAsrEngine] has [asrPath] loaded.
  Future<void> _ensureEngineLoaded({
    required String asrPath,
    required String vadPath,
    String? paraPath,
  }) async {
    if (_engine.isModelLoaded &&
        _loadedAsrPath == asrPath &&
        _loadedVadPath == vadPath &&
        _loadedParaPath == paraPath) {
      return;
    }
    await _engine.loadModel(
      asrPath: asrPath,
      vadPath: vadPath,
      paraPath: paraPath,
    );
    _loadedAsrPath = asrPath;
    _loadedVadPath = vadPath;
    _loadedParaPath = paraPath;
  }

  /// Tries a full decode in a confidently detected, installed language.
  Future<TinyAsrTranscription?> _tryDetectedLanguage(
    Int16List samples, {
    required String currentLanguage,
    required String vadPath,
    String? paraPath,
  }) async {
    if (!_modelManager.autoDetectEnabled ||
        !_modelManager.isLidInstalled ||
        samples.isEmpty) {
      return null;
    }
    final candidates = _modelManager.downloadedLanguageCodes;
    if (candidates.length < 2) return null;

    try {
      final lidPath = await _modelManager.getLidModelPath();
      if (lidPath == null) return null;
      if (!_lidDetector.isModelLoaded ||
          _loadedLidPath != lidPath ||
          _loadedLidVadPath != vadPath) {
        await _lidDetector.loadModel(modelPath: lidPath, vadPath: vadPath);
        _loadedLidPath = lidPath;
        _loadedLidVadPath = vadPath;
      }
      final result = await _lidDetector.detectLanguage(
        samples,
        candidates: candidates,
      );
      // TinyLID can return the highest ranked candidate even when most of the
      // probability belongs to speech outside the installed language list.
      if (result == null ||
          !result.probability.isFinite ||
          result.probability <= 0.5 ||
          result.language == currentLanguage ||
          !candidates.contains(result.language)) {
        return null;
      }
      final asrPath = await _modelManager.getInstalledPackPath(result.language);
      if (asrPath == null) return null;
      await _ensureEngineLoaded(
        asrPath: asrPath,
        vadPath: vadPath,
        paraPath: paraPath,
      );
      final transcription = await _engine.transcribePcm16(
        samples,
        language: result.language,
        beam: 4,
      );
      if (transcription.text.trim().isNotEmpty) return transcription;
    } catch (error) {
      debugPrint('[SttService] TinyLID language switch failed: $error');
    }
    return null;
  }

  /// Cloud API STT fallback used strictly when local TinyASR fails at runtime
  /// or when a non-PCM audio container cannot be decoded locally.
  Future<SttResult> _transcribeViaCloudApi(
    String filePath, {
    SttOptions options = const SttOptions(),
  }) async {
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
        options: Options(
          headers: headers,
          contentType: Headers.multipartFormDataContentType,
        ),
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

  /// Writes mono PCM16 samples as a temporary RIFF/WAVE file for cloud fallback.
  Future<File> _writeTempWavFile(
    Int16List samples, {
    int sampleRate = tinyAsrSampleRate,
  }) async {
    final dataSize = samples.length * 2;
    final buffer = ByteData(44 + dataSize);

    // RIFF header
    buffer.setUint8(0, 0x52); // R
    buffer.setUint8(1, 0x49); // I
    buffer.setUint8(2, 0x46); // F
    buffer.setUint8(3, 0x46); // F
    buffer.setUint32(4, 36 + dataSize, Endian.little);
    buffer.setUint8(8, 0x57); // W
    buffer.setUint8(9, 0x41); // A
    buffer.setUint8(10, 0x56); // V
    buffer.setUint8(11, 0x45); // E

    // fmt chunk
    buffer.setUint8(12, 0x66); // f
    buffer.setUint8(13, 0x6d); // m
    buffer.setUint8(14, 0x74); // t
    buffer.setUint8(15, 0x20); // ' '
    buffer.setUint32(16, 16, Endian.little); // PCM chunk size
    buffer.setUint16(20, 1, Endian.little); // PCM format
    buffer.setUint16(22, 1, Endian.little); // mono
    buffer.setUint32(24, sampleRate, Endian.little);
    buffer.setUint32(28, sampleRate * 2, Endian.little); // byte rate
    buffer.setUint16(32, 2, Endian.little); // block align
    buffer.setUint16(34, 16, Endian.little); // bits per sample

    // data chunk
    buffer.setUint8(36, 0x64); // d
    buffer.setUint8(37, 0x61); // a
    buffer.setUint8(38, 0x74); // t
    buffer.setUint8(39, 0x61); // a
    buffer.setUint32(40, dataSize, Endian.little);

    for (var i = 0; i < samples.length; i++) {
      buffer.setInt16(44 + i * 2, samples[i], Endian.little);
    }

    final tempDir = await getTemporaryDirectory();
    final wavFile = File(
      '${tempDir.path}/stt_fallback_${DateTime.now().microsecondsSinceEpoch}.wav',
    );
    await wavFile.writeAsBytes(buffer.buffer.asUint8List(), flush: true);
    return wavFile;
  }

  /// Transcribes pre-recorded audio file from disk using local TinyASR when a
  /// model is installed and the audio can be decoded as PCM16.
  ///
  /// Throws [TinyAsrModelRequiredException] without calling cloud API if zero
  /// models are downloaded.
  Future<SttResult> transcribeFile(
    String filePath, {
    SttOptions options = const SttOptions(),
  }) async {
    if (_isDisposed) return const SttResult(text: '');

    if (hasActiveLiveSession ||
        _state.value == SttRecognitionState.processing) {
      throw StateError('Speech recognition is already in progress');
    }

    _state.value = SttRecognitionState.processing;

    try {
      await _checkInstalledModels(options);
      Int16List? pcmSamples;
      if (_pcmFileDecoder != null) {
        pcmSamples = await _pcmFileDecoder(filePath);
      } else if (filePath.toLowerCase().endsWith('.wav')) {
        final bytes = await File(filePath).readAsBytes();
        final wav = parsePcm16Wav(bytes);
        if (wav.sampleRate == tinyAsrSampleRate) {
          pcmSamples = wav.samples;
        } else {
          debugPrint(
            '[SttService] WAV sample rate ${wav.sampleRate} Hz != '
            '$tinyAsrSampleRate Hz; falling back to cloud API STT.',
          );
        }
      }

      if (pcmSamples != null) {
        final resolved = await _resolveInstalledModel(options.language);
        final vadPath = await _modelManager.getVadModelPath();
        if (resolved == null) {
          throw TinyAsrModelRequiredException(
            suggestedLanguage: options.language,
          );
        }
        if (vadPath == null) {
          throw StateError(
            'TinyASR runtime VAD model (silero_vad.onnx) missing.',
          );
        }

        final paraPath = await _modelManager.getParaModelPath();
        final detectedTranscription = await _tryDetectedLanguage(
          pcmSamples,
          currentLanguage: resolved.language,
          vadPath: vadPath,
          paraPath: paraPath,
        );
        final TinyAsrTranscription transcription;
        if (detectedTranscription != null) {
          transcription = detectedTranscription;
        } else {
          await _ensureEngineLoaded(
            asrPath: resolved.asrPath,
            vadPath: vadPath,
            paraPath: paraPath,
          );
          transcription = await _engine.transcribePcm16(
            pcmSamples,
            language: resolved.language,
            beam: 4,
          );
        }

        if (!_isDisposed) _state.value = SttRecognitionState.idle;
        return SttResult(
          text: transcription.text,
          language: transcription.language,
          duration: transcription.durationSeconds > 0
              ? Duration(
                  milliseconds: (transcription.durationSeconds * 1000).round(),
                )
              : null,
        );
      }

      debugPrint(
        '[SttService] Audio container "$filePath" cannot be decoded locally; '
        'falling back to cloud API STT.',
      );
    } on TinyAsrModelRequiredException {
      if (!_isDisposed) _state.value = SttRecognitionState.idle;
      rethrow;
    } catch (e) {
      debugPrint(
        '[SttService] Local TinyASR file transcription failed, '
        'falling back to cloud API STT: $e',
      );
    }

    return _transcribeViaCloudApi(filePath, options: options);
  }

  /// Starts listening to the microphone stream (16 kHz mono PCM16) for live
  /// local TinyASR partial transcripts.
  ///
  /// Throws [TinyAsrModelRequiredException] without calling cloud API if zero
  /// models are downloaded.
  Future<void> startListening({
    SttOptions options = const SttOptions(),
    void Function(String partialText)? onPartialResult,
    Object? owner,
  }) => _runLiveOperation(() async {
    if (_isDisposed) return;
    if (hasActiveLiveSession ||
        _state.value == SttRecognitionState.processing) {
      throw StateError('Speech recognition is already in progress');
    }

    _liveOwner = owner ?? _defaultLiveOwner;
    try {
      await _startListening(options, onPartialResult);
    } catch (_) {
      _liveOwner = null;
      rethrow;
    }
  });

  Future<void> _checkInstalledModels(SttOptions options) async {
    await _modelManager.reconcileWithDisk();
    if (!_modelManager.hasDownloadedModel) {
      throw TinyAsrModelRequiredException(suggestedLanguage: options.language);
    }
  }

  Future<void> _startListening(
    SttOptions options,
    void Function(String)? onPartialResult,
  ) async {
    try {
      await _checkInstalledModels(options);
      final hasPermission = await _recorder.hasPermission();
      if (!hasPermission) {
        if (!_isDisposed) _state.value = SttRecognitionState.error;
        throw Exception('Microphone permission not granted');
      }

      _activeOptions = options;
      _recordedPcmSamples.clear();
      _pushChain = Future<void>.value();
      _isLocalStreaming = false;
      _activeLocalLanguage = null;

      try {
        final resolved = await _resolveInstalledModel(options.language);
        final vadPath = await _modelManager.getVadModelPath();
        if (resolved == null) {
          throw TinyAsrModelRequiredException(
            suggestedLanguage: options.language,
          );
        }
        if (vadPath == null) {
          throw StateError(
            'TinyASR runtime VAD model (silero_vad.onnx) missing.',
          );
        }
        final paraPath = await _modelManager.getParaModelPath();

        await _ensureEngineLoaded(
          asrPath: resolved.asrPath,
          vadPath: vadPath,
          paraPath: paraPath,
        );
        await _engine.startStream(language: resolved.language, beam: 4);

        _activeLocalLanguage = resolved.language;
        _isLocalStreaming = true;

        await _partialSub?.cancel();
        _partialSub = _engine.partials.listen((update) {
          if (!_isDisposed && onPartialResult != null) {
            onPartialResult(update.partialText);
          }
        });

        final stream = await _recorder.startStream(
          const RecordConfig(
            encoder: AudioEncoder.pcm16bits,
            sampleRate: tinyAsrSampleRate,
            numChannels: 1,
          ),
        );

        _audioStreamSub = stream.listen(
          (chunk) {
            if (_isDisposed || chunk.isEmpty) return;
            final samples = pcm16BytesToInt16(chunk);
            if (samples.isEmpty) return;
            _recordedPcmSamples.addAll(samples);
            _pushChain = _pushChain.then((_) async {
              if (_isDisposed || !_isLocalStreaming || !_engine.isStreaming) {
                return;
              }
              try {
                await _engine.pushPcm16(samples);
              } catch (e) {
                debugPrint('[SttService] TinyASR pushPcm16 error: $e');
              }
            });
          },
          onError: (Object error) {
            debugPrint('[SttService] Audio stream error: $error');
          },
        );

        if (!_isDisposed) _state.value = SttRecognitionState.listening;
        return;
      } on TinyAsrModelRequiredException {
        await _cleanupStreamingState();
        rethrow;
      } catch (e) {
        debugPrint(
          '[SttService] TinyASR live streaming failed to start, '
          'falling back to cloud recording: $e',
        );
        await _cleanupStreamingState();
      }

      // Fallback recording path for error recovery when local engine cannot start.
      final tempDir = await getTemporaryDirectory();
      final path =
          '${tempDir.path}/stt_${DateTime.now().microsecondsSinceEpoch}.m4a';
      _activeRecordingPath = path;

      try {
        await _recorder.start(
          const RecordConfig(encoder: AudioEncoder.aacLc),
          path: path,
        );
      } catch (_) {
        _activeRecordingPath = null;
        rethrow;
      }
      if (!_isDisposed) _state.value = SttRecognitionState.listening;
    } on TinyAsrModelRequiredException {
      if (!_isDisposed) _state.value = SttRecognitionState.idle;
      rethrow;
    } catch (e) {
      if (!_isDisposed) _state.value = SttRecognitionState.error;
      rethrow;
    }
  }

  /// Stops active listening and runs TinyASR's full-context second pass
  /// (`beam=4`) on stop, with optional TinyLID language switch & re-decode.
  Future<SttResult> stopListening({
    Object? owner,
    bool keepRecording = false,
  }) => _runLiveOperation(() async {
    if (_isDisposed || !identical(_liveOwner, owner ?? _defaultLiveOwner)) {
      return const SttResult(text: '');
    }
    try {
      return await _stopListening(keepRecording: keepRecording);
    } finally {
      _liveOwner = null;
    }
  });

  Future<SttResult> _stopListening({required bool keepRecording}) async {
    _state.value = SttRecognitionState.processing;
    final options = _activeOptions ?? const SttOptions();

    if (_isLocalStreaming) {
      final activeLang = _activeLocalLanguage ?? options.language;
      Int16List? recordedSamples;

      try {
        await _recorder.stop();
        await _audioStreamSub?.cancel();
        _audioStreamSub = null;
        await _pushChain;
        await _partialSub?.cancel();
        _partialSub = null;

        recordedSamples = Int16List.fromList(_recordedPcmSamples);
        _recordedPcmSamples.clear();
        _isLocalStreaming = false;
        _activeLocalLanguage = null;
        _activeOptions = null;

        var transcription = await _engine.finishStream();

        final vadPath = _loadedVadPath;
        if (vadPath != null) {
          transcription =
              await _tryDetectedLanguage(
                recordedSamples,
                currentLanguage: activeLang,
                vadPath: vadPath,
                paraPath: _loadedParaPath,
              ) ??
              transcription;
        }

        String? recordingPath;
        if (keepRecording && transcription.text.trim().isNotEmpty) {
          try {
            recordingPath = (await _writeTempWavFile(recordedSamples)).path;
          } catch (e) {
            debugPrint(
              '[SttService] Could not save recording for playback: $e',
            );
          }
        }
        return SttResult(
          text: transcription.text,
          language: transcription.language,
          duration: Duration(
            milliseconds: recordedSamples.length * 1000 ~/ tinyAsrSampleRate,
          ),
          localRecordingPath: recordingPath,
        );
      } catch (e) {
        debugPrint(
          '[SttService] TinyASR finishStream failed, falling back to cloud API STT: $e',
        );
        final fallbackSamples =
            recordedSamples ?? Int16List.fromList(_recordedPcmSamples);
        await _cleanupStreamingState();
        _activeOptions = null;

        if (fallbackSamples.isNotEmpty) {
          File? wavFile;
          try {
            wavFile = await _writeTempWavFile(fallbackSamples);
            final result = await _transcribeViaCloudApi(
              wavFile.path,
              options: options,
            );
            if (keepRecording && result.text.trim().isNotEmpty) {
              final retained = _withRecordingPath(result, wavFile.path);
              wavFile = null;
              return retained;
            }
            return result;
          } finally {
            if (wavFile != null) {
              try {
                if (await wavFile.exists()) {
                  await wavFile.delete();
                }
              } catch (_) {}
            }
          }
        }

        if (!_isDisposed) _state.value = SttRecognitionState.error;
        rethrow;
      } finally {
        if (!_isDisposed && _state.value != SttRecognitionState.error) {
          _state.value = SttRecognitionState.idle;
        }
      }
    }

    // Error-fallback .m4a recording mode.
    try {
      final recordedPath = await _recorder.stop();
      final effectivePath = recordedPath ?? _activeRecordingPath;
      _activeRecordingPath = null;
      _activeOptions = null;

      if (effectivePath != null && await File(effectivePath).exists()) {
        var retained = false;
        try {
          final result = await _transcribeViaCloudApi(
            effectivePath,
            options: options,
          );
          retained = keepRecording && result.text.trim().isNotEmpty;
          return retained ? _withRecordingPath(result, effectivePath) : result;
        } finally {
          try {
            final f = File(effectivePath);
            if (!retained && await f.exists()) {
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

  SttResult _withRecordingPath(SttResult result, String path) => SttResult(
    text: result.text,
    language: result.language,
    confidence: result.confidence,
    duration: result.duration,
    localRecordingPath: path,
  );

  Future<void> _cleanupStreamingState() async {
    await _audioStreamSub?.cancel();
    _audioStreamSub = null;
    await _partialSub?.cancel();
    _partialSub = null;
    _isLocalStreaming = false;
    _activeLocalLanguage = null;
    _recordedPcmSamples.clear();
    await _pushChain;
    _pushChain = Future<void>.value();
    if (_customEngine != null && _customEngine!.isStreaming) {
      try {
        await _customEngine!.cancelStream();
      } catch (_) {}
    }
  }

  /// Cancels active listening session without producing a final result.
  Future<void> cancelListening({Object? owner}) => _runLiveOperation(() async {
    if (!identical(_liveOwner, owner ?? _defaultLiveOwner)) return;
    await _cancelListening();
    _liveOwner = null;
  });

  Future<void> _cancelListening() async {
    try {
      await _cleanupStreamingState();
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

  /// Disposes recorder, TinyASR engine, TinyLID detector, and state notifier.
  Future<void> dispose() async {
    if (_isDisposed) return;
    _isDisposed = true;
    await _liveOperation;
    await _cancelListening();
    _liveOwner = null;
    try {
      await _customRecorder?.dispose();
    } catch (_) {}
    try {
      await _customEngine?.dispose();
    } catch (_) {}
    try {
      await _customLidDetector?.dispose();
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
  final modelManager = ref.watch(tinyAsrModelManagerProvider);
  final service = SttService(aiApi, config: config, modelManager: modelManager);
  ref.onDispose(() => service.dispose());
  return service;
});
