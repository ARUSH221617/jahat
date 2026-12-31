import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:tinyasr_flutter/tinyasr_flutter.dart';

Uint8List _buildPcm16Wav({
  required int sampleRate,
  required int channels,
  required List<int> interleavedSamples,
  int audioFormat = 1,
  int bitsPerSample = 16,
  List<int>? extraChunkBytes,
}) {
  final builder = BytesBuilder();
  final dataByteLen = interleavedSamples.length * 2;

  void writeUint16(int v) {
    final bd = ByteData(2)..setUint16(0, v, Endian.little);
    builder.add(bd.buffer.asUint8List());
  }

  void writeUint32(int v) {
    final bd = ByteData(4)..setUint32(0, v, Endian.little);
    builder.add(bd.buffer.asUint8List());
  }

  void writeInt16(int v) {
    final bd = ByteData(2)..setInt16(0, v, Endian.little);
    builder.add(bd.buffer.asUint8List());
  }

  final extraChunkSize = extraChunkBytes == null
      ? 0
      : 8 + extraChunkBytes.length + (extraChunkBytes.length.isOdd ? 1 : 0);
  final riffSize = 4 + 24 + extraChunkSize + 8 + dataByteLen;

  builder.add(ascii.encode('RIFF'));
  writeUint32(riffSize);
  builder.add(ascii.encode('WAVE'));

  builder.add(ascii.encode('fmt '));
  writeUint32(16);
  writeUint16(audioFormat);
  writeUint16(channels);
  writeUint32(sampleRate);
  writeUint32(sampleRate * channels * (bitsPerSample ~/ 8));
  writeUint16(channels * (bitsPerSample ~/ 8));
  writeUint16(bitsPerSample);

  if (extraChunkBytes != null) {
    builder.add(ascii.encode('JUNK'));
    writeUint32(extraChunkBytes.length);
    builder.add(extraChunkBytes);
    if (extraChunkBytes.length.isOdd) {
      builder.addByte(0);
    }
  }

  builder.add(ascii.encode('data'));
  writeUint32(dataByteLen);
  for (final s in interleavedSamples) {
    writeInt16(s);
  }

  return builder.toBytes();
}

class _FakeTinyLidBackend implements TinyLidNativeBackend {
  bool loaded = false;
  bool disposed = false;
  int loadCalls = 0;
  int unloadCalls = 0;
  Float32List? lastPcm;
  List<String>? lastCandidates;
  List<String> languagesToReturn = const ['fa', 'en', 'ar'];
  TinyLidResult? resultToReturn;

  @override
  List<String> get supportedLanguages => loaded ? languagesToReturn : const [];

  @override
  void loadModel({required String modelPath, String? vadPath}) {
    loadCalls++;
    loaded = true;
  }

  @override
  void unloadModel() {
    unloadCalls++;
    loaded = false;
  }

  @override
  TinyLidResult? detectLanguage(
    Float32List pcm, {
    required List<String> candidates,
  }) {
    lastPcm = pcm;
    lastCandidates = candidates;
    return resultToReturn;
  }

  @override
  void dispose() {
    unloadModel();
    disposed = true;
  }
}

class _FakeTinyAsrBackend implements TinyAsrNativeBackend {
  bool loaded = false;
  bool sessionOpen = false;
  bool disposed = false;
  int closeSessionCalls = 0;
  int startSessionCalls = 0;
  String? lastLanguage;
  int? lastBeam;
  Float32List? lastFilePcm;

  final List<String?> pushResponses = [];
  String? finishResponse;
  List<String> fileResponses = [];

  @override
  int get version => 10;

  @override
  int get chunkMs => loaded ? 80 : 0;

  @override
  List<String> get supportedLanguages => loaded ? const ['fa', 'en'] : const [];

  @override
  void loadModel({
    required String asrPath,
    required String vadPath,
    String? paraPath,
    int threads = 0,
  }) {
    loaded = true;
  }

  @override
  void unloadModel() {
    closeSession();
    loaded = false;
  }

  @override
  void startSession({
    required String language,
    int beam = 4,
    bool lowCpu = false,
  }) {
    startSessionCalls++;
    lastLanguage = language;
    lastBeam = beam;
    sessionOpen = true;
  }

  @override
  String? pushSessionAudio(Float32List pcm) {
    if (!sessionOpen) {
      throw const TinyAsrException('No active session');
    }
    if (pushResponses.isEmpty) return null;
    return pushResponses.removeAt(0);
  }

  @override
  String? finishSession() {
    sessionOpen = false;
    return finishResponse;
  }

  @override
  void closeSession() {
    if (sessionOpen) {
      closeSessionCalls++;
      sessionOpen = false;
    }
  }

  @override
  List<String> transcribeFile(
    Float32List pcm, {
    required String language,
    int beam = 4,
  }) {
    lastFilePcm = pcm;
    lastLanguage = language;
    lastBeam = beam;
    return fileResponses;
  }

  @override
  void dispose() {
    unloadModel();
    disposed = true;
  }
}

void main() {
  group('audio_utils', () {
    test('pcm16ToFloat32 normalizes boundaries and zero accurately', () {
      final samples = Int16List.fromList([-32768, 0, 16384, 32767]);
      final floats = pcm16ToFloat32(samples);

      expect(floats.length, 4);
      expect(floats[0], -1.0);
      expect(floats[1], 0.0);
      expect(floats[2], closeTo(0.5, 1e-5));
      expect(floats[3], closeTo(32767 / 32768.0, 1e-5));
      expect(floats.every((v) => v >= -1.0 && v <= 1.0), isTrue);
    });

    test('pcm16BytesToInt16 decodes little-endian and ignores trailing odd byte', () {
      final bytes = Uint8List.fromList([
        0x00, 0x80, // -32768
        0xFF, 0x7F, // 32767
        0x01, 0x00, // 1
        0xAA, // trailing odd byte ignored
      ]);

      final decoded = pcm16BytesToInt16(bytes);
      expect(decoded, equals(Int16List.fromList([-32768, 32767, 1])));
      expect(pcm16BytesToInt16(Uint8List(1)), isEmpty);

      final floats = pcm16BytesToFloat32(bytes);
      expect(floats[0], -1.0);
      expect(floats[2], closeTo(1 / 32768.0, 1e-6));
    });

    test('parsePcm16Wav parses mono and downmixes stereo with odd JUNK chunk', () {
      final monoBytes = _buildPcm16Wav(
        sampleRate: 16000,
        channels: 1,
        interleavedSamples: [100, -200, 300],
        extraChunkBytes: [1, 2, 3], // odd length -> tests padding alignment
      );
      final mono = parsePcm16Wav(monoBytes);
      expect(mono.sampleRate, 16000);
      expect(mono.channels, 1);
      expect(mono.samples, equals(Int16List.fromList([100, -200, 300])));

      final stereoBytes = _buildPcm16Wav(
        sampleRate: 16000,
        channels: 2,
        interleavedSamples: [1000, 3000, -400, -800],
      );
      final stereo = parsePcm16Wav(stereoBytes);
      expect(stereo.channels, 2);
      expect(stereo.samples, equals(Int16List.fromList([2000, -600])));
    });

    test('parsePcm16Wav throws FormatException on invalid headers and formats', () {
      expect(() => parsePcm16Wav(Uint8List(10)), throwsFormatException);

      final badHeader = _buildPcm16Wav(
        sampleRate: 16000,
        channels: 1,
        interleavedSamples: [0],
      );
      badHeader[0] = 88; // 'X' instead of 'R'
      expect(() => parsePcm16Wav(badHeader), throwsFormatException);

      final floatWav = _buildPcm16Wav(
        sampleRate: 16000,
        channels: 1,
        interleavedSamples: [0],
        audioFormat: 3, // IEEE float instead of PCM16
      );
      expect(() => parsePcm16Wav(floatWav), throwsFormatException);
    });
  });

  group('events & transcript assembler', () {
    test('parseTinyAsrEvents decodes commit, replace, partial, eou and skips unknown', () {
      final raw = jsonEncode([
        {
          'type': 'commit',
          'words': [
            {'text': 'سلام', 'start': 0.1, 'end': 0.5},
          ],
        },
        {
          'type': 'partial',
          'open': [
            {'text': 'می\u200cخواهم', 'start': 0.6, 'end': 1.0},
          ],
          'tail': [
            {'text': 'بگویم', 'start': 1.0, 'end': 1.2},
          ],
        },
        {'type': 'eou', 'at': 1.25, 'p': 0.92},
        {'type': 'future_abi_event', 'foo': 123},
        {
          'type': 'replace',
          'words': [
            {'text': 'سلام', 'start': 0.1, 'end': 0.5},
            {'text': '\n', 'start': 0.5, 'end': 0.5, 'join': true},
            {'text': 'جهت', 'start': 0.6, 'end': 0.9},
          ],
        },
      ]);

      final events = parseTinyAsrEvents(raw);
      expect(events.length, 4);
      expect(events[0], isA<TinyAsrCommitEvent>());
      expect(events[1], isA<TinyAsrPartialEvent>());
      expect(events[2], isA<TinyAsrEouEvent>());
      expect(events[3], isA<TinyAsrReplaceEvent>());

      final eou = events[2] as TinyAsrEouEvent;
      expect(eou.at, 1.25);
      expect(eou.probability, 0.92);

      expect(parseTinyAsrEvents(null), isEmpty);
      expect(parseTinyAsrEvents('   '), isEmpty);
      expect(parseTinyAsrEvents('{bad json'), isEmpty);
    });

    test('joinTinyAsrWords preserves Persian ZWNJ and honors join flag', () {
      const words = [
        TinyAsrWord(text: 'می\u200cخواهم', start: 0.0, end: 0.4),
        TinyAsrWord(text: 'یاد', start: 0.5, end: 0.7),
        TinyAsrWord(text: 'بگیرم', start: 0.7, end: 1.0),
        TinyAsrWord(text: '!', start: 1.0, end: 1.05, join: true),
        TinyAsrWord(text: '\n', start: 1.05, end: 1.05, join: true),
        TinyAsrWord(text: 'جهت', start: 1.1, end: 1.4),
      ];

      expect(joinTinyAsrWords(words), 'می\u200cخواهم یاد بگیرم!\nجهت');
    });

    test('TinyAsrTranscriptAssembler tracks state transitions and reset', () {
      final assembler = TinyAsrTranscriptAssembler();

      assembler.applyJson(
        jsonEncode([
          {
            'type': 'partial',
            'open': [
              {'text': 'درود', 'start': 0.0, 'end': 0.2},
            ],
            'tail': [
              {'text': 'بر', 'start': 0.2, 'end': 0.3},
            ],
          },
          {'type': 'eou', 'at': 0.35, 'p': 0.8},
        ]),
      );

      expect(assembler.committedText, '');
      expect(assembler.partialText, 'درود بر');
      expect(assembler.endOfUtteranceAt, 0.35);
      expect(assembler.endOfUtteranceProbability, 0.8);

      final snapshot = assembler.toPartialUpdate('fa');
      expect(snapshot.language, 'fa');
      expect(snapshot.hasEndOfUtterance, isTrue);
      expect(snapshot.partialText, 'درود بر');

      assembler.applyJson(
        jsonEncode([
          {
            'type': 'commit',
            'words': [
              {'text': 'درود', 'start': 0.0, 'end': 0.2},
              {'text': 'بر', 'start': 0.2, 'end': 0.3},
              {'text': 'شما', 'start': 0.3, 'end': 0.6},
            ],
          },
        ]),
      );
      expect(assembler.committedText, 'درود بر شما');
      expect(assembler.openWords, isEmpty);
      expect(assembler.tailWords, isEmpty);

      assembler.applyJson(
        jsonEncode([
          {
            'type': 'replace',
            'words': [
              {'text': 'سلام', 'start': 0.0, 'end': 0.3},
            ],
          },
        ]),
      );
      expect(assembler.committedText, 'سلام');

      assembler.reset();
      expect(assembler.committedWords, isEmpty);
      expect(assembler.partialText, '');
      expect(assembler.endOfUtteranceAt, isNull);
    });
  });

  group('TinyLidDetector', () {
    test('formatTinyLidCandidates trims, removes blanks, and deduplicates', () {
      expect(
        formatTinyLidCandidates([' fa ', '', 'en', 'fa', ' ar  ', 'en']),
        'fa,en,ar',
      );
      expect(formatTinyLidCandidates(['   ', '']), '');
    });

    test('TinyLidDetector validates constructor and model lifecycle', () async {
      expect(
        () => TinyLidDetector(useIsolate: false),
        throwsArgumentError,
      );

      final backend = _FakeTinyLidBackend()
        ..resultToReturn = const TinyLidResult(language: 'fa', probability: 0.96);
      final detector = TinyLidDetector(backend: backend, useIsolate: false);

      expect(detector.isModelLoaded, isFalse);
      await expectLater(
        () => detector.detectLanguage(
          Int16List.fromList([100, 200]),
          candidates: const ['fa', 'en'],
        ),
        throwsA(isA<TinyAsrException>()),
      );

      await detector.loadModel(modelPath: 'tinylid.bin', vadPath: 'vad.onnx');
      expect(detector.isModelLoaded, isTrue);
      expect(detector.supportedLanguages, ['fa', 'en', 'ar']);

      final emptyResult = await detector.detectLanguage(
        Int16List(0),
        candidates: const ['fa'],
      );
      expect(emptyResult, isNull);

      final detected = await detector.detectLanguage(
        Int16List.fromList([16384, -16384]),
        candidates: const ['fa', 'en'],
      );
      expect(detected, const TinyLidResult(language: 'fa', probability: 0.96));
      expect(backend.lastPcm![0], closeTo(0.5, 1e-5));
      expect(backend.lastPcm![1], closeTo(-0.5, 1e-5));
      expect(backend.lastCandidates, ['fa', 'en']);

      await detector.unloadModel();
      expect(detector.isModelLoaded, isFalse);
      expect(detector.supportedLanguages, isEmpty);

      await detector.dispose();
      expect(detector.isDisposed, isTrue);
      expect(backend.disposed, isTrue);
      await expectLater(
        () => detector.loadModel(modelPath: 'tinylid.bin'),
        throwsA(isA<TinyAsrException>()),
      );
    });
  });

  group('TinyAsrEngine', () {
    test('loads model, streams partials, finishes second-pass, and enforces guards', () async {
      final backend = _FakeTinyAsrBackend();
      final engine = TinyAsrEngine(backend: backend, useIsolate: false);

      expect(await engine.getVersion(), 10);
      expect(engine.isModelLoaded, isFalse);

      await expectLater(
        () => engine.startStream(language: 'fa'),
        throwsA(isA<TinyAsrException>()),
      );

      await engine.loadModel(asrPath: 'model.tzf', vadPath: 'vad.onnx');
      expect(engine.isModelLoaded, isTrue);
      expect(engine.chunkMs, 80);
      expect(engine.supportedLanguages, ['fa', 'en']);

      final emitted = <TinyAsrPartialUpdate>[];
      final sub = engine.partials.listen(emitted.add);

      await engine.startStream(language: 'fa', beam: 4);
      expect(engine.isStreaming, isTrue);
      expect(engine.activeLanguage, 'fa');

      backend.pushResponses.add(
        jsonEncode([
          {
            'type': 'partial',
            'open': [
              {'text': 'ریاضی', 'start': 0.0, 'end': 0.4},
            ],
            'tail': [],
          },
        ]),
      );

      final update = await engine.pushPcm16(Int16List.fromList([1000, -1000]));
      expect(update, isNotNull);
      expect(update!.partialText, 'ریاضی');
      await Future<void>.delayed(Duration.zero);
      expect(emitted.length, 1);
      expect(emitted.first.partialText, 'ریاضی');

      backend.finishResponse = jsonEncode([
        {
          'type': 'commit',
          'words': [
            {'text': 'ریاضی', 'start': 0.0, 'end': 0.4},
            {'text': 'دهم', 'start': 0.5, 'end': 0.9},
          ],
        },
      ]);

      final result = await engine.finishStream();
      expect(result.language, 'fa');
      expect(result.text, 'ریاضی دهم');
      expect(result.words.length, 2);
      expect(result.isSecondPass, isTrue);
      expect(result.durationSeconds, 0.9);
      expect(engine.isStreaming, isFalse);

      // Starting a new stream while one is active closes the previous session first.
      await engine.startStream(language: 'en', beam: 1);
      await engine.startStream(language: 'fa', beam: 4);
      expect(backend.closeSessionCalls, 1);

      await engine.cancelStream();
      expect(engine.isStreaming, isFalse);
      expect(backend.closeSessionCalls, 2);

      // Offline file transcription via transcribePcm16.
      backend.fileResponses = [
        jsonEncode([
          {'text': 'فیزیک', 'start': 0.0, 'end': 0.4},
          {'text': 'یازدهم', 'start': 0.5, 'end': 1.1},
        ]),
      ];
      final fileTx = await engine.transcribePcm16(
        Int16List.fromList([500, -500, 250]),
        language: 'fa',
        beam: 4,
      );
      expect(fileTx.text, 'فیزیک یازدهم');
      expect(fileTx.isSecondPass, isTrue);
      expect(backend.lastFilePcm!.length, 3);

      await sub.cancel();
      await engine.dispose();
      expect(engine.isDisposed, isTrue);
      expect(backend.disposed, isTrue);

      await expectLater(
        () => engine.startStream(language: 'fa'),
        throwsA(isA<TinyAsrException>()),
      );
    });
  });
}
