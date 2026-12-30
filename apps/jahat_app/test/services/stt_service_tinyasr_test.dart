import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/services/ai/tinyasr_model_manager.dart';
import 'package:jahat/services/api.dart';
import 'package:path/path.dart' as p;
import 'package:record/record.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tinyasr_flutter/tinyasr_flutter.dart';

class _FakeTinyAsrNativeBackend implements TinyAsrNativeBackend {
  _FakeTinyAsrNativeBackend({this.transcribeHandler, this.onLoad});

  final List<String> Function(Float32List pcm, String language, int beam)?
  transcribeHandler;

  final void Function(String)? onLoad;

  int loadModelCalls = 0;
  int transcribeFileCalls = 0;
  int? lastBeam;
  String? lastLanguage;
  bool disposed = false;
  String? partialJson;
  String? finalJson;
  int finishCalls = 0;

  @override
  int get version => 10;

  @override
  int get chunkMs => 80;

  @override
  List<String> get supportedLanguages => const <String>['fa', 'en'];

  @override
  void loadModel({
    required String asrPath,
    required String vadPath,
    String? paraPath,
    int threads = 0,
  }) {
    loadModelCalls++;
    onLoad?.call(asrPath);
  }

  @override
  void unloadModel() {}

  @override
  void startSession({
    required String language,
    int beam = 4,
    bool lowCpu = false,
  }) {
    lastLanguage = language;
    lastBeam = beam;
  }

  @override
  String? pushSessionAudio(Float32List pcm) => partialJson;

  @override
  String? finishSession() {
    finishCalls++;
    return finalJson;
  }

  @override
  void closeSession() {}

  @override
  List<String> transcribeFile(
    Float32List pcm, {
    required String language,
    int beam = 4,
  }) {
    transcribeFileCalls++;
    lastLanguage = language;
    lastBeam = beam;
    final handler = transcribeHandler;
    if (handler != null) {
      return handler(pcm, language, beam);
    }
    return <String>[
      jsonEncode(<Map<String, dynamic>>[
        <String, dynamic>{'text': 'سلام', 'start': 0.0, 'end': 0.5},
        <String, dynamic>{'text': 'جهت', 'start': 0.5, 'end': 1.0},
      ]),
    ];
  }

  @override
  void dispose() {
    disposed = true;
  }
}

class _StreamingRecorder implements AudioRecorder {
  final audio = StreamController<Uint8List>.broadcast();
  RecordConfig? config;
  int stopCalls = 0;

  @override
  Future<bool> hasPermission({bool request = true}) async => true;

  @override
  Future<Stream<Uint8List>> startStream(RecordConfig config) async {
    this.config = config;
    return audio.stream;
  }

  @override
  Future<String?> stop() async {
    stopCalls++;
    return null;
  }

  @override
  Future<void> dispose() => audio.close();

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FixedLidBackend implements TinyLidNativeBackend {
  _FixedLidBackend(this.probability);

  final double probability;
  List<String>? candidates;

  @override
  List<String> get supportedLanguages => const ['fa', 'en'];

  @override
  void loadModel({required String modelPath, String? vadPath}) {}

  @override
  void unloadModel() {}

  @override
  TinyLidResult detectLanguage(
    Float32List pcm, {
    required List<String> candidates,
  }) {
    this.candidates = candidates;
    return TinyLidResult(language: 'en', probability: probability);
  }

  @override
  void dispose() {}
}

class _CountingCloudAdapter implements HttpClientAdapter {
  _CountingCloudAdapter({required this.onRequest});

  final Future<ResponseBody> Function(RequestOptions options) onRequest;
  int requestCount = 0;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requestCount++;
    await requestStream?.drain<void>();
    return onRequest(options);
  }

  @override
  void close({bool force = false}) {}
}

Uint8List _buildPcm16Wav(Int16List samples, {int sampleRate = 16000}) {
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
  buffer.setUint32(16, 16, Endian.little);
  buffer.setUint16(20, 1, Endian.little); // PCM
  buffer.setUint16(22, 1, Endian.little); // mono
  buffer.setUint32(24, sampleRate, Endian.little);
  buffer.setUint32(28, sampleRate * 2, Endian.little);
  buffer.setUint16(32, 2, Endian.little);
  buffer.setUint16(34, 16, Endian.little);

  // data chunk
  buffer.setUint8(36, 0x64); // d
  buffer.setUint8(37, 0x61); // a
  buffer.setUint8(38, 0x74); // t
  buffer.setUint8(39, 0x61); // a
  buffer.setUint32(40, dataSize, Endian.little);

  for (var i = 0; i < samples.length; i++) {
    buffer.setInt16(44 + i * 2, samples[i], Endian.little);
  }
  return buffer.buffer.asUint8List();
}

Future<void> _seedInstalledPersianModel(Directory cacheDir) async {
  final rootDir = Directory(
    p.join(cacheDir.path, TinyAsrModelManager.rootDirName),
  );
  final modelsDir = Directory(
    p.join(rootDir.path, TinyAsrModelManager.modelsDirName),
  );
  await modelsDir.create(recursive: true);

  final faFile = File(p.join(modelsDir.path, 'fa.bin'));
  await faFile.writeAsBytes(<int>[1, 2, 3, 4], flush: true);

  final vadFile = File(p.join(rootDir.path, TinyAsrModelManager.vadFileName));
  await vadFile.writeAsBytes(<int>[5, 6, 7, 8], flush: true);

  SharedPreferences.setMockInitialValues(<String, Object>{
    TinyAsrModelManager.prefsActiveLangKey: 'fa',
    TinyAsrModelManager.prefsDownloadedPacksKey: jsonEncode(<String, dynamic>{
      'fa': <String, dynamic>{
        'packId': 'fa',
        'version': '1.0.0',
        'fileName': 'fa.bin',
        'languages': <String>['fa'],
        'sizeBytes': 4,
        'sha256': 'c' * 64,
        'installedAt': '2026-12-30T00:00:00Z',
      },
    }),
  });
}

Future<void> _enableTinyLid(Directory cacheDir) async {
  await _seedInstalledPersianModel(cacheDir);
  final root = p.join(cacheDir.path, TinyAsrModelManager.rootDirName);
  final models = p.join(root, TinyAsrModelManager.modelsDirName);
  await File(p.join(models, 'en.bin')).writeAsBytes([1, 2, 3, 4]);
  await File(p.join(root, TinyAsrModelManager.lidFileName)).writeAsBytes([1]);
  final prefs = await SharedPreferences.getInstance();
  final packs = jsonDecode(
    prefs.getString(TinyAsrModelManager.prefsDownloadedPacksKey)!,
  ) as Map<String, dynamic>;
  packs['en'] = {
    ...(packs['fa'] as Map<String, dynamic>),
    'packId': 'en',
    'fileName': 'en.bin',
    'languages': ['en'],
  };
  await prefs.setString(
    TinyAsrModelManager.prefsDownloadedPacksKey,
    jsonEncode(packs),
  );
  await prefs.setBool(TinyAsrModelManager.prefsAutoDetectEnabledKey, true);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    tempDir = await Directory.systemTemp.createTemp('stt_tinyasr_test_');
  });

  tearDown(() async {
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
  });

  ({
    SttService stt,
    TinyAsrModelManager manager,
    _CountingCloudAdapter sttCloudAdapter,
    _CountingCloudAdapter aiApiAdapter,
  })
  createService({
    required TinyAsrNativeBackend backend,
    AudioRecorder? recorder,
    TinyLidNativeBackend? lidBackend,
    Future<ResponseBody> Function(RequestOptions options)? sttCloudHandler,
    Future<ResponseBody> Function(RequestOptions options)? aiApiHandler,
  }) {
    final sttCloudAdapter = _CountingCloudAdapter(
      onRequest:
          sttCloudHandler ??
          (options) async => ResponseBody.fromString(
            jsonEncode(<String, dynamic>{
              'text': 'cloud fallback text',
              'language': 'fa',
            }),
            200,
            headers: <String, List<String>>{
              Headers.contentTypeHeader: <String>['application/json'],
            },
          ),
    );
    final sttDio = Dio();
    sttDio.httpClientAdapter = sttCloudAdapter;

    final aiApiAdapter = _CountingCloudAdapter(
      onRequest:
          aiApiHandler ??
          (options) async => ResponseBody.fromString(
            jsonEncode(<String, dynamic>{
              'text': 'ai api fallback text',
              'language': 'fa',
            }),
            200,
            headers: <String, List<String>>{
              Headers.contentTypeHeader: <String>['application/json'],
            },
          ),
    );
    final aiDio = Dio(BaseOptions(baseUrl: ApiEndpoints.aiBaseUrl));
    aiDio.httpClientAdapter = aiApiAdapter;
    final aiApi = AiApi(CoreApiClient(customAiDio: aiDio));

    final managerDio = Dio(BaseOptions(baseUrl: 'https://api.example.test'));
    final manager = TinyAsrModelManager(
      dio: managerDio,
      cacheDirectoryProvider: () async => tempDir,
      prefsProvider: SharedPreferences.getInstance,
    );

    final engine = TinyAsrEngine(backend: backend, useIsolate: false);

    final stt = SttService(
      aiApi,
      config: const AiSpeechConfig(
        sttApiUrl: 'https://cloud.example.test/v1/audio/transcriptions',
      ),
      dio: sttDio,
      recorder: recorder,
      modelManager: manager,
      tinyAsrEngine: engine,
      tinyLidDetector: lidBackend == null
          ? null
          : TinyLidDetector(backend: lidBackend),
    );

    return (
      stt: stt,
      manager: manager,
      sttCloudAdapter: sttCloudAdapter,
      aiApiAdapter: aiApiAdapter,
    );
  }

  group('SttService TinyASR integration (P5-2)', () {
    test('live speech yields a partial and the owning caller receives the polished result', () async {
      await _seedInstalledPersianModel(tempDir);
      final backend = _FakeTinyAsrNativeBackend()
        ..partialJson = '[{"type":"partial","open":[{"text":"سلام","start":0.0,"end":0.3}],"tail":[]}]'
        ..finalJson =
            '[{"type":"commit","words":[{"text":"سلام","start":0.0,"end":0.3},{"text":"جهت.","start":0.3,"end":0.7}]}]';
      final recorder = _StreamingRecorder();
      final env = createService(backend: backend, recorder: recorder);
      addTearDown(() async {
        await env.stt.dispose();
        env.manager.dispose();
      });
      final owner = Object();
      final other = Object();
      final partial = Completer<String>();

      await env.stt.startListening(
        owner: owner,
        onPartialResult: partial.complete,
      );
      await expectLater(env.stt.startListening(owner: other), throwsStateError);
      await env.stt.cancelListening(owner: other);
      expect((await env.stt.stopListening(owner: other)).text, isEmpty);
      expect(recorder.stopCalls, 0);
      expect(recorder.config?.encoder, AudioEncoder.pcm16bits);
      expect(recorder.config?.sampleRate, 16000);
      expect(recorder.config?.numChannels, 1);

      recorder.audio.add(Uint8List(3200));
      expect(await partial.future, 'سلام');
      final result = await env.stt.stopListening(owner: owner);

      expect(result.text, 'سلام جهت.');
      expect(backend.lastBeam, 4);
      expect(backend.finishCalls, 1);
      expect(backend.transcribeFileCalls, 0);
      expect(recorder.stopCalls, 1);
      expect(env.stt.hasActiveLiveSession, isFalse);
      expect(env.sttCloudAdapter.requestCount, 0);
      expect(env.aiApiAdapter.requestCount, 0);
    });

    group('TinyLID live language switch', () {
      for (final scenario in [
        'confident',
        'uncertain',
        'empty decode',
        'failed model load',
      ]) {
        test(scenario, () async {
          await _enableTinyLid(tempDir);
          final backend =
              _FakeTinyAsrNativeBackend(
                  onLoad: (path) {
                    if (scenario == 'failed model load' &&
                        p.basename(path) == 'en.bin') {
                      throw const TinyAsrModelLoadException(
                        'English model could not load',
                      );
                    }
                  },
                  transcribeHandler: (_, language, beam) {
                    expect(language, 'en');
                    expect(beam, 4);
                    return scenario == 'empty decode'
                        ? []
                        : ['[{"text":"Hello.","start":0.0,"end":0.5}]'];
                  },
                )
                ..partialJson = '[{"type":"partial","open":[{"text":"سلام","start":0.0,"end":0.3}]}]'
                ..finalJson =
                    '[{"type":"commit","words":[{"text":"سلام.","start":0.0,"end":0.5}]}]';
          final recorder = _StreamingRecorder();
          final lidBackend = _FixedLidBackend(
            scenario == 'uncertain' ? 0.27 : 0.9,
          );
          final env = createService(
            backend: backend,
            recorder: recorder,
            lidBackend: lidBackend,
          );
          addTearDown(() async {
            await env.stt.dispose();
            env.manager.dispose();
          });

          final partial = Completer<void>();
          await env.stt.startListening(
            onPartialResult: (_) => partial.complete(),
          );
          recorder.audio.add(Uint8List(3200));
          await partial.future;
          final result = await env.stt.stopListening();

          expect(lidBackend.candidates, unorderedEquals(['fa', 'en']));
          expect(result.text, scenario == 'confident' ? 'Hello.' : 'سلام.');
          expect(result.language, scenario == 'confident' ? 'en' : 'fa');
          expect(env.sttCloudAdapter.requestCount, 0);
          expect(env.aiApiAdapter.requestCount, 0);

          if (scenario == 'uncertain') expect(backend.transcribeFileCalls, 0);
          if (scenario == 'failed model load') {
            expect(backend.loadModelCalls, 2);
            await env.stt.startListening();
            expect(backend.loadModelCalls, 3);
            expect(backend.lastLanguage, 'fa');
            await env.stt.cancelListening();
          }
        });
      }
    });

    test('transcribeFile throws TinyAsrModelRequiredException and makes zero cloud calls when no model is installed', () async {
      final wavFile = File(p.join(tempDir.path, 'sample.wav'));
      await wavFile.writeAsBytes(
        _buildPcm16Wav(Int16List.fromList(<int>[0, 100, -100, 0])),
      );

      final backend = _FakeTinyAsrNativeBackend();
      final env = createService(backend: backend);
      addTearDown(() async {
        await env.stt.dispose();
        env.manager.dispose();
      });

      await expectLater(
        env.stt.transcribeFile(
          wavFile.path,
          options: const SttOptions(language: 'fa'),
        ),
        throwsA(
          isA<TinyAsrModelRequiredException>().having(
            (e) => e.suggestedLanguage,
            'suggestedLanguage',
            'fa',
          ),
        ),
      );

      expect(env.sttCloudAdapter.requestCount, equals(0));
      expect(env.aiApiAdapter.requestCount, equals(0));
      expect(backend.transcribeFileCalls, equals(0));
    });

    test('startListening throws TinyAsrModelRequiredException and makes zero cloud calls when no model is installed', () async {
      final backend = _FakeTinyAsrNativeBackend();
      final env = createService(backend: backend);
      addTearDown(() async {
        await env.stt.dispose();
        env.manager.dispose();
      });

      await expectLater(
        env.stt.startListening(options: const SttOptions(language: 'en')),
        throwsA(
          isA<TinyAsrModelRequiredException>().having(
            (e) => e.suggestedLanguage,
            'suggestedLanguage',
            'en',
          ),
        ),
      );

      expect(env.sttCloudAdapter.requestCount, equals(0));
      expect(env.aiApiAdapter.requestCount, equals(0));
      expect(backend.loadModelCalls, equals(0));
    });

    test('valid local PCM16 WAV transcribes locally via TinyAsrEngine with beam=4 and zero cloud calls', () async {
      await _seedInstalledPersianModel(tempDir);

      final wavFile = File(p.join(tempDir.path, 'speech.wav'));
      await wavFile.writeAsBytes(
        _buildPcm16Wav(Int16List.fromList(List<int>.filled(320, 500))),
      );

      final backend = _FakeTinyAsrNativeBackend();
      final env = createService(backend: backend);
      addTearDown(() async {
        await env.stt.dispose();
        env.manager.dispose();
      });

      final result = await env.stt.transcribeFile(
        wavFile.path,
        options: const SttOptions(language: 'fa'),
      );

      expect(result.text, equals('سلام جهت'));
      expect(result.language, equals('fa'));
      expect(backend.loadModelCalls, equals(1));
      expect(backend.transcribeFileCalls, equals(1));
      expect(backend.lastBeam, equals(4));
      expect(backend.lastLanguage, equals('fa'));
      expect(env.sttCloudAdapter.requestCount, equals(0));
      expect(env.aiApiAdapter.requestCount, equals(0));
    });

    test('local TinyASR runtime failure falls back to cloud API STT and returns fallback transcript', () async {
      await _seedInstalledPersianModel(tempDir);

      final wavFile = File(p.join(tempDir.path, 'fail_local.wav'));
      await wavFile.writeAsBytes(
        _buildPcm16Wav(Int16List.fromList(List<int>.filled(160, 250))),
      );

      final backend = _FakeTinyAsrNativeBackend(
        transcribeHandler: (_, _, _) =>
            throw const TinyAsrException('Simulated native runtime crash'),
      );

      final env = createService(
        backend: backend,
        sttCloudHandler: (options) async {
          throw DioException.connectionError(
            requestOptions: options,
            reason: 'Primary cloud URL unavailable',
          );
        },
        aiApiHandler: (options) async {
          expect(options.path, ApiEndpoints.aiStt);
          expect(options.contentType, Headers.jsonContentType);
          final payload = options.data as Map<String, dynamic>;
          expect(payload['filename'], 'fail_local.wav');
          expect(payload['language'], 'fa');
          expect(
            base64Decode(payload['audioBase64'] as String),
            await wavFile.readAsBytes(),
          );
          return ResponseBody.fromString(
            jsonEncode(<String, dynamic>{
              'text': 'متن بازیابی‌شده از سرور',
              'language': 'fa',
            }),
            200,
            headers: <String, List<String>>{
              Headers.contentTypeHeader: <String>['application/json'],
            },
          );
        },
      );
      addTearDown(() async {
        await env.stt.dispose();
        env.manager.dispose();
      });

      final result = await env.stt.transcribeFile(
        wavFile.path,
        options: const SttOptions(language: 'fa'),
      );

      expect(backend.transcribeFileCalls, equals(1));
      expect(env.sttCloudAdapter.requestCount, equals(1));
      expect(env.aiApiAdapter.requestCount, equals(1));
      expect(result.text, equals('متن بازیابی‌شده از سرور'));
    });

    test('unsupported file format (.m4a without pcmFileDecoder) falls back to cloud API STT when model is installed', () async {
      await _seedInstalledPersianModel(tempDir);

      final m4aFile = File(p.join(tempDir.path, 'voice_note.m4a'));
      await m4aFile.writeAsBytes(<int>[0, 0, 0, 28, 102, 116, 121, 112]);

      final backend = _FakeTinyAsrNativeBackend();
      final env = createService(
        backend: backend,
        sttCloudHandler: (options) async => ResponseBody.fromString(
          jsonEncode(<String, dynamic>{
            'text': 'cloud m4a transcript',
            'language': 'fa',
          }),
          200,
          headers: <String, List<String>>{
            Headers.contentTypeHeader: <String>['application/json'],
          },
        ),
      );
      addTearDown(() async {
        await env.stt.dispose();
        env.manager.dispose();
      });

      final result = await env.stt.transcribeFile(
        m4aFile.path,
        options: const SttOptions(language: 'fa'),
      );

      expect(backend.transcribeFileCalls, equals(0));
      expect(env.sttCloudAdapter.requestCount, equals(1));
      expect(result.text, equals('cloud m4a transcript'));
    });
  });
}
