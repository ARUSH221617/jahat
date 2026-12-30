import 'dart:ffi';
import 'dart:io';

import 'package:ffi/ffi.dart';

import 'models.dart';

/// Expected C API ABI version from upstream commit
/// `c2e03f26442ab2e4b9e14c3919a85eede2f86d84`.
const int tinyAsrExpectedAbiVersion = 10;

/// Opaque handle representing loaded TinyASR acoustic + VAD models.
final class TinyAsrModels extends Opaque {}

/// Opaque handle representing a live single-language streaming session.
final class TinyAsrSession extends Opaque {}

/// Opaque handle representing a single-language file/batch transcription job.
final class TinyAsrFile extends Opaque {}

/// Opaque handle representing a loaded TinyLID model.
final class TinylidModel extends Opaque {}

// ---------------------------------------------------------------------------
// Native callback typedefs
// ---------------------------------------------------------------------------

typedef TinyAsrTaskNative = Void Function(Pointer<Void> ctx, Size i);
typedef TinyAsrParallelForNative =
    Void Function(
      Pointer<Void> user,
      Size n,
      Pointer<NativeFunction<TinyAsrTaskNative>> task,
      Pointer<Void> ctx,
    );
typedef TinyAsrClockNative = Double Function();

typedef TinylidTaskNative = Void Function(Pointer<Void> ctx, Size i);
typedef TinylidParallelForNative =
    Void Function(
      Pointer<Void> user,
      Size n,
      Pointer<NativeFunction<TinylidTaskNative>> task,
      Pointer<Void> ctx,
    );

// ---------------------------------------------------------------------------
// Native / Dart typedefs — include/tinyasr.h
// ---------------------------------------------------------------------------

typedef _TinyAsrVersionC = Uint32 Function();
typedef TinyAsrVersionDart = int Function();

typedef _TinyAsrLoadC =
    Pointer<TinyAsrModels> Function(
      Pointer<Uint8> asr,
      Size asrLen,
      Pointer<Uint8> vad,
      Size vadLen,
      Pointer<Char> err,
      Size errLen,
    );
typedef TinyAsrLoadDart =
    Pointer<TinyAsrModels> Function(
      Pointer<Uint8> asr,
      int asrLen,
      Pointer<Uint8> vad,
      int vadLen,
      Pointer<Char> err,
      int errLen,
    );

typedef _TinyAsrLoadFileC =
    Pointer<TinyAsrModels> Function(
      Pointer<Utf8> asrPath,
      Pointer<Utf8> vadPath,
      Pointer<Char> err,
      Size errLen,
    );
typedef TinyAsrLoadFileDart =
    Pointer<TinyAsrModels> Function(
      Pointer<Utf8> asrPath,
      Pointer<Utf8> vadPath,
      Pointer<Char> err,
      int errLen,
    );

typedef _TinyAsrSetParaC =
    Int32 Function(
      Pointer<TinyAsrModels> m,
      Pointer<Uint8> para,
      Size paraLen,
      Pointer<Char> err,
      Size errLen,
    );
typedef TinyAsrSetParaDart =
    int Function(
      Pointer<TinyAsrModels> m,
      Pointer<Uint8> para,
      int paraLen,
      Pointer<Char> err,
      int errLen,
    );

typedef _TinyAsrSetParaFileC =
    Int32 Function(
      Pointer<TinyAsrModels> m,
      Pointer<Utf8> paraPath,
      Pointer<Char> err,
      Size errLen,
    );
typedef TinyAsrSetParaFileDart =
    int Function(
      Pointer<TinyAsrModels> m,
      Pointer<Utf8> paraPath,
      Pointer<Char> err,
      int errLen,
    );

typedef _TinyAsrFreeC = Void Function(Pointer<TinyAsrModels> m);
typedef TinyAsrFreeDart = void Function(Pointer<TinyAsrModels> m);

typedef _TinyAsrChunkMsC = Uint32 Function(Pointer<TinyAsrModels> m);
typedef TinyAsrChunkMsDart = int Function(Pointer<TinyAsrModels> m);

typedef _TinyAsrLangCountC = Uint32 Function(Pointer<TinyAsrModels> m);
typedef TinyAsrLangCountDart = int Function(Pointer<TinyAsrModels> m);

typedef _TinyAsrLangC =
    Pointer<Utf8> Function(Pointer<TinyAsrModels> m, Uint32 i);
typedef TinyAsrLangDart =
    Pointer<Utf8> Function(Pointer<TinyAsrModels> m, int i);

typedef _TinyAsrSetThreadsC =
    Void Function(Pointer<TinyAsrModels> m, Uint32 threads);
typedef TinyAsrSetThreadsDart =
    void Function(Pointer<TinyAsrModels> m, int threads);

typedef _TinyAsrSetParallelForC =
    Void Function(
      Pointer<TinyAsrModels> m,
      Pointer<NativeFunction<TinyAsrParallelForNative>> parallelFor,
      Pointer<Void> user,
      Uint32 threads,
    );
typedef TinyAsrSetParallelForDart =
    void Function(
      Pointer<TinyAsrModels> m,
      Pointer<NativeFunction<TinyAsrParallelForNative>> parallelFor,
      Pointer<Void> user,
      int threads,
    );

typedef _TinyAsrSessionNewC =
    Pointer<TinyAsrSession> Function(
      Pointer<TinyAsrModels> m,
      Pointer<Utf8> lang,
      Pointer<NativeFunction<TinyAsrClockNative>> clock,
      Uint32 beam,
      Int32 lowCpu,
      Pointer<Char> err,
      Size errLen,
    );
typedef TinyAsrSessionNewDart =
    Pointer<TinyAsrSession> Function(
      Pointer<TinyAsrModels> m,
      Pointer<Utf8> lang,
      Pointer<NativeFunction<TinyAsrClockNative>> clock,
      int beam,
      int lowCpu,
      Pointer<Char> err,
      int errLen,
    );

typedef _TinyAsrSessionPushC =
    Pointer<Utf8> Function(
      Pointer<TinyAsrSession> s,
      Pointer<Float> pcm,
      Size n,
    );
typedef TinyAsrSessionPushDart =
    Pointer<Utf8> Function(
      Pointer<TinyAsrSession> s,
      Pointer<Float> pcm,
      int n,
    );

typedef _TinyAsrSessionFinishC =
    Pointer<Utf8> Function(Pointer<TinyAsrSession> s);
typedef TinyAsrSessionFinishDart =
    Pointer<Utf8> Function(Pointer<TinyAsrSession> s);

typedef _TinyAsrSessionLangC =
    Pointer<Utf8> Function(Pointer<TinyAsrSession> s);
typedef TinyAsrSessionLangDart =
    Pointer<Utf8> Function(Pointer<TinyAsrSession> s);

typedef _TinyAsrSessionSetContextC =
    Void Function(
      Pointer<TinyAsrSession> s,
      Pointer<Utf8> title,
      Pointer<Utf8> description,
      Pointer<Utf8> caption,
      Float score,
    );
typedef TinyAsrSessionSetContextDart =
    void Function(
      Pointer<TinyAsrSession> s,
      Pointer<Utf8> title,
      Pointer<Utf8> description,
      Pointer<Utf8> caption,
      double score,
    );

typedef _TinyAsrSessionFreeC = Void Function(Pointer<TinyAsrSession> s);
typedef TinyAsrSessionFreeDart = void Function(Pointer<TinyAsrSession> s);

typedef _TinyAsrFileNewC =
    Pointer<TinyAsrFile> Function(
      Pointer<TinyAsrModels> m,
      Pointer<Utf8> lang,
      Uint32 beam,
      Pointer<Char> err,
      Size errLen,
    );
typedef TinyAsrFileNewDart =
    Pointer<TinyAsrFile> Function(
      Pointer<TinyAsrModels> m,
      Pointer<Utf8> lang,
      int beam,
      Pointer<Char> err,
      int errLen,
    );

typedef _TinyAsrFileSetContextC =
    Void Function(
      Pointer<TinyAsrFile> f,
      Pointer<Utf8> title,
      Pointer<Utf8> description,
      Pointer<Utf8> caption,
      Float score,
    );
typedef TinyAsrFileSetContextDart =
    void Function(
      Pointer<TinyAsrFile> f,
      Pointer<Utf8> title,
      Pointer<Utf8> description,
      Pointer<Utf8> caption,
      double score,
    );

typedef _TinyAsrFilePushC =
    Void Function(Pointer<TinyAsrFile> f, Pointer<Float> pcm, Size n);
typedef TinyAsrFilePushDart =
    void Function(Pointer<TinyAsrFile> f, Pointer<Float> pcm, int n);

typedef _TinyAsrFileFinishC = Void Function(Pointer<TinyAsrFile> f);
typedef TinyAsrFileFinishDart = void Function(Pointer<TinyAsrFile> f);

typedef _TinyAsrFileLangC = Pointer<Utf8> Function(Pointer<TinyAsrFile> f);
typedef TinyAsrFileLangDart = Pointer<Utf8> Function(Pointer<TinyAsrFile> f);

typedef _TinyAsrFileNextC = Pointer<Utf8> Function(Pointer<TinyAsrFile> f);
typedef TinyAsrFileNextDart = Pointer<Utf8> Function(Pointer<TinyAsrFile> f);

typedef _TinyAsrFileProgressC = Float Function(Pointer<TinyAsrFile> f);
typedef TinyAsrFileProgressDart = double Function(Pointer<TinyAsrFile> f);

typedef _TinyAsrFilePositionC = Float Function(Pointer<TinyAsrFile> f);
typedef TinyAsrFilePositionDart = double Function(Pointer<TinyAsrFile> f);

typedef _TinyAsrFileFreeC = Void Function(Pointer<TinyAsrFile> f);
typedef TinyAsrFileFreeDart = void Function(Pointer<TinyAsrFile> f);

// ---------------------------------------------------------------------------
// Native / Dart typedefs — include/tinylid.h (non-WASM symbols)
// ---------------------------------------------------------------------------

typedef _TinylidLoadC =
    Pointer<TinylidModel> Function(Pointer<Uint8> model, Size len);
typedef TinylidLoadDart =
    Pointer<TinylidModel> Function(Pointer<Uint8> model, int len);

typedef _TinylidFreeC = Void Function(Pointer<TinylidModel> m);
typedef TinylidFreeDart = void Function(Pointer<TinylidModel> m);

typedef _TinylidNumLanguagesC = Uint32 Function(Pointer<TinylidModel> m);
typedef TinylidNumLanguagesDart = int Function(Pointer<TinylidModel> m);

typedef _TinylidLanguageC =
    Pointer<Utf8> Function(Pointer<TinylidModel> m, Uint32 i);
typedef TinylidLanguageDart =
    Pointer<Utf8> Function(Pointer<TinylidModel> m, int i);

typedef _TinylidPredictC =
    Int32 Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      Size n,
      Uint32 sampleRate,
      Int32 exact,
      Pointer<Float> probsOut,
    );
typedef TinylidPredictDart =
    int Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      int n,
      int sampleRate,
      int exact,
      Pointer<Float> probsOut,
    );

typedef _TinylidSetThreadsC =
    Void Function(Pointer<TinylidModel> m, Uint32 threads);
typedef TinylidSetThreadsDart =
    void Function(Pointer<TinylidModel> m, int threads);

typedef _TinylidSetParallelForC =
    Void Function(
      Pointer<TinylidModel> m,
      Pointer<NativeFunction<TinylidParallelForNative>> parallelFor,
      Pointer<Void> user,
      Uint32 threads,
    );
typedef TinylidSetParallelForDart =
    void Function(
      Pointer<TinylidModel> m,
      Pointer<NativeFunction<TinylidParallelForNative>> parallelFor,
      Pointer<Void> user,
      int threads,
    );

typedef _TinylidPredictParallelC =
    Int32 Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      Size n,
      Uint32 sampleRate,
      Int32 exact,
      Pointer<Float> probsOut,
    );
typedef TinylidPredictParallelDart =
    int Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      int n,
      int sampleRate,
      int exact,
      Pointer<Float> probsOut,
    );

typedef _TinylidDetectC =
    Int32 Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      Size n,
      Pointer<Utf8> candidates,
      Pointer<Char> langOut,
      Size langLen,
      Pointer<Float> pOut,
    );
typedef TinylidDetectDart =
    int Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      int n,
      Pointer<Utf8> candidates,
      Pointer<Char> langOut,
      int langLen,
      Pointer<Float> pOut,
    );

typedef _TinylidRestrictC =
    Int32 Function(
      Pointer<TinylidModel> m,
      Pointer<Float> probs,
      Pointer<Utf8> langs,
      Pointer<Float> out,
    );
typedef TinylidRestrictDart =
    int Function(
      Pointer<TinylidModel> m,
      Pointer<Float> probs,
      Pointer<Utf8> langs,
      Pointer<Float> out,
    );

typedef _TinylidSetVadC =
    Int32 Function(Pointer<TinylidModel> m, Pointer<Uint8> vad, Size len);
typedef TinylidSetVadDart =
    int Function(Pointer<TinylidModel> m, Pointer<Uint8> vad, int len);

typedef _TinylidSpeechC =
    Int64 Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      Size n,
      Pointer<Float> out,
    );
typedef TinylidSpeechDart =
    int Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      int n,
      Pointer<Float> out,
    );

typedef _TinylidLogMelC =
    Int32 Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      Size n,
      Uint32 sampleRate,
      Pointer<Float> out,
    );
typedef TinylidLogMelDart =
    int Function(
      Pointer<TinylidModel> m,
      Pointer<Float> audio,
      int n,
      int sampleRate,
      Pointer<Float> out,
    );

// ---------------------------------------------------------------------------
// DynamicLibrary loader and pointer helpers
// ---------------------------------------------------------------------------

/// Opens the native TinyASR/TinyLID library for the current platform.
///
/// Pass [libraryPath] to override the default platform binary name (for
/// development or testing). Throws [TinyAsrLibraryNotFoundException] when the
/// library cannot be found or the platform is unsupported.
DynamicLibrary loadTinyAsrLibrary({String? libraryPath}) {
  try {
    if (libraryPath != null && libraryPath.isNotEmpty) {
      return DynamicLibrary.open(libraryPath);
    }
    if (Platform.isAndroid) {
      return DynamicLibrary.open('libtinyasr.so');
    }
    if (Platform.isIOS) {
      // iOS links libtinyasr.a statically via TinyASR.xcframework.
      return DynamicLibrary.process();
    }
    if (Platform.isWindows) {
      return DynamicLibrary.open('tinyasr.dll');
    }
    if (Platform.isLinux) {
      return DynamicLibrary.open('libtinyasr.so');
    }
  } on Object catch (e) {
    throw TinyAsrLibraryNotFoundException(
      'Failed to load TinyASR native library'
      '${libraryPath != null ? " at $libraryPath" : ""} on ${Platform.operatingSystem}.',
      cause: e,
    );
  }

  throw TinyAsrLibraryNotFoundException(
    'Unsupported platform for TinyASR native library: ${Platform.operatingSystem}.',
  );
}

/// Copies a **library-owned** UTF-8 C string into a Dart [String] without
/// freeing the pointer.
///
/// ABI v10 has no string-free function: pointers returned by `tinyasr_lang`,
/// `tinyasr_session_lang`, `tinyasr_file_lang`, `tinyasr_session_push`,
/// `tinyasr_session_finish`, `tinyasr_file_next`, and `tinylid_language` are
/// owned by the library and MUST NEVER be passed to `malloc.free` /
/// `calloc.free`.
String? readLibraryOwnedUtf8(Pointer<Utf8> ptr) {
  if (ptr == nullptr) return null;
  return ptr.toDartString();
}

/// Reads a NUL-terminated UTF-8 string from a **caller-allocated** `char*`
/// buffer (such as `err` or `lang_out`).
String readCallerBufferUtf8(Pointer<Char> ptr, int maxBytes) {
  if (ptr == nullptr || maxBytes <= 0) return '';
  final bytes = ptr.cast<Uint8>().asTypedList(maxBytes);
  final nulIndex = bytes.indexOf(0);
  final length = nulIndex >= 0 ? nulIndex : maxBytes;
  if (length == 0) return '';
  return ptr.cast<Utf8>().toDartString(length: length);
}

/// Complete `dart:ffi` symbol bindings for `include/tinyasr.h` (ABI v10) and
/// `include/tinylid.h` (non-WASM exports).
class TinyAsrBindings {
  TinyAsrBindings(this.library)
    : version = library.lookupFunction<_TinyAsrVersionC, TinyAsrVersionDart>(
        'tinyasr_version',
      ),
      load = library.lookupFunction<_TinyAsrLoadC, TinyAsrLoadDart>(
        'tinyasr_load',
      ),
      loadFile = library.lookupFunction<_TinyAsrLoadFileC, TinyAsrLoadFileDart>(
        'tinyasr_load_file',
      ),
      setPara = library.lookupFunction<_TinyAsrSetParaC, TinyAsrSetParaDart>(
        'tinyasr_set_para',
      ),
      setParaFile = library
          .lookupFunction<_TinyAsrSetParaFileC, TinyAsrSetParaFileDart>(
            'tinyasr_set_para_file',
          ),
      free = library.lookupFunction<_TinyAsrFreeC, TinyAsrFreeDart>(
        'tinyasr_free',
      ),
      chunkMs = library.lookupFunction<_TinyAsrChunkMsC, TinyAsrChunkMsDart>(
        'tinyasr_chunk_ms',
      ),
      langCount = library
          .lookupFunction<_TinyAsrLangCountC, TinyAsrLangCountDart>(
            'tinyasr_lang_count',
          ),
      lang = library.lookupFunction<_TinyAsrLangC, TinyAsrLangDart>(
        'tinyasr_lang',
      ),
      setThreads = library
          .lookupFunction<_TinyAsrSetThreadsC, TinyAsrSetThreadsDart>(
            'tinyasr_set_threads',
          ),
      setParallelFor = library
          .lookupFunction<_TinyAsrSetParallelForC, TinyAsrSetParallelForDart>(
            'tinyasr_set_parallel_for',
          ),
      sessionNew = library
          .lookupFunction<_TinyAsrSessionNewC, TinyAsrSessionNewDart>(
            'tinyasr_session_new',
          ),
      sessionPush = library
          .lookupFunction<_TinyAsrSessionPushC, TinyAsrSessionPushDart>(
            'tinyasr_session_push',
          ),
      sessionFinish = library
          .lookupFunction<_TinyAsrSessionFinishC, TinyAsrSessionFinishDart>(
            'tinyasr_session_finish',
          ),
      sessionLang = library
          .lookupFunction<_TinyAsrSessionLangC, TinyAsrSessionLangDart>(
            'tinyasr_session_lang',
          ),
      sessionSetContext = library
          .lookupFunction<
            _TinyAsrSessionSetContextC,
            TinyAsrSessionSetContextDart
          >('tinyasr_session_set_context'),
      sessionFree = library
          .lookupFunction<_TinyAsrSessionFreeC, TinyAsrSessionFreeDart>(
            'tinyasr_session_free',
          ),
      fileNew = library.lookupFunction<_TinyAsrFileNewC, TinyAsrFileNewDart>(
        'tinyasr_file_new',
      ),
      fileSetContext = library
          .lookupFunction<_TinyAsrFileSetContextC, TinyAsrFileSetContextDart>(
            'tinyasr_file_set_context',
          ),
      filePush = library.lookupFunction<_TinyAsrFilePushC, TinyAsrFilePushDart>(
        'tinyasr_file_push',
      ),
      fileFinish = library
          .lookupFunction<_TinyAsrFileFinishC, TinyAsrFileFinishDart>(
            'tinyasr_file_finish',
          ),
      fileLang = library.lookupFunction<_TinyAsrFileLangC, TinyAsrFileLangDart>(
        'tinyasr_file_lang',
      ),
      fileNext = library.lookupFunction<_TinyAsrFileNextC, TinyAsrFileNextDart>(
        'tinyasr_file_next',
      ),
      fileProgress = library
          .lookupFunction<_TinyAsrFileProgressC, TinyAsrFileProgressDart>(
            'tinyasr_file_progress',
          ),
      filePosition = library
          .lookupFunction<_TinyAsrFilePositionC, TinyAsrFilePositionDart>(
            'tinyasr_file_position',
          ),
      fileFree = library.lookupFunction<_TinyAsrFileFreeC, TinyAsrFileFreeDart>(
        'tinyasr_file_free',
      ),
      lidLoad = library.lookupFunction<_TinylidLoadC, TinylidLoadDart>(
        'tinylid_load',
      ),
      lidFree = library.lookupFunction<_TinylidFreeC, TinylidFreeDart>(
        'tinylid_free',
      ),
      lidNumLanguages = library
          .lookupFunction<_TinylidNumLanguagesC, TinylidNumLanguagesDart>(
            'tinylid_num_languages',
          ),
      lidLanguage = library
          .lookupFunction<_TinylidLanguageC, TinylidLanguageDart>(
            'tinylid_language',
          ),
      lidPredict = library.lookupFunction<_TinylidPredictC, TinylidPredictDart>(
        'tinylid_predict',
      ),
      lidSetThreads = library
          .lookupFunction<_TinylidSetThreadsC, TinylidSetThreadsDart>(
            'tinylid_set_threads',
          ),
      lidSetParallelFor = library
          .lookupFunction<_TinylidSetParallelForC, TinylidSetParallelForDart>(
            'tinylid_set_parallel_for',
          ),
      lidPredictParallel = library
          .lookupFunction<_TinylidPredictParallelC, TinylidPredictParallelDart>(
            'tinylid_predict_parallel',
          ),
      lidDetect = library.lookupFunction<_TinylidDetectC, TinylidDetectDart>(
        'tinylid_detect',
      ),
      lidRestrict = library
          .lookupFunction<_TinylidRestrictC, TinylidRestrictDart>(
            'tinylid_restrict',
          ),
      lidSetVad = library.lookupFunction<_TinylidSetVadC, TinylidSetVadDart>(
        'tinylid_set_vad',
      ),
      lidSpeech = library.lookupFunction<_TinylidSpeechC, TinylidSpeechDart>(
        'tinylid_speech',
      ),
      lidLogMel = library.lookupFunction<_TinylidLogMelC, TinylidLogMelDart>(
        'tinylid_log_mel',
      );

  factory TinyAsrBindings.open({String? libraryPath}) =>
      TinyAsrBindings(loadTinyAsrLibrary(libraryPath: libraryPath));

  final DynamicLibrary library;

  // tinyasr.h (26 symbols)
  final TinyAsrVersionDart version;
  final TinyAsrLoadDart load;
  final TinyAsrLoadFileDart loadFile;
  final TinyAsrSetParaDart setPara;
  final TinyAsrSetParaFileDart setParaFile;
  final TinyAsrFreeDart free;
  final TinyAsrChunkMsDart chunkMs;
  final TinyAsrLangCountDart langCount;
  final TinyAsrLangDart lang;
  final TinyAsrSetThreadsDart setThreads;
  final TinyAsrSetParallelForDart setParallelFor;
  final TinyAsrSessionNewDart sessionNew;
  final TinyAsrSessionPushDart sessionPush;
  final TinyAsrSessionFinishDart sessionFinish;
  final TinyAsrSessionLangDart sessionLang;
  final TinyAsrSessionSetContextDart sessionSetContext;
  final TinyAsrSessionFreeDart sessionFree;
  final TinyAsrFileNewDart fileNew;
  final TinyAsrFileSetContextDart fileSetContext;
  final TinyAsrFilePushDart filePush;
  final TinyAsrFileFinishDart fileFinish;
  final TinyAsrFileLangDart fileLang;
  final TinyAsrFileNextDart fileNext;
  final TinyAsrFileProgressDart fileProgress;
  final TinyAsrFilePositionDart filePosition;
  final TinyAsrFileFreeDart fileFree;

  // tinylid.h (13 non-WASM symbols; tinylid_alloc/tinylid_dealloc are WASM-only)
  final TinylidLoadDart lidLoad;
  final TinylidFreeDart lidFree;
  final TinylidNumLanguagesDart lidNumLanguages;
  final TinylidLanguageDart lidLanguage;
  final TinylidPredictDart lidPredict;
  final TinylidSetThreadsDart lidSetThreads;
  final TinylidSetParallelForDart lidSetParallelFor;
  final TinylidPredictParallelDart lidPredictParallel;
  final TinylidDetectDart lidDetect;
  final TinylidRestrictDart lidRestrict;
  final TinylidSetVadDart lidSetVad;
  final TinylidSpeechDart lidSpeech;
  final TinylidLogMelDart lidLogMel;
}
