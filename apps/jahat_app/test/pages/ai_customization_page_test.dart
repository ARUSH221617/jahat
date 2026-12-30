import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/pages/settings/ai_customization_page.dart';
import 'package:jahat/services/ai/tinyasr_model_manager.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/states/offline_banner.dart';
import 'package:material_ui/material_ui.dart';
import 'package:path/path.dart' as p;
import 'package:shared_preferences/shared_preferences.dart';

typedef _AdapterHandler = Future<ResponseBody> Function(RequestOptions options);

class _FakeHttpClientAdapter implements HttpClientAdapter {
  _FakeHttpClientAdapter(this._handler);

  final _AdapterHandler _handler;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    return _handler(options);
  }

  @override
  void close({bool force = false}) {}
}

Map<String, dynamic> _sampleManifest({List<Map<String, dynamic>>? models}) {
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
    'models':
        models ??
        <Map<String, dynamic>>[
          <String, dynamic>{
            'code': 'fa',
            'packId': 'fa',
            'nameEn': 'Persian',
            'nameNative': 'فارسی',
            'script': 'Arab',
            'isRtl': true,
            'version': '1.0.0',
            'sizeBytes': 35861299, // ~34.2 MiB
            'sha256': 'abcdef0123456789' * 4,
            'url': 'https://cdn.example.test/tinyasr/fa.bin.gz',
            'compression': 'gzip',
            'werFleurs': 12.4,
          },
          <String, dynamic>{
            'code': 'en',
            'packId': 'en-ru-uk',
            'nameEn': 'English',
            'nameNative': 'English',
            'script': 'Latn',
            'isRtl': false,
            'version': '1.0.0',
            'sizeBytes': 52428800, // 50.0 MiB
            'sha256': '1234567890abcdef' * 4,
            'url': 'https://cdn.example.test/tinyasr/en-ru-uk.bin.gz',
            'compression': 'gzip',
            'werFleurs': 6.8,
          },
        ],
  };
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory tempDir;

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    tempDir = await Directory.systemTemp.createTemp('ai_custom_page_test_');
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

  Widget wrapPage({
    required TinyAsrModelManager manager,
    List<ConnectivityResult> connectivity = const <ConnectivityResult>[
      ConnectivityResult.wifi,
    ],
    Stream<List<ConnectivityResult>>? connectivityStream,
  }) {
    return ProviderScope(
      child: MaterialApp(
        home: AiCustomizationPage(
          modelManager: manager,
          connectivityChecker: () async => connectivity,
          connectivityStream:
              connectivityStream ??
              const Stream<List<ConnectivityResult>>.empty(),
        ),
      ),
    );
  }

  Future<void> pumpUntilLoaded(WidgetTester tester) async {
    for (var i = 0; i < 100; i++) {
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 10)),
      );
      await tester.pump(const Duration(milliseconds: 16));
      if (find.byType(LoadingState).evaluate().isEmpty) {
        await tester.pump(const Duration(milliseconds: 50));
        return;
      }
    }
    fail('AiCustomizationPage stayed in LoadingState after waiting.');
  }

  group('AiCustomizationPage widget tests (P5-3)', () {
    testWidgets(
      'Loading state renders LoadingState/JahatSkeleton and no bare CircularProgressIndicator',
      (tester) async {
        final pendingResponse = Completer<ResponseBody>();
        final manager = createManager((_) => pendingResponse.future);
        addTearDown(() {
          if (!pendingResponse.isCompleted) {
            pendingResponse.complete(
              ResponseBody.fromString(jsonEncode(_sampleManifest()), 200),
            );
          }
          manager.dispose();
        });

        await tester.pumpWidget(wrapPage(manager: manager));
        await tester.pump();

        expect(find.byType(LoadingState), findsOneWidget);
        expect(find.byType(JahatSkeleton), findsWidgets);
        expect(find.byType(CircularProgressIndicator), findsNothing);
      },
    );

    testWidgets(
      'Error state renders ErrorState with retry button when manifest fetch fails with no cache',
      (tester) async {
        final manager = createManager((options) async {
          throw DioException.connectionError(
            requestOptions: options,
            reason: 'Network unreachable',
          );
        });
        addTearDown(manager.dispose);

        await tester.pumpWidget(wrapPage(manager: manager));
        await pumpUntilLoaded(tester);

        expect(find.byType(ErrorState), findsOneWidget);
        expect(find.text('تلاش مجدد'), findsOneWidget);
      },
    );

    testWidgets(
      'Empty state renders EmptyState when manifest contains zero models',
      (tester) async {
        final manager = createManager((_) async {
          return ResponseBody.fromString(
            jsonEncode(_sampleManifest(models: const <Map<String, dynamic>>[])),
            200,
            headers: <String, List<String>>{
              Headers.contentTypeHeader: <String>['application/json'],
            },
          );
        });
        addTearDown(manager.dispose);

        await tester.pumpWidget(wrapPage(manager: manager));
        await pumpUntilLoaded(tester);

        expect(find.byType(EmptyState), findsOneWidget);
        expect(find.text('هیچ مدل زبانی یافت نشد'), findsOneWidget);
      },
    );

    testWidgets(
      'Offline state renders OfflineBanner while still listing already-downloaded packs from cached manifest',
      (tester) async {
        await tester.runAsync(() async {
          final rootDir = Directory(
            p.join(tempDir.path, TinyAsrModelManager.rootDirName),
          );
          final modelsDir = Directory(
            p.join(rootDir.path, TinyAsrModelManager.modelsDirName),
          );
          await modelsDir.create(recursive: true);

          await File(
            p.join(rootDir.path, TinyAsrModelManager.manifestFileName),
          ).writeAsString(jsonEncode(_sampleManifest()), flush: true);
          await File(
            p.join(modelsDir.path, 'fa.bin'),
          ).writeAsBytes(<int>[1, 2, 3, 4], flush: true);
        });

        SharedPreferences.setMockInitialValues(<String, Object>{
          TinyAsrModelManager.prefsActiveLangKey: 'fa',
          TinyAsrModelManager.prefsDownloadedPacksKey: jsonEncode(
            <String, dynamic>{
              'fa': <String, dynamic>{
                'packId': 'fa',
                'version': '1.0.0',
                'fileName': 'fa.bin',
                'languages': <String>['fa'],
                'sizeBytes': 35861299,
                'sha256': 'abcdef0123456789' * 4,
                'installedAt': '2026-12-30T00:00:00Z',
              },
            },
          ),
        });

        final manager = createManager((options) async {
          throw DioException.connectionError(
            requestOptions: options,
            reason: 'Offline',
          );
        });
        addTearDown(manager.dispose);

        await tester.pumpWidget(
          wrapPage(
            manager: manager,
            connectivity: const <ConnectivityResult>[ConnectivityResult.none],
          ),
        );
        await pumpUntilLoaded(tester);

        expect(find.byType(OfflineBanner), findsOneWidget);
        expect(find.text('فارسی'), findsOneWidget);
        expect(find.text('فعال'), findsOneWidget);
      },
    );

    testWidgets(
      'Search filter matches English name, native name, and code, and shows EmptyState when zero match',
      (tester) async {
        final manager = createManager((_) async {
          return ResponseBody.fromString(
            jsonEncode(_sampleManifest()),
            200,
            headers: <String, List<String>>{
              Headers.contentTypeHeader: <String>['application/json'],
            },
          );
        });
        addTearDown(manager.dispose);

        await tester.pumpWidget(wrapPage(manager: manager));
        await pumpUntilLoaded(tester);

        expect(find.text('فارسی'), findsOneWidget);
        expect(find.text('English'), findsWidgets);

        final searchField = find.byType(TextField);

        await tester.enterText(searchField, 'Persian');
        await tester.pumpAndSettle();
        expect(find.text('فارسی'), findsOneWidget);
        expect(find.text('en-ru-uk'), findsNothing);
        expect(find.text('en'), findsNothing);

        await tester.enterText(searchField, 'فارسی');
        await tester.pumpAndSettle();
        expect(find.text('فارسی'), findsOneWidget);
        expect(find.text('en'), findsNothing);

        await tester.enterText(searchField, 'fa');
        await tester.pumpAndSettle();
        expect(find.text('فارسی'), findsOneWidget);
        expect(find.text('en'), findsNothing);

        await tester.enterText(searchField, 'zzzz-nonexistent');
        await tester.pumpAndSettle();
        expect(find.byType(EmptyState), findsOneWidget);
        expect(find.text('زبانی مطابق جستجو پیدا نشد'), findsOneWidget);
      },
    );

    testWidgets(
      'Download confirmation dialog shows exact size in LTR, privacy note, and mobile-data warning on cellular',
      (tester) async {
        final manager = createManager((_) async {
          return ResponseBody.fromString(
            jsonEncode(_sampleManifest()),
            200,
            headers: <String, List<String>>{
              Headers.contentTypeHeader: <String>['application/json'],
            },
          );
        });
        addTearDown(manager.dispose);

        await tester.pumpWidget(
          wrapPage(
            manager: manager,
            connectivity: const <ConnectivityResult>[ConnectivityResult.mobile],
          ),
        );
        await pumpUntilLoaded(tester);

        await tester.tap(find.text('دانلود').first);
        await tester.pumpAndSettle();

        expect(find.byType(AlertDialog), findsOneWidget);
        expect(find.text('دانلود بسته زبانی فارسی'), findsOneWidget);

        final expectedSize = formatBytesMiB(35861299);
        final dialogSizeFinder = find.descendant(
          of: find.byType(AlertDialog),
          matching: find.text(expectedSize),
        );
        expect(dialogSizeFinder, findsOneWidget);

        final ltrAncestor = find.ancestor(
          of: dialogSizeFinder,
          matching: find.byWidgetPredicate(
            (widget) =>
                widget is Directionality &&
                widget.textDirection == TextDirection.ltr,
          ),
        );
        expect(ltrAncestor, findsWidgets);

        expect(find.textContaining('حریم خصوصی:'), findsOneWidget);
        expect(find.textContaining('اینترنت همراه'), findsOneWidget);
      },
    );
  });
}
