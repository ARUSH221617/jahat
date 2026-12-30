import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/services/ai/tinyasr_model_manager.dart';
import 'package:path/path.dart' as p;
import 'package:shared_preferences/shared_preferences.dart';

typedef _AdapterHandler =
    Future<ResponseBody> Function(
      RequestOptions options,
      Stream<Uint8List>? requestStream,
      Future<void>? cancelFuture,
    );

class _FakeHttpClientAdapter implements HttpClientAdapter {
  _FakeHttpClientAdapter(this._handler);

  final _AdapterHandler _handler;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    return _handler(options, requestStream, cancelFuture);
  }

  @override
  void close({bool force = false}) {}
}

Future<String> _sha256Hex(List<int> bytes) async {
  final hash = await Sha256().hash(bytes);
  final buffer = StringBuffer();
  for (final byte in hash.bytes) {
    buffer.write(byte.toRadixString(16).padLeft(2, '0'));
  }
  return buffer.toString();
}

Map<String, dynamic> _buildManifestJson({
  required List<Map<String, dynamic>> models,
  Map<String, dynamic>? vadModel,
}) {
  return <String, dynamic>{
    'manifestVersion': '2026.12.30',
    'engineVersion': 'tinyasr-abi-v10',
    'updatedAt': '2026-12-30T00:00:00Z',
    'lidModel': <String, dynamic>{
      'id': 'tinylid',
      'version': '1.0.0',
      'sizeBytes': 4194304,
      'sha256': '0' * 64,
      'url': 'https://cdn.example.test/tinyasr/tinylid.bin.gz',
      'compression': 'gzip',
    },
    'vadModel': ?vadModel,
    'models': models,
  };
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    tempDir = await Directory.systemTemp.createTemp('tinyasr_mgr_test_');
  });

  tearDown(() async {
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
  });

  TinyAsrModelManager createManager(_AdapterHandler handler) {
    final dio = Dio(BaseOptions(baseUrl: 'https://api.example.test'));
    dio.httpClientAdapter = _FakeHttpClientAdapter(handler);
    return TinyAsrModelManager(
      dio: dio,
      cacheDirectoryProvider: () async => tempDir,
      prefsProvider: SharedPreferences.getInstance,
    );
  }

  group('TinyAsrModelManager (P5-1)', () {
    test(
      'downloadPack downloads, verifies SHA-256, decompresses gzip, moves .bin, and persists prefs',
      () async {
        final originalPayload = utf8.encode('TINYASR_MODEL_WEIGHTS_FA_V1' * 32);
        final gzippedPayload = gzip.encode(originalPayload);
        final validSha256 = await _sha256Hex(gzippedPayload);

        final pack = TinyAsrLanguageModelInfo(
          code: 'fa',
          packId: 'fa',
          nameEn: 'Persian',
          nameNative: 'فارسی',
          script: 'Arab',
          isRtl: true,
          version: '1.0.0',
          sizeBytes: gzippedPayload.length,
          sha256: validSha256,
          url: 'https://cdn.example.test/tinyasr/fa.bin.gz',
          compression: 'gzip',
        );

        final manager = createManager((options, _, _) async {
          if (options.path.endsWith('/fa.bin.gz')) {
            return ResponseBody.fromBytes(
              gzippedPayload,
              200,
              headers: <String, List<String>>{
                Headers.contentLengthHeader: <String>[
                  gzippedPayload.length.toString(),
                ],
                Headers.contentTypeHeader: <String>['application/gzip'],
              },
            );
          }
          return ResponseBody.fromString('Not Found', 404);
        });
        addTearDown(manager.dispose);

        final installedFile = await manager.downloadPack(pack);

        final expectedModelPath = p.join(
          tempDir.path,
          TinyAsrModelManager.rootDirName,
          TinyAsrModelManager.modelsDirName,
          'fa.bin',
        );
        expect(installedFile.path, equals(expectedModelPath));
        expect(await installedFile.exists(), isTrue);
        expect(await installedFile.readAsBytes(), equals(originalPayload));

        final partFile = File(
          p.join(
            tempDir.path,
            TinyAsrModelManager.rootDirName,
            TinyAsrModelManager.downloadsDirName,
            'fa.part',
          ),
        );
        expect(await partFile.exists(), isFalse);

        final prefs = await SharedPreferences.getInstance();
        expect(
          prefs.getString(TinyAsrModelManager.prefsActiveLangKey),
          equals('fa'),
        );
        final rawPacks = prefs.getString(
          TinyAsrModelManager.prefsDownloadedPacksKey,
        );
        expect(rawPacks, isNotNull);
        final decoded = jsonDecode(rawPacks!) as Map<String, dynamic>;
        expect(decoded.containsKey('fa'), isTrue);
        final savedEntry = decoded['fa'] as Map<String, dynamic>;
        expect(savedEntry['packId'], equals('fa'));
        expect(savedEntry['sha256'], equals(validSha256));
        expect(savedEntry['languages'], equals(<String>['fa']));
        expect(manager.hasDownloadedModel, isTrue);
      },
    );

    test(
      'downloadPack throws TinyAsrChecksumMismatchException on SHA-256 mismatch and removes temp/model files',
      () async {
        final gzippedPayload = gzip.encode(utf8.encode('corrupted-model-data'));
        final expectedSha256 = 'a' * 64;
        final actualSha256 = await _sha256Hex(gzippedPayload);

        final pack = TinyAsrLanguageModelInfo(
          code: 'fa',
          packId: 'fa',
          nameEn: 'Persian',
          nameNative: 'فارسی',
          script: 'Arab',
          isRtl: true,
          version: '1.0.0',
          sizeBytes: gzippedPayload.length,
          sha256: expectedSha256,
          url: 'https://cdn.example.test/tinyasr/fa.bin.gz',
          compression: 'gzip',
        );

        final manager = createManager((options, _, _) async {
          return ResponseBody.fromBytes(
            gzippedPayload,
            200,
            headers: <String, List<String>>{
              Headers.contentLengthHeader: <String>[
                gzippedPayload.length.toString(),
              ],
            },
          );
        });
        addTearDown(manager.dispose);

        await expectLater(
          manager.downloadPack(pack),
          throwsA(
            isA<TinyAsrChecksumMismatchException>()
                .having((e) => e.artifactId, 'artifactId', 'fa')
                .having(
                  (e) => e.expectedSha256,
                  'expectedSha256',
                  expectedSha256,
                )
                .having((e) => e.actualSha256, 'actualSha256', actualSha256),
          ),
        );

        final partFile = File(
          p.join(
            tempDir.path,
            TinyAsrModelManager.rootDirName,
            TinyAsrModelManager.downloadsDirName,
            'fa.part',
          ),
        );
        final modelFile = File(
          p.join(
            tempDir.path,
            TinyAsrModelManager.rootDirName,
            TinyAsrModelManager.modelsDirName,
            'fa.bin',
          ),
        );
        expect(await partFile.exists(), isFalse);
        expect(await modelFile.exists(), isFalse);
        expect(manager.hasDownloadedModel, isFalse);
      },
    );

    test(
      'downloadPack cleans up .part file when cancelled mid-download via CancelToken',
      () async {
        final chunk1 = Uint8List.fromList(List<int>.filled(64, 1));
        final validSha256 = await _sha256Hex(chunk1);
        final cancelToken = CancelToken();
        final streamController = StreamController<Uint8List>();

        final pack = TinyAsrLanguageModelInfo(
          code: 'fa',
          packId: 'fa',
          nameEn: 'Persian',
          nameNative: 'فارسی',
          script: 'Arab',
          isRtl: true,
          version: '1.0.0',
          sizeBytes: 128,
          sha256: validSha256,
          url: 'https://cdn.example.test/tinyasr/fa.bin.gz',
          compression: 'gzip',
        );

        final manager = createManager((options, _, cancelFuture) async {
          Timer(const Duration(milliseconds: 20), () {
            if (!streamController.isClosed) {
              streamController.add(chunk1);
            }
            cancelToken.cancel('user_cancelled');
          });

          return ResponseBody(
            streamController.stream,
            200,
            headers: <String, List<String>>{
              Headers.contentLengthHeader: <String>['128'],
            },
          );
        });
        addTearDown(() async {
          await streamController.close();
          manager.dispose();
        });

        await expectLater(
          manager.downloadPack(pack, cancelToken: cancelToken),
          throwsA(
            isA<DioException>().having(
              (e) => CancelToken.isCancel(e),
              'isCancel',
              isTrue,
            ),
          ),
        );

        final partFile = File(
          p.join(
            tempDir.path,
            TinyAsrModelManager.rootDirName,
            TinyAsrModelManager.downloadsDirName,
            'fa.part',
          ),
        );
        final modelFile = File(
          p.join(
            tempDir.path,
            TinyAsrModelManager.rootDirName,
            TinyAsrModelManager.modelsDirName,
            'fa.bin',
          ),
        );
        expect(await partFile.exists(), isFalse);
        expect(await modelFile.exists(), isFalse);
        expect(manager.hasDownloadedModel, isFalse);
      },
    );

    test(
      'clearAllModels deletes <cacheDir>/tinyasr recursively, clears prefs, and reconcileWithDisk recovers cleanly',
      () async {
        final payload = utf8.encode('PERSIAN_MODEL_BYTES');
        final gzipped = gzip.encode(payload);
        final sha = await _sha256Hex(gzipped);

        final pack = TinyAsrLanguageModelInfo(
          code: 'fa',
          packId: 'fa',
          nameEn: 'Persian',
          nameNative: 'فارسی',
          script: 'Arab',
          isRtl: true,
          version: '1.0.0',
          sizeBytes: gzipped.length,
          sha256: sha,
          url: 'https://cdn.example.test/tinyasr/fa.bin.gz',
          compression: 'gzip',
        );

        final manager = createManager((options, _, _) async {
          return ResponseBody.fromBytes(gzipped, 200);
        });
        addTearDown(manager.dispose);

        await manager.downloadPack(pack);
        final rootDir = await manager.getRootDirectory();
        expect(await rootDir.exists(), isTrue);
        expect(manager.hasDownloadedModel, isTrue);

        await manager.clearAllModels();

        expect(await rootDir.exists(), isFalse);
        expect(manager.hasDownloadedModel, isFalse);
        expect(manager.activeLanguage, isNull);

        final prefs = await SharedPreferences.getInstance();
        expect(
          prefs.getString(TinyAsrModelManager.prefsDownloadedPacksKey),
          isNull,
        );
        expect(prefs.getString(TinyAsrModelManager.prefsActiveLangKey), isNull);

        await manager.reconcileWithDisk();
        expect(manager.hasDownloadedModel, isFalse);
        expect(manager.installedPacks, isEmpty);
      },
    );

    test(
      'fetchManifest falls back to cached manifest.json with isOfflineFallback == true when network fails',
      () async {
        var failNetwork = false;
        final manifestJson = _buildManifestJson(
          models: <Map<String, dynamic>>[
            <String, dynamic>{
              'code': 'fa',
              'packId': 'fa',
              'nameEn': 'Persian',
              'nameNative': 'فارسی',
              'script': 'Arab',
              'isRtl': true,
              'version': '1.0.0',
              'sizeBytes': 1024,
              'sha256': 'b' * 64,
              'url': 'https://cdn.example.test/tinyasr/fa.bin.gz',
              'compression': 'gzip',
            },
          ],
        );

        final manager = createManager((options, _, _) async {
          if (failNetwork) {
            throw DioException.connectionError(
              requestOptions: options,
              reason: 'Offline',
            );
          }
          return ResponseBody.fromString(
            jsonEncode(manifestJson),
            200,
            headers: <String, List<String>>{
              Headers.contentTypeHeader: <String>['application/json'],
              'etag': <String>['"v1-etag"'],
            },
          );
        });
        addTearDown(manager.dispose);

        final first = await manager.fetchManifest();
        expect(first.isOfflineFallback, isFalse);
        expect(first.manifest.models.length, equals(1));
        expect(first.etag, equals('"v1-etag"'));

        failNetwork = true;
        final offline = await manager.fetchManifest(forceRefresh: true);
        expect(offline.isOfflineFallback, isTrue);
        expect(offline.manifest.manifestVersion, equals('2026.12.30'));
        expect(offline.manifest.findByCode('fa')?.nameNative, equals('فارسی'));
      },
    );

    test(
      'deleteLanguage keeps shared pack file while another language references it and deletes when last ref is removed',
      () async {
        final rawModel = utf8.encode('SHARED_EN_RU_UK_PACK');
        final gzipped = gzip.encode(rawModel);
        final sha = await _sha256Hex(gzipped);

        final enPack = TinyAsrLanguageModelInfo(
          code: 'en',
          packId: 'en-ru-uk',
          nameEn: 'English',
          nameNative: 'English',
          script: 'Latn',
          isRtl: false,
          version: '1.0.0',
          sizeBytes: gzipped.length,
          sha256: sha,
          url: 'https://cdn.example.test/tinyasr/en-ru-uk.bin.gz',
          compression: 'gzip',
        );
        final ruPack = TinyAsrLanguageModelInfo(
          code: 'ru',
          packId: 'en-ru-uk',
          nameEn: 'Russian',
          nameNative: 'Русский',
          script: 'Cyrl',
          isRtl: false,
          version: '1.0.0',
          sizeBytes: gzipped.length,
          sha256: sha,
          url: 'https://cdn.example.test/tinyasr/en-ru-uk.bin.gz',
          compression: 'gzip',
        );

        final manager = createManager((options, _, _) async {
          return ResponseBody.fromBytes(gzipped, 200);
        });
        addTearDown(manager.dispose);

        final packFile = await manager.downloadPack(enPack);
        await manager.downloadPack(ruPack);
        expect(await packFile.exists(), isTrue);
        expect(manager.downloadedLanguageCodes, containsAll(<String>['en', 'ru']));
        expect(manager.activeLanguage, equals('en'));

        await manager.deleteLanguage('en');
        expect(await packFile.exists(), isTrue);
        expect(manager.downloadedLanguageCodes, equals(<String>['ru']));
        expect(manager.activeLanguage, equals('ru'));

        await manager.deleteLanguage('ru');
        expect(await packFile.exists(), isFalse);
        expect(manager.hasDownloadedModel, isFalse);
        expect(manager.activeLanguage, isNull);
      },
    );

    test(
      'downloadPack and deletePack reject path traversal and absolute packIds without touching outside files',
      () async {
        final outsideFile = File(p.join(tempDir.path, 'target_outside.bin'));
        await outsideFile.writeAsString('DO_NOT_DELETE');
        var downloadCalled = false;

        final manager = createManager((options, _, _) async {
          downloadCalled = true;
          return ResponseBody.fromBytes(<int>[1, 2, 3], 200);
        });
        addTearDown(manager.dispose);

        for (final unsafePackId in <String>[
          '../../target_outside',
          '/etc/passwd',
        ]) {
          final unsafePack = TinyAsrLanguageModelInfo(
            code: 'xx',
            packId: unsafePackId,
            nameEn: 'Unsafe',
            nameNative: 'Unsafe',
            script: 'Latn',
            isRtl: false,
            version: '1.0.0',
            sizeBytes: 3,
            sha256: 'a' * 64,
            url: 'https://cdn.example.test/tinyasr/unsafe.bin.gz',
            compression: 'gzip',
          );

          await expectLater(
            manager.downloadPack(unsafePack),
            throwsA(isA<TinyAsrModelDownloadException>()),
          );
          await expectLater(
            manager.deletePack(unsafePackId),
            throwsA(isA<TinyAsrModelDownloadException>()),
          );
        }

        expect(downloadCalled, isFalse);
        expect(await outsideFile.exists(), isTrue);
        expect(await outsideFile.readAsString(), equals('DO_NOT_DELETE'));
      },
    );

    test(
      'downloadPack rejects all-zero placeholder SHA-256 upfront without downloading',
      () async {
        var downloadCalled = false;
        final placeholderSha = '0' * 64;

        final pack = TinyAsrLanguageModelInfo(
          code: 'fa',
          packId: 'fa',
          nameEn: 'Persian',
          nameNative: 'فارسی',
          script: 'Arab',
          isRtl: true,
          version: '1.0.0',
          sizeBytes: 128,
          sha256: placeholderSha,
          url: 'https://cdn.example.test/tinyasr/fa.bin.gz',
          compression: 'gzip',
        );

        final manager = createManager((options, _, _) async {
          downloadCalled = true;
          return ResponseBody.fromBytes(<int>[1, 2, 3], 200);
        });
        addTearDown(manager.dispose);

        await expectLater(
          manager.downloadPack(pack),
          throwsA(
            isA<TinyAsrChecksumMismatchException>()
                .having((e) => e.artifactId, 'artifactId', 'fa')
                .having(
                  (e) => e.expectedSha256,
                  'expectedSha256',
                  placeholderSha,
                ),
          ),
        );

        expect(downloadCalled, isFalse);
        expect(manager.hasDownloadedModel, isFalse);
      },
    );
  });
}
