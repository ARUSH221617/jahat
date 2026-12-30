import 'dart:async';
import 'dart:ffi';
import 'dart:isolate';
import 'dart:typed_data';

import 'package:ffi/ffi.dart';

import 'audio_utils.dart';
import 'bindings.dart';
import 'events.dart';
import 'models.dart';

const int _errorBufferBytes = 512;

/// Abstraction over native TinyASR operations so tests can exercise isolate
/// orchestration, transcript assembly, and single-session lifecycle without
/// loading a compiled `.so`/`.dll`.
abstract class TinyAsrNativeBackend {
  int get version;

  void loadModel({
    required String asrPath,
    required String vadPath,
    String? paraPath,
    int threads = 0,
  });

  void unloadModel();

  int get chunkMs;

  List<String> get supportedLanguages;

  void startSession({
    required String language,
    int beam = 4,
    bool lowCpu = false,
  });

  String? pushSessionAudio(Float32List pcm);

  String? finishSession();

  void closeSession();

  List<String> transcribeFile(
    Float32List pcm, {
    required String language,
    int beam = 4,
  });

  void dispose();
}

/// Real `dart:ffi` implementation of [TinyAsrNativeBackend] targeting TinyASR
/// C API ABI v10.
class FfiTinyAsrNativeBackend implements TinyAsrNativeBackend {
  FfiTinyAsrNativeBackend({String? libraryPath, TinyAsrBindings? bindings})
    : _bindings = bindings ?? TinyAsrBindings.open(libraryPath: libraryPath);

  final TinyAsrBindings _bindings;
  Pointer<TinyAsrModels> _models = nullptr;
  Pointer<TinyAsrSession> _session = nullptr;

  @override
  int get version => _bindings.version();

  @override
  int get chunkMs => _models == nullptr ? 0 : _bindings.chunkMs(_models);

  @override
  List<String> get supportedLanguages {
    if (_models == nullptr) return const <String>[];
    final count = _bindings.langCount(_models);
    final result = <String>[];
    for (var i = 0; i < count; i++) {
      final code = readLibraryOwnedUtf8(_bindings.lang(_models, i));
      if (code != null && code.isNotEmpty) {
        result.add(code);
      }
    }
    return result;
  }

  @override
  void loadModel({
    required String asrPath,
    required String vadPath,
    String? paraPath,
    int threads = 0,
  }) {
    // Enforce single-model / single-session memory limit before loading.
    unloadModel();

    final asrPtr = asrPath.toNativeUtf8();
    final vadPtr = vadPath.toNativeUtf8();
    final errPtr = calloc<Char>(_errorBufferBytes);
    try {
      final loaded = _bindings.loadFile(
        asrPtr,
        vadPtr,
        errPtr,
        _errorBufferBytes,
      );
      if (loaded == nullptr) {
        final reason = readCallerBufferUtf8(errPtr, _errorBufferBytes);
        throw TinyAsrModelLoadException(
          reason.isNotEmpty
              ? 'tinyasr_load_file failed: $reason'
              : 'tinyasr_load_file failed for $asrPath',
        );
      }
      _models = loaded;

      if (paraPath != null && paraPath.isNotEmpty) {
        final paraPtr = paraPath.toNativeUtf8();
        try {
          final ok = _bindings.setParaFile(
            _models,
            paraPtr,
            errPtr,
            _errorBufferBytes,
          );
          if (ok == 0) {
            final reason = readCallerBufferUtf8(errPtr, _errorBufferBytes);
            unloadModel();
            throw TinyAsrModelLoadException(
              reason.isNotEmpty
                  ? 'tinyasr_set_para_file failed: $reason'
                  : 'tinyasr_set_para_file failed for $paraPath',
            );
          }
        } finally {
          calloc.free(paraPtr);
        }
      }

      if (threads > 0) {
        _bindings.setThreads(_models, threads);
      }
    } finally {
      calloc.free(asrPtr);
      calloc.free(vadPtr);
      calloc.free(errPtr);
    }
  }

  @override
  void unloadModel() {
    closeSession();
    if (_models != nullptr) {
      _bindings.free(_models);
      _models = nullptr;
    }
  }

  @override
  void startSession({
    required String language,
    int beam = 4,
    bool lowCpu = false,
  }) {
    if (_models == nullptr) {
      throw const TinyAsrException(
        'Cannot start TinyASR session before loading a model.',
      );
    }
    if (language.trim().isEmpty || language.contains(',')) {
      throw TinyAsrException(
        'TinyASR ABI v10 requires exactly one language code per session, got "$language".',
      );
    }

    // Enforce single active session.
    closeSession();

    final langPtr = language.toNativeUtf8();
    final errPtr = calloc<Char>(_errorBufferBytes);
    try {
      final session = _bindings.sessionNew(
        _models,
        langPtr,
        Pointer<NativeFunction<TinyAsrClockNative>>.fromAddress(0),
        beam,
        lowCpu ? 1 : 0,
        errPtr,
        _errorBufferBytes,
      );
      if (session == nullptr) {
        final reason = readCallerBufferUtf8(errPtr, _errorBufferBytes);
        throw TinyAsrException(
          reason.isNotEmpty
              ? 'tinyasr_session_new failed: $reason'
              : 'tinyasr_session_new failed for language "$language".',
        );
      }
      _session = session;
    } finally {
      calloc.free(langPtr);
      calloc.free(errPtr);
    }
  }

  @override
  String? pushSessionAudio(Float32List pcm) {
    if (_session == nullptr) {
      throw const TinyAsrException('No active TinyASR session.');
    }
    if (pcm.isEmpty) return null;

    final pcmPtr = calloc<Float>(pcm.length);
    try {
      pcmPtr.asTypedList(pcm.length).setAll(0, pcm);
      // Returned JSON pointer is owned by _session — copy immediately, NEVER free.
      return readLibraryOwnedUtf8(
        _bindings.sessionPush(_session, pcmPtr, pcm.length),
      );
    } finally {
      calloc.free(pcmPtr);
    }
  }

  @override
  String? finishSession() {
    if (_session == nullptr) return null;
    try {
      // Returned JSON pointer is owned by _session — copy immediately, NEVER free.
      return readLibraryOwnedUtf8(_bindings.sessionFinish(_session));
    } finally {
      closeSession();
    }
  }

  @override
  void closeSession() {
    if (_session != nullptr) {
      _bindings.sessionFree(_session);
      _session = nullptr;
    }
  }

  @override
  List<String> transcribeFile(
    Float32List pcm, {
    required String language,
    int beam = 4,
  }) {
    if (_models == nullptr) {
      throw const TinyAsrException(
        'Cannot transcribe audio before loading a model.',
      );
    }
    if (language.trim().isEmpty || language.contains(',')) {
      throw TinyAsrException(
        'TinyASR ABI v10 requires exactly one language code per file job, got "$language".',
      );
    }

    final langPtr = language.toNativeUtf8();
    final errPtr = calloc<Char>(_errorBufferBytes);
    Pointer<TinyAsrFile> fileHandle = nullptr;
    try {
      fileHandle = _bindings.fileNew(
        _models,
        langPtr,
        beam,
        errPtr,
        _errorBufferBytes,
      );
      if (fileHandle == nullptr) {
        final reason = readCallerBufferUtf8(errPtr, _errorBufferBytes);
        throw TinyAsrException(
          reason.isNotEmpty
              ? 'tinyasr_file_new failed: $reason'
              : 'tinyasr_file_new failed for language "$language".',
        );
      }

      if (pcm.isNotEmpty) {
        final pcmPtr = calloc<Float>(pcm.length);
        try {
          pcmPtr.asTypedList(pcm.length).setAll(0, pcm);
          _bindings.filePush(fileHandle, pcmPtr, pcm.length);
        } finally {
          calloc.free(pcmPtr);
        }
      }

      _bindings.fileFinish(fileHandle);

      final chunks = <String>[];
      while (true) {
        // Returned JSON pointer is owned by fileHandle — copy immediately, NEVER free.
        final json = readLibraryOwnedUtf8(_bindings.fileNext(fileHandle));
        if (json == null || json.isEmpty) break;
        chunks.add(json);
      }
      return chunks;
    } finally {
      if (fileHandle != nullptr) {
        _bindings.fileFree(fileHandle);
      }
      calloc.free(langPtr);
      calloc.free(errPtr);
    }
  }

  @override
  void dispose() {
    unloadModel();
  }
}

// ---------------------------------------------------------------------------
// Background Isolate RPC protocol
// ---------------------------------------------------------------------------

class _AsrIsolateInit {
  const _AsrIsolateInit({
    required this.mainSendPort,
    required this.libraryPath,
  });

  final SendPort mainSendPort;
  final String? libraryPath;
}

class _AsrIsolateRequest {
  const _AsrIsolateRequest({
    required this.id,
    required this.op,
    this.args = const <String, Object?>{},
  });

  final int id;
  final String op;
  final Map<String, Object?> args;
}

class _AsrIsolateResponse {
  const _AsrIsolateResponse({
    required this.id,
    this.result,
    this.error,
    this.errorType,
  });

  final int id;
  final Object? result;
  final String? error;
  final String? errorType;
}

void _tinyAsrIsolateEntry(_AsrIsolateInit init) {
  final receivePort = ReceivePort();
  init.mainSendPort.send(receivePort.sendPort);

  TinyAsrNativeBackend? backend;

  TinyAsrNativeBackend requireBackend() {
    return backend ??= FfiTinyAsrNativeBackend(libraryPath: init.libraryPath);
  }

  receivePort.listen((Object? message) {
    if (message is! _AsrIsolateRequest) return;

    try {
      Object? result;
      switch (message.op) {
        case 'version':
          result = requireBackend().version;
        case 'loadModel':
          requireBackend().loadModel(
            asrPath: message.args['asrPath']! as String,
            vadPath: message.args['vadPath']! as String,
            paraPath: message.args['paraPath'] as String?,
            threads: (message.args['threads'] as int?) ?? 0,
          );
          result = <String, Object?>{
            'chunkMs': requireBackend().chunkMs,
            'languages': requireBackend().supportedLanguages,
          };
        case 'unloadModel':
          backend?.unloadModel();
        case 'startSession':
          requireBackend().startSession(
            language: message.args['language']! as String,
            beam: (message.args['beam'] as int?) ?? 4,
            lowCpu: (message.args['lowCpu'] as bool?) ?? false,
          );
        case 'pushAudio':
          final transferable = message.args['pcm']! as TransferableTypedData;
          final pcm = transferable.materialize().asFloat32List();
          result = requireBackend().pushSessionAudio(pcm);
        case 'finishSession':
          result = requireBackend().finishSession();
        case 'closeSession':
          backend?.closeSession();
        case 'transcribeFile':
          final transferable = message.args['pcm']! as TransferableTypedData;
          final pcm = transferable.materialize().asFloat32List();
          result = requireBackend().transcribeFile(
            pcm,
            language: message.args['language']! as String,
            beam: (message.args['beam'] as int?) ?? 4,
          );
        case 'dispose':
          backend?.dispose();
          backend = null;
          init.mainSendPort.send(_AsrIsolateResponse(id: message.id));
          receivePort.close();
          Isolate.current.kill(priority: Isolate.beforeNextEvent);
          return;
        default:
          throw TinyAsrException('Unknown TinyASR isolate op: ${message.op}');
      }
      init.mainSendPort.send(
        _AsrIsolateResponse(id: message.id, result: result),
      );
    } on TinyAsrLibraryNotFoundException catch (e) {
      init.mainSendPort.send(
        _AsrIsolateResponse(
          id: message.id,
          error: e.message,
          errorType: 'library_not_found',
        ),
      );
    } on TinyAsrModelLoadException catch (e) {
      init.mainSendPort.send(
        _AsrIsolateResponse(
          id: message.id,
          error: e.message,
          errorType: 'model_load',
        ),
      );
    } on Object catch (e) {
      init.mainSendPort.send(
        _AsrIsolateResponse(
          id: message.id,
          error: e.toString(),
          errorType: 'generic',
        ),
      );
    }
  });
}

/// High-level TinyASR speech recognition engine.
///
/// Runs native FFI inference in a dedicated background Dart [Isolate] so the
/// UI thread is never blocked, and enforces a single-session memory cap by
/// disposing any previous session/model before loading or starting a new one.
class TinyAsrEngine {
  TinyAsrEngine({
    this.libraryPath,
    TinyAsrNativeBackend? backend,
    bool useIsolate = true,
  }) : _directBackend = backend,
       _useIsolate = backend == null && useIsolate {
    if (!useIsolate && backend == null) {
      throw ArgumentError.value(
        backend,
        'backend',
        'A non-null TinyAsrNativeBackend is required when useIsolate is false.',
      );
    }
  }

  final String? libraryPath;
  final TinyAsrNativeBackend? _directBackend;
  final bool _useIsolate;

  final StreamController<TinyAsrPartialUpdate> _partialsController =
      StreamController<TinyAsrPartialUpdate>.broadcast();
  final TinyAsrTranscriptAssembler _assembler = TinyAsrTranscriptAssembler();

  Isolate? _isolate;
  SendPort? _sendPort;
  ReceivePort? _receivePort;
  int _nextRequestId = 0;
  final Map<int, Completer<Object?>> _pending = <int, Completer<Object?>>{};

  bool _modelLoaded = false;
  bool _streaming = false;
  bool _disposed = false;
  String? _activeLanguage;
  int _activeBeam = 4;
  int _chunkMs = 0;
  List<String> _supportedLanguages = const <String>[];

  /// Live partial transcript updates emitted during streaming recognition.
  Stream<TinyAsrPartialUpdate> get partials => _partialsController.stream;

  bool get isModelLoaded => _modelLoaded;
  bool get isStreaming => _streaming;
  bool get isDisposed => _disposed;
  String? get activeLanguage => _activeLanguage;
  int get chunkMs => _chunkMs;
  List<String> get supportedLanguages => List.unmodifiable(_supportedLanguages);

  void _ensureNotDisposed() {
    if (_disposed) {
      throw const TinyAsrException('TinyAsrEngine has been disposed.');
    }
  }

  Future<SendPort> _ensureIsolate() async {
    _ensureNotDisposed();
    final existing = _sendPort;
    if (existing != null) return existing;

    final receivePort = ReceivePort();
    final readyCompleter = Completer<SendPort>();

    receivePort.listen((Object? message) {
      if (message is SendPort && !readyCompleter.isCompleted) {
        readyCompleter.complete(message);
        return;
      }
      if (message is _AsrIsolateResponse) {
        final completer = _pending.remove(message.id);
        if (completer == null) return;
        if (message.error != null) {
          switch (message.errorType) {
            case 'library_not_found':
              completer.completeError(
                TinyAsrLibraryNotFoundException(message.error!),
              );
            case 'model_load':
              completer.completeError(
                TinyAsrModelLoadException(message.error!),
              );
            default:
              completer.completeError(TinyAsrException(message.error!));
          }
        } else {
          completer.complete(message.result);
        }
      }
    });

    _receivePort = receivePort;
    final spawned = await Isolate.spawn<_AsrIsolateInit>(
      _tinyAsrIsolateEntry,
      _AsrIsolateInit(
        mainSendPort: receivePort.sendPort,
        libraryPath: libraryPath,
      ),
      debugName: 'tinyasr_engine_isolate',
    );
    if (_disposed) {
      spawned.kill(priority: Isolate.immediate);
      receivePort.close();
      if (identical(_receivePort, receivePort)) {
        _receivePort = null;
      }
      throw const TinyAsrException('TinyAsrEngine has been disposed.');
    }
    _isolate = spawned;

    final sendPort = await readyCompleter.future;
    if (_disposed) {
      _isolate?.kill(priority: Isolate.immediate);
      _isolate = null;
      receivePort.close();
      if (identical(_receivePort, receivePort)) {
        _receivePort = null;
      }
      throw const TinyAsrException('TinyAsrEngine has been disposed.');
    }
    _sendPort = sendPort;
    return sendPort;
  }

  Future<Object?> _callIsolate(
    String op, [
    Map<String, Object?> args = const <String, Object?>{},
  ]) async {
    final sendPort = await _ensureIsolate();
    final id = ++_nextRequestId;
    final completer = Completer<Object?>();
    _pending[id] = completer;
    sendPort.send(_AsrIsolateRequest(id: id, op: op, args: args));
    return completer.future;
  }

  /// Queries the native library's C API ABI version (`10` for pinned commit).
  Future<int> getVersion() async {
    _ensureNotDisposed();
    if (!_useIsolate) {
      return (_directBackend ??
              FfiTinyAsrNativeBackend(libraryPath: libraryPath))
          .version;
    }
    final result = await _callIsolate('version');
    return result! as int;
  }

  /// Loads an uncompressed `.tzf` ASR model and Silero VAD ONNX model.
  ///
  /// Any previously loaded model or active streaming session is disposed first
  /// to uphold the single-session RAM cap.
  Future<void> loadModel({
    required String asrPath,
    required String vadPath,
    String? paraPath,
    int threads = 0,
  }) async {
    _ensureNotDisposed();

    // The backend unloads the previous model before attempting a replacement.
    _streaming = false;
    _activeLanguage = null;
    _assembler.reset();
    _modelLoaded = false;
    _chunkMs = 0;
    _supportedLanguages = const <String>[];

    if (!_useIsolate) {
      final backend = _directBackend!;
      backend.loadModel(
        asrPath: asrPath,
        vadPath: vadPath,
        paraPath: paraPath,
        threads: threads,
      );
      _chunkMs = backend.chunkMs;
      _supportedLanguages = List<String>.of(backend.supportedLanguages);
      _modelLoaded = true;
      return;
    }

    final result = await _callIsolate('loadModel', <String, Object?>{
      'asrPath': asrPath,
      'vadPath': vadPath,
      'paraPath': paraPath,
      'threads': threads,
    });
    if (result is Map) {
      _chunkMs = (result['chunkMs'] as int?) ?? 0;
      final langs = result['languages'];
      if (langs is List) {
        _supportedLanguages = langs.map((e) => e.toString()).toList();
      }
    }
    _modelLoaded = true;
  }

  /// Unloads the current model and closes any active session.
  Future<void> unloadModel() async {
    _streaming = false;
    _activeLanguage = null;
    _assembler.reset();
    _modelLoaded = false;
    _chunkMs = 0;
    _supportedLanguages = const <String>[];

    if (_disposed) return;

    if (!_useIsolate) {
      _directBackend?.unloadModel();
      return;
    }
    if (_sendPort != null) {
      await _callIsolate('unloadModel');
    }
  }

  /// Starts a live single-language streaming session.
  ///
  /// If a session is already active (including for a different language), it is
  /// closed first to guarantee at most one active session in memory.
  Future<void> startStream({
    required String language,
    int beam = 4,
    bool lowCpu = false,
  }) async {
    _ensureNotDisposed();
    if (!_modelLoaded) {
      throw const TinyAsrException(
        'Cannot start streaming before loadModel() completes.',
      );
    }

    if (_streaming) {
      _streaming = false;
      _assembler.reset();
      if (!_useIsolate) {
        _directBackend!.closeSession();
      } else {
        await _callIsolate('closeSession');
      }
    }

    if (!_useIsolate) {
      _directBackend!.startSession(
        language: language,
        beam: beam,
        lowCpu: lowCpu,
      );
    } else {
      await _callIsolate('startSession', <String, Object?>{
        'language': language,
        'beam': beam,
        'lowCpu': lowCpu,
      });
    }

    _assembler.reset();
    _activeLanguage = language;
    _activeBeam = beam;
    _streaming = true;
  }

  /// Pushes a 16 kHz mono PCM16 chunk into the active streaming session and
  /// emits any updated partial transcript on [partials].
  Future<TinyAsrPartialUpdate?> pushPcm16(Int16List samples) async {
    _ensureNotDisposed();
    if (!_streaming || _activeLanguage == null) {
      throw const TinyAsrException(
        'Cannot push audio: no active streaming session.',
      );
    }
    if (samples.isEmpty) return null;

    final pcmF32 = pcm16ToFloat32(samples);
    final String? rawJson;
    if (!_useIsolate) {
      rawJson = _directBackend!.pushSessionAudio(pcmF32);
    } else {
      final result = await _callIsolate('pushAudio', <String, Object?>{
        'pcm': TransferableTypedData.fromList(<TypedData>[pcmF32]),
      });
      rawJson = result as String?;
    }

    final events = _assembler.applyJson(rawJson);
    if (events.isEmpty) return null;

    final update = _assembler.toPartialUpdate(_activeLanguage!);
    if (!_partialsController.isClosed) {
      _partialsController.add(update);
    }
    return update;
  }

  /// Finishes the active streaming session by running TinyASR's full-context
  /// second pass (configured with `beam`, default `4`) and returns the final
  /// transcription.
  Future<TinyAsrTranscription> finishStream() async {
    _ensureNotDisposed();
    if (!_streaming || _activeLanguage == null) {
      throw const TinyAsrException(
        'Cannot finish stream: no active streaming session.',
      );
    }

    final language = _activeLanguage!;
    final isSecondPass = _activeBeam != 1;
    final String? rawJson;
    try {
      if (!_useIsolate) {
        rawJson = _directBackend!.finishSession();
      } else {
        final result = await _callIsolate('finishSession');
        rawJson = result as String?;
      }
    } finally {
      _streaming = false;
      _activeLanguage = null;
    }

    _assembler.applyJson(rawJson);
    final finalWords = _assembler.committedWords.isNotEmpty
        ? _assembler.committedWords
        : <TinyAsrWord>[..._assembler.openWords, ..._assembler.tailWords];
    final finalText = joinTinyAsrWords(finalWords);
    _assembler.reset();

    return TinyAsrTranscription(
      language: language,
      text: finalText,
      words: List.unmodifiable(finalWords),
      isSecondPass: isSecondPass,
    );
  }

  /// Cancels the active streaming session and releases native session resources
  /// without running the second-pass `beam=4` decode.
  Future<void> cancelStream() async {
    final wasStreaming = _streaming;
    _streaming = false;
    _activeLanguage = null;
    _assembler.reset();

    if (_disposed || !wasStreaming) return;

    if (!_useIsolate) {
      _directBackend?.closeSession();
      return;
    }
    if (_sendPort != null) {
      await _callIsolate('closeSession');
    }
  }

  /// Runs offline/file-mode transcription on a complete 16 kHz mono PCM16 buffer
  /// using `tinyasr_file_*`.
  Future<TinyAsrTranscription> transcribePcm16(
    Int16List samples, {
    required String language,
    int beam = 4,
  }) async {
    _ensureNotDisposed();
    if (!_modelLoaded) {
      throw const TinyAsrException(
        'Cannot transcribe audio before loadModel() completes.',
      );
    }

    final pcmF32 = pcm16ToFloat32(samples);
    final List<String> jsonChunks;
    if (!_useIsolate) {
      jsonChunks = _directBackend!.transcribeFile(
        pcmF32,
        language: language,
        beam: beam,
      );
    } else {
      final result = await _callIsolate('transcribeFile', <String, Object?>{
        'pcm': TransferableTypedData.fromList(<TypedData>[pcmF32]),
        'language': language,
        'beam': beam,
      });
      jsonChunks = result is List
          ? result.map((e) => e.toString()).toList()
          : const [];
    }

    final words = <TinyAsrWord>[];
    for (final chunk in jsonChunks) {
      words.addAll(parseTinyAsrFileWords(chunk));
    }

    return TinyAsrTranscription(
      language: language,
      text: joinTinyAsrWords(words),
      words: List.unmodifiable(words),
      isSecondPass: beam != 1,
    );
  }

  /// Releases the active session, loaded model, background isolate, and stream
  /// controller.
  Future<void> dispose() async {
    if (_disposed) return;
    _disposed = true;
    _streaming = false;
    _modelLoaded = false;
    _activeLanguage = null;
    _assembler.reset();

    if (!_useIsolate) {
      _directBackend?.dispose();
    } else {
      if (_sendPort != null) {
        try {
          await _callIsolate('dispose');
        } on Object {
          // Ignore teardown errors during isolate shutdown.
        }
      }
      _receivePort?.close();
      _receivePort = null;
      _sendPort = null;
      _isolate?.kill(priority: Isolate.immediate);
      _isolate = null;
    }

    for (final completer in _pending.values) {
      if (!completer.isCompleted) {
        completer.completeError(
          const TinyAsrException('TinyAsrEngine disposed before completion.'),
        );
      }
    }
    _pending.clear();
    await _partialsController.close();
  }
}
