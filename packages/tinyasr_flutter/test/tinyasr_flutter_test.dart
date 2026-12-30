import 'dart:typed_data';

import 'package:test/test.dart';
import 'package:tinyasr_flutter/tinyasr_flutter.dart';

class _FakeTinyAsrBackend implements TinyAsrNativeBackend {
  final List<String> callLog = <String>[];
  String? nextPushJson;
  String? nextFinishJson;
  List<String> nextFileJsonChunks = const <String>[];
  bool modelLoaded = false;
  bool sessionOpen = false;
  String? activeLang;
  int? lastBeam;

  @override
  int get version => tinyAsrExpectedAbiVersion;

  @override
  int get chunkMs => modelLoaded ? 480 : 0;

  @override
  List<String> get supportedLanguages =>
      modelLoaded ? const ['fa', 'en'] : const [];

  @override
  void loadModel({
    required String asrPath,
    required String vadPath,
    String? paraPath,
    int threads = 0,
  }) {
    if (sessionOpen) {
      callLog.add('closeSession(auto)');
      sessionOpen = false;
    }
    if (modelLoaded) {
      callLog.add('unloadModel(auto)');
    }
    callLog.add('loadModel($asrPath,$vadPath,$paraPath,$threads)');
    modelLoaded = true;
  }

  @override
  void unloadModel() {
    if (sessionOpen) {
      closeSession();
    }
    callLog.add('unloadModel');
    modelLoaded = false;
  }

  @override
  void startSession({
    required String language,
    int beam = 4,
    bool lowCpu = false,
  }) {
    if (sessionOpen) {
      closeSession();
    }
    callLog.add('startSession($language,beam=$beam,lowCpu=$lowCpu)');
    sessionOpen = true;
    activeLang = language;
    lastBeam = beam;
  }

  @override
  String? pushSessionAudio(Float32List pcm) {
    callLog.add('pushSessionAudio(${pcm.length})');
    return nextPushJson;
  }

  @override
  String? finishSession() {
    callLog.add('finishSession');
    sessionOpen = false;
    activeLang = null;
    return nextFinishJson;
  }

  @override
  void closeSession() {
    callLog.add('closeSession');
    sessionOpen = false;
    activeLang = null;
  }

  @override
  List<String> transcribeFile(
    Float32List pcm, {
    required String language,
    int beam = 4,
  }) {
    callLog.add('transcribeFile(${pcm.length},lang=$language,beam=$beam)');
    return nextFileJsonChunks;
  }

  @override
  void dispose() {
    callLog.add('dispose');
    unloadModel();
  }
}

class _FakeTinyLidBackend implements TinyLidNativeBackend {
  final List<String> callLog = <String>[];
  String? lastFormattedCandidates;
  TinyLidResult? nextResult;
  bool modelLoaded = false;

  @override
  void loadModel({required String modelPath, String? vadPath}) {
    callLog.add('loadModel($modelPath,$vadPath)');
    modelLoaded = true;
  }

  @override
  void unloadModel() {
    callLog.add('unloadModel');
    modelLoaded = false;
  }

  @override
  List<String> get supportedLanguages =>
      modelLoaded ? const ['fa', 'en', 'ar'] : const [];

  @override
  TinyLidResult? detectLanguage(
    Float32List pcm, {
    required List<String> candidates,
  }) {
    lastFormattedCandidates = formatTinyLidCandidates(candidates);
    callLog.add('detectLanguage(${pcm.length},$lastFormattedCandidates)');
    return nextResult;
  }

  @override
  void dispose() {
    callLog.add('dispose');
    unloadModel();
  }
}

Uint8List _buildPcm16Wav({
  required int sampleRate,
  required int channels,
  required List<int> samples,
}) {
  final dataSize = samples.length * 2;
  final totalSize = 44 + dataSize;
  final bytes = Uint8List(totalSize);
  final view = ByteData.sublistView(bytes);

  void writeAscii(int offset, String text) {
    for (var i = 0; i < text.length; i++) {
      bytes[offset + i] = text.codeUnitAt(i);
    }
  }

  writeAscii(0, 'RIFF');
  view.setUint32(4, totalSize - 8, Endian.little);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, Endian.little);
  view.setUint16(20, 1, Endian.little); // PCM
  view.setUint16(22, channels, Endian.little);
  view.setUint32(24, sampleRate, Endian.little);
  view.setUint32(28, sampleRate * channels * 2, Endian.little);
  view.setUint16(32, channels * 2, Endian.little);
  view.setUint16(34, 16, Endian.little);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, Endian.little);

  for (var i = 0; i < samples.length; i++) {
    view.setInt16(44 + i * 2, samples[i], Endian.little);
  }
  return bytes;
}

void main() {
  group('audio_utils', () {
    test('pcm16ToFloat32 normalizes and handles extremes', () {
      final input = Int16List.fromList(<int>[-32768, -16384, 0, 16384, 32767]);
      final out = pcm16ToFloat32(input);

      expect(out.length, 5);
      expect(out[0], closeTo(-1.0, 1e-6));
      expect(out[1], closeTo(-0.5, 1e-6));
      expect(out[2], closeTo(0.0, 1e-6));
      expect(out[3], closeTo(0.5, 1e-6));
      expect(out[4], closeTo(32767 / 32768.0, 1e-6));
      for (final sample in out) {
        expect(sample, inInclusiveRange(-1.0, 1.0));
      }
    });

    test(
      'pcm16BytesToInt16 decodes little-endian and ignores trailing odd byte',
      () {
        final bytes = Uint8List.fromList(<int>[
          0x00,
          0x80,
          0xFF,
          0x7F,
          0x01,
          0x00,
          0xAA,
        ]);
        final decoded = pcm16BytesToInt16(bytes);
        expect(decoded, equals(Int16List.fromList(<int>[-32768, 32767, 1])));
      },
    );

    test('parsePcm16Wav parses mono and downmixes stereo', () {
      final monoWav = _buildPcm16Wav(
        sampleRate: 16000,
        channels: 1,
        samples: <int>[100, -200, 300],
      );
      final parsedMono = parsePcm16Wav(monoWav);
      expect(parsedMono.sampleRate, 16000);
      expect(parsedMono.channels, 1);
      expect(
        parsedMono.samples,
        equals(Int16List.fromList(<int>[100, -200, 300])),
      );

      final stereoWav = _buildPcm16Wav(
        sampleRate: 16000,
        channels: 2,
        samples: <int>[1000, 3000, -4000, -2000],
      );
      final parsedStereo = parsePcm16Wav(stereoWav);
      expect(parsedStereo.channels, 2);
      expect(
        parsedStereo.samples,
        equals(Int16List.fromList(<int>[2000, -3000])),
      );
    });

    test('parsePcm16Wav throws FormatException on invalid header', () {
      expect(
        () => parsePcm16Wav(Uint8List(10)),
        throwsA(isA<FormatException>()),
      );
    });
  });

  group('events & TinyAsrTranscriptAssembler', () {
    test('parseTinyAsrEvents decodes commit, partial, replace, and eou', () {
      const json = '''
[
  {"type":"commit","words":[{"text":"سلام","start":0.1,"end":0.4}]},
  {"type":"partial","open":[{"text":"خوبی","start":0.5,"end":0.8}],"tail":[{"text":"دوست","start":0.8,"end":1.0}]},
  {"type":"eou","at":1.2,"p":0.91},
  {"type":"future_unknown_event","foo":"bar"}
]
''';
      final events = parseTinyAsrEvents(json);
      expect(events.length, 3);
      expect(events[0], isA<TinyAsrCommitEvent>());
      expect(events[1], isA<TinyAsrPartialEvent>());
      expect(events[2], isA<TinyAsrEouEvent>());

      final eou = events[2] as TinyAsrEouEvent;
      expect(eou.at, closeTo(1.2, 1e-6));
      expect(eou.probability, closeTo(0.91, 1e-6));
    });

    test(
      'TinyAsrTranscriptAssembler preserves ZWNJ and handles replace + join',
      () {
        final assembler = TinyAsrTranscriptAssembler();
        assembler.applyJson(
          '[{"type":"commit","words":[{"text":"می\u200cروم","start":0.0,"end":0.5}]},'
          '{"type":"partial","open":[{"text":"به","start":0.5,"end":0.7}],"tail":[{"text":"خانه","start":0.7,"end":1.0}]}]',
        );
        expect(assembler.committedText, 'می\u200cروم');
        expect(assembler.partialText, 'می\u200cروم به خانه');

        assembler.applyJson(
          '[{"type":"replace","words":['
          '{"text":"می\u200cروم","start":0.0,"end":0.5},'
          '{"text":"خانه.","start":0.5,"end":1.0},'
          '{"text":"\\n","start":1.0,"end":1.0,"join":true},'
          '{"text":"ممنون","start":1.1,"end":1.5}'
          ']}]',
        );
        expect(assembler.committedText, 'می\u200cروم خانه.\nممنون');
        expect(assembler.openWords, isEmpty);
        expect(assembler.tailWords, isEmpty);
      },
    );

    test('parseTinyAsrFileWords parses JSON word arrays safely', () {
      final words = parseTinyAsrFileWords(
        '[{"text":"Hello,","start":0.52,"end":0.9},{"text":"world","start":0.95,"end":1.3}]',
      );
      expect(words.length, 2);
      expect(joinTinyAsrWords(words), 'Hello, world');
      expect(parseTinyAsrFileWords('not-json'), isEmpty);
      expect(parseTinyAsrFileWords('   '), isEmpty);
    });
  });

  group('TinyAsrEngine', () {
    test(
      'enforces single-session disposal across language switches and streaming',
      () async {
        final backend = _FakeTinyAsrBackend();
        final engine = TinyAsrEngine(backend: backend);
        final emitted = <TinyAsrPartialUpdate>[];
        final sub = engine.partials.listen(emitted.add);

        expect(await engine.getVersion(), 10);

        await engine.loadModel(
          asrPath: '/tmp/fa.tzf',
          vadPath: '/tmp/vad.onnx',
        );
        expect(engine.isModelLoaded, isTrue);
        expect(engine.supportedLanguages, equals(<String>['fa', 'en']));

        // Start first session (fa)
        await engine.startStream(language: 'fa', beam: 4);
        expect(engine.isStreaming, isTrue);
        expect(engine.activeLanguage, 'fa');

        // Starting a second session closes the first one before opening the new one
        await engine.startStream(language: 'en', beam: 4);
        expect(engine.activeLanguage, 'en');
        expect(
          backend.callLog,
          containsAllInOrder(<String>[
            'startSession(fa,beam=4,lowCpu=false)',
            'closeSession',
            'startSession(en,beam=4,lowCpu=false)',
          ]),
        );

        // Push audio and emit partial update
        backend.nextPushJson =
            '[{"type":"partial","open":[{"text":"Hello","start":0.0,"end":0.3}],"tail":[]}]';
        final partial = await engine.pushPcm16(
          Int16List.fromList(<int>[0, 1000, -1000]),
        );
        expect(partial?.partialText, 'Hello');
        await Future<void>.delayed(Duration.zero);
        expect(emitted.length, 1);
        expect(emitted.first.partialText, 'Hello');

        // Finish stream runs second-pass decode (beam=4)
        backend.nextFinishJson =
            '[{"type":"commit","words":[{"text":"Hello","start":0.0,"end":0.3},{"text":"world.","start":0.3,"end":0.7}]}]';
        final result = await engine.finishStream();
        expect(result.language, 'en');
        expect(result.text, 'Hello world.');
        expect(result.isSecondPass, isTrue);
        expect(result.durationSeconds, closeTo(0.7, 1e-6));
        expect(engine.isStreaming, isFalse);

        // File mode transcription
        backend.nextFileJsonChunks = const <String>[
          '[{"text":"One","start":0.0,"end":0.2}]',
          '[{"text":"two","start":0.3,"end":0.5}]',
        ];
        final fileResult = await engine.transcribePcm16(
          Int16List.fromList(<int>[10, 20, 30]),
          language: 'en',
        );
        expect(fileResult.text, 'One two');
        expect(fileResult.words.length, 2);

        await sub.cancel();
        await engine.dispose();
        expect(engine.isDisposed, isTrue);
        expect(
          () => engine.startStream(language: 'fa'),
          throwsA(isA<TinyAsrException>()),
        );
      },
    );
  });

  group('TinyLidDetector', () {
    test('formats candidates and returns detection result', () async {
      final backend = _FakeTinyLidBackend();
      final detector = TinyLidDetector(backend: backend);

      expect(
        formatTinyLidCandidates(<String>[' fa ', 'en', 'fa', '']),
        'fa,en',
      );

      await detector.loadModel(modelPath: '/tmp/tinylid.bin');
      backend.nextResult = const TinyLidResult(
        language: 'fa',
        probability: 0.94,
      );

      final result = await detector.detectLanguage(
        Int16List.fromList(<int>[100, -100, 200]),
        candidates: <String>['fa', 'en', 'fa'],
      );
      expect(
        result,
        equals(const TinyLidResult(language: 'fa', probability: 0.94)),
      );
      expect(backend.lastFormattedCandidates, 'fa,en');

      // Empty audio returns null safely without calling native backend.
      final emptyResult = await detector.detectLanguage(
        Int16List(0),
        candidates: <String>['fa', 'en'],
      );
      expect(emptyResult, isNull);

      await detector.dispose();
      expect(detector.isDisposed, isTrue);
    });
  });
}
