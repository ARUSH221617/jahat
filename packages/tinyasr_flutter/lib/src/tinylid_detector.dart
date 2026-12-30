import 'dart:async';
import 'dart:ffi';
import 'dart:io';
import 'dart:isolate';
import 'dart:typed_data';

import 'package:ffi/ffi.dart';

import 'audio_utils.dart';
import 'bindings.dart';
import 'models.dart';

const int _langOutBufferBytes = 64;

/// Abstraction over native TinyLID operations so unit tests can verify
/// candidate formatting and result handling without loading a native binary.
abstract class TinyLidNativeBackend {
  void loadModel({required String modelPath, String? vadPath});

  void unloadModel();

  List<String> get supportedLanguages;

  TinyLidResult? detectLanguage(
    Float32List pcm, {
    required List<String> candidates,
  });

  void dispose();
}

/// Formats candidate language codes into the comma-separated format expected by
/// `tinylid_detect`.
String formatTinyLidCandidates(List<String> candidates) {
  final cleaned = candidates
      .map((c) => c.trim())
      .where((c) => c.isNotEmpty)
      .toSet()
      .toList();
  return cleaned.join(',');
}

/// Real `dart:ffi` implementation of [TinyLidNativeBackend].
class FfiTinyLidNativeBackend implements TinyLidNativeBackend {
  FfiTinyLidNativeBackend({String? libraryPath, TinyAsrBindings? bindings})
      : _bindings = bindings ?? TinyAsrBindings.open(libraryPath: libraryPath);

  final TinyAsrBindings _bindings;
  Pointer<TinylidModel> _model = nullptr;

  @override
  List<String> get supportedLanguages {
    if (_model == nullptr) return const <String>[];
    final count = _bindings.lidNumLanguages(_model);
    final result = <String>[];
    for (var i = 0; i < count; i++) {
      final code = readLibraryOwnedUtf8(_bindings.lidLanguage(_model, i));
      if (code != null && code.isNotEmpty) {
        result.add(code);
      }
    }
    return result;
  }

  @override
  void loadModel({required String modelPath, String? vadPath}) {
    unloadModel();

    final modelBytes = File(modelPath).readAsBytesSync();
    if (modelBytes.isEmpty) {
      throw TinyAsrModelLoadException('TinyLID model file is empty: $modelPath');
    }

    final modelPtr = calloc<Uint8>(modelBytes.length);
    try {
      modelPtr.asTypedList(modelBytes.length).setAll(0, modelBytes);
      // tinylid_load copies input bytes internally.
      final loaded = _bindings.lidLoad(modelPtr, modelBytes.length);
      if (loaded == nullptr) {
        throw TinyAsrModelLoadException(
          'tinylid_load failed for $modelPath.',
        );
      }
      _model = loaded;
    } finally {
      calloc.free(modelPtr);
    }

    if (vadPath != null && vadPath.isNotEmpty) {
      final vadBytes = File(vadPath).readAsBytesSync();
      if (vadBytes.isNotEmpty) {
        final vadPtr = calloc<Uint8>(vadBytes.length);
        try {
          vadPtr.asTypedList(vadBytes.length).setAll(0, vadBytes);
          final rc = _bindings.lidSetVad(_model, vadPtr, vadBytes.length);
          if (rc != 0) {
            throw TinyAsrModelLoadException(
              'tinylid_set_vad failed for $vadPath (rc=$rc).',
            );
          }
        } finally {
          calloc.free(vadPtr);
        }
      }
    }
  }

  @override
  void unloadModel() {
    if (_model != nullptr) {
      _bindings.lidFree(_model);
      _model = nullptr;
    }
  }

  @override
  TinyLidResult? detectLanguage(
    Float32List pcm, {
    required List<String> candidates,
  }) {
    if (_model == nullptr) {
      throw const TinyAsrException(
        'Cannot detect language before loading TinyLID model.',
      );
    }
    if (pcm.isEmpty) return null;

    final candidateString = formatTinyLidCandidates(candidates);
    if (candidateString.isEmpty) return null;

    final pcmPtr = calloc<Float>(pcm.length);
    final candidatesPtr = candidateString.toNativeUtf8();
    final langOutPtr = calloc<Char>(_langOutBufferBytes);
    final probOutPtr = calloc<Float>(1);
    try {
      pcmPtr.asTypedList(pcm.length).setAll(0, pcm);
      final rc = _bindings.lidDetect(
        _model,
        pcmPtr,
        pcm.length,
        candidatesPtr,
        langOutPtr,
        _langOutBufferBytes,
        probOutPtr,
      );
      if (rc == 0) return null;
      if (rc < 0) {
        throw TinyAsrException('tinylid_detect failed with code $rc.');
      }

      final detected = readCallerBufferUtf8(langOutPtr, _langOutBufferBytes);
      if (detected.isEmpty) return null;
      return TinyLidResult(
        language: detected,
        probability: probOutPtr.value,
      );
    } finally {
      calloc.free(pcmPtr);
      calloc.free(candidatesPtr);
      calloc.free(langOutPtr);
      calloc.free(probOutPtr);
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

class _LidIsolateInit {
  const _LidIsolateInit({
    required this.mainSendPort,
    required this.libraryPath,
  });

  final SendPort mainSendPort;
  final String? libraryPath;
}

class _LidIsolateRequest {
  const _LidIsolateRequest({
    required this.id,
    required this.op,
    this.args = const <String, Object?>{},
  });

  final int id;
  final String op;
  final Map<String, Object?> args;
}

class _LidIsolateResponse {
  const _LidIsolateResponse({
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

void _tinyLidIsolateEntry(_LidIsolateInit init) {
  final receivePort = ReceivePort();
  init.mainSendPort.send(receivePort.sendPort);

  TinyLidNativeBackend? backend;
  TinyLidNativeBackend requireBackend() =>
      backend ??= FfiTinyLidNativeBackend(libraryPath: init.libraryPath);

  receivePort.listen((Object? message) {
    if (message is! _LidIsolateRequest) return;

    try {
      Object? result;
      switch (message.op) {
        case 'loadModel':
          requireBackend().loadModel(
            modelPath: message.args['modelPath']! as String,
            vadPath: message.args['vadPath'] as String?,
          );
          result = requireBackend().supportedLanguages;
        case 'unloadModel':
          backend?.unloadModel();
        case 'detectLanguage':
          final transferable = message.args['pcm']! as TransferableTypedData;
          final pcm = transferable.materialize().asFloat32List();
          final candidates =
              (message.args['candidates']! as List).cast<String>();
          final detected = requireBackend().detectLanguage(
            pcm,
            candidates: candidates,
          );
          if (detected != null) {
            result = <String, Object?>{
              'language': detected.language,
              'probability': detected.probability,
            };
          }
        case 'dispose':
          backend?.dispose();
          backend = null;
          init.mainSendPort.send(_LidIsolateResponse(id: message.id));
          receivePort.close();
          Isolate.current.kill(priority: Isolate.beforeNextEvent);
          return;
        default:
          throw TinyAsrException('Unknown TinyLID isolate op: ${message.op}');
      }
      init.mainSendPort.send(
        _LidIsolateResponse(id: message.id, result: result),
      );
    } on TinyAsrLibraryNotFoundException catch (e) {
      init.mainSendPort.send(
        _LidIsolateResponse(
          id: message.id,
          error: e.message,
          errorType: 'library_not_found',
        ),
      );
    } on TinyAsrModelLoadException catch (e) {
      init.mainSendPort.send(
        _LidIsolateResponse(
          id: message.id,
          error: e.message,
          errorType: 'model_load',
        ),
      );
    } on Object catch (e) {
      init.mainSendPort.send(
        _LidIsolateResponse(
          id: message.id,
          error: e.toString(),
          errorType: 'generic',
        ),
      );
    }
  });
}

/// High-level spoken language detector wrapping TinyLID in a background Dart
/// [Isolate].
class TinyLidDetector {
  TinyLidDetector({
    this.libraryPath,
    TinyLidNativeBackend? backend,
    bool useIsolate = true,
  })  : _directBackend = backend,
        _useIsolate = backend == null && useIsolate {
    if (!useIsolate && backend == null) {
      throw ArgumentError.value(
        backend,
        'backend',
        'A non-null TinyLidNativeBackend is required when useIsolate is false.',
      );
    }
  }

  final String? libraryPath;
  final TinyLidNativeBackend? _directBackend;
  final bool _useIsolate;

  Isolate? _isolate;
  SendPort? _sendPort;
  ReceivePort? _receivePort;
  int _nextRequestId = 0;
  final Map<int, Completer<Object?>> _pending = <int, Completer<Object?>>{};

  bool _modelLoaded = false;
  bool _disposed = false;
  List<String> _supportedLanguages = const <String>[];

  bool get isModelLoaded => _modelLoaded;
  bool get isDisposed => _disposed;
  List<String> get supportedLanguages => List.unmodifiable(_supportedLanguages);

  void _ensureNotDisposed() {
    if (_disposed) {
      throw const TinyAsrException('TinyLidDetector has been disposed.');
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
      if (message is _LidIsolateResponse) {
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
    final spawned = await Isolate.spawn<_LidIsolateInit>(
      _tinyLidIsolateEntry,
      _LidIsolateInit(
        mainSendPort: receivePort.sendPort,
        libraryPath: libraryPath,
      ),
      debugName: 'tinylid_detector_isolate',
    );
    if (_disposed) {
      spawned.kill(priority: Isolate.immediate);
      receivePort.close();
      if (identical(_receivePort, receivePort)) {
        _receivePort = null;
      }
      throw const TinyAsrException('TinyLidDetector has been disposed.');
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
      throw const TinyAsrException('TinyLidDetector has been disposed.');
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
    sendPort.send(_LidIsolateRequest(id: id, op: op, args: args));
    return completer.future;
  }

  /// Loads an uncompressed `tinylid.bin` model (and optional Silero VAD file).
  Future<void> loadModel({
    required String modelPath,
    String? vadPath,
  }) async {
    _ensureNotDisposed();

    if (!_useIsolate) {
      final backend = _directBackend!;
      backend.loadModel(modelPath: modelPath, vadPath: vadPath);
      _supportedLanguages = List<String>.of(backend.supportedLanguages);
      _modelLoaded = true;
      return;
    }

    final result = await _callIsolate('loadModel', <String, Object?>{
      'modelPath': modelPath,
      'vadPath': vadPath,
    });
    if (result is List) {
      _supportedLanguages = result.map((e) => e.toString()).toList();
    }
    _modelLoaded = true;
  }

  /// Unloads the active TinyLID model from memory.
  Future<void> unloadModel() async {
    _modelLoaded = false;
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

  /// Detects the spoken language among [candidates] from 16 kHz mono PCM16 audio.
  ///
  /// Returns `null` when no speech or no matching candidate is detected.
  Future<TinyLidResult?> detectLanguage(
    Int16List pcm16, {
    required List<String> candidates,
  }) async {
    _ensureNotDisposed();
    if (!_modelLoaded) {
      throw const TinyAsrException(
        'Cannot detect language before loadModel() completes.',
      );
    }
    if (pcm16.isEmpty) return null;
    if (formatTinyLidCandidates(candidates).isEmpty) return null;

    final pcmF32 = pcm16ToFloat32(pcm16);
    if (!_useIsolate) {
      return _directBackend!.detectLanguage(pcmF32, candidates: candidates);
    }

    final result = await _callIsolate('detectLanguage', <String, Object?>{
      'pcm': TransferableTypedData.fromList(<TypedData>[pcmF32]),
      'candidates': List<String>.of(candidates),
    });
    if (result is Map) {
      final lang = result['language']?.toString();
      final prob = result['probability'];
      if (lang != null && lang.isNotEmpty && prob is num) {
        return TinyLidResult(language: lang, probability: prob.toDouble());
      }
    }
    return null;
  }

  /// Disposes the model and terminates the background isolate.
  Future<void> dispose() async {
    if (_disposed) return;
    _disposed = true;
    _modelLoaded = false;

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
          const TinyAsrException('TinyLidDetector disposed before completion.'),
        );
      }
    }
    _pending.clear();
  }
}
