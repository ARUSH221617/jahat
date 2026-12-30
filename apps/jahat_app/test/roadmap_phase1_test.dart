import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui';

import 'package:curved_navigation_bar/curved_navigation_bar.dart';
import 'package:dio/dio.dart';
import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/pages/roadmap/roadmap_layout_constants.dart';
import 'package:jahat/pages/roadmap/roadmap_page.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_node_button.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_path_painter.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/cache_service.dart';
import 'package:jahat/services/database/migrations.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/roadmap/world_map_painter.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';
// ignore: depend_on_referenced_packages
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

class _MockApiAdapter implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    return ResponseBody.fromString(
      '{"chat":{"id":"test_chat_id"}}',
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

class MockRoadmapNotifier extends RoadmapNotifier {
  final RoadmapState _initial;
  MockRoadmapNotifier([
    Object? ref,
    RoadmapState initial = const RoadmapState(),
  ]) : _initial = initial,
       super();

  @override
  RoadmapState build() => _initial;

  @override
  Future<void> loadRoadmap(
    String courseId, {
    bool forceRefresh = false,
  }) async {}

  @override
  Future<void> refreshRoadmap(String courseId) async {}
}

void main() {
  group('Phase 1 - NodeProgressModel & NodeProgressStatus Tests', () {
    test('Status enum and getters work accurately', () {
      const lockedProgress = NodeProgressModel(
        nodeId: 'n1',
        status: NodeProgressStatus.locked,
      );
      expect(lockedProgress.isLocked, isTrue);
      expect(lockedProgress.isAvailable, isFalse);
      expect(lockedProgress.isCompleted, isFalse);

      const availableProgress = NodeProgressModel(
        nodeId: 'n2',
        status: NodeProgressStatus.available,
      );
      expect(availableProgress.isLocked, isFalse);
      expect(availableProgress.isAvailable, isTrue);
      expect(availableProgress.isCompleted, isFalse);

      const completedProgress = NodeProgressModel(
        nodeId: 'n3',
        status: NodeProgressStatus.completed,
        stars: 3,
        score: 95.0,
      );
      expect(completedProgress.isLocked, isFalse);
      expect(completedProgress.isAvailable, isFalse);
      expect(completedProgress.isCompleted, isTrue);
      expect(completedProgress.stars, equals(3));
      expect(completedProgress.score, equals(95.0));
    });

    test('NodeProgressModel serialization and copyWith', () {
      final original = NodeProgressModel(
        nodeId: 'n1',
        status: NodeProgressStatus.inProgress,
        stars: 1,
        score: 60.5,
        completedAt: DateTime.parse('2025-01-01T00:00:00Z'),
      );

      final json = original.toJson();
      expect(json['nodeId'], equals('n1'));
      expect(json['status'], equals('IN_PROGRESS'));
      expect(json['stars'], equals(1));
      expect(json['score'], equals(60.5));

      final restored = NodeProgressModel.fromJson(json);
      expect(restored.nodeId, equals('n1'));
      expect(restored.status, equals(NodeProgressStatus.inProgress));
      expect(restored.stars, equals(1));
      expect(restored.score, equals(60.5));

      final updated = original.copyWith(
        status: NodeProgressStatus.completed,
        stars: 3,
      );
      expect(updated.status, equals(NodeProgressStatus.completed));
      expect(updated.stars, equals(3));
      expect(updated.score, equals(60.5));
      expect(updated.nodeId, equals('n1'));
    });

    test('UserNodeProgress alias compatibility', () {
      UserNodeProgress userProg = const UserNodeProgress(
        nodeId: 'alias_test',
        status: NodeProgressStatus.completed,
      );
      expect(userProg, isA<NodeProgressModel>());
      expect(userProg.nodeId, equals('alias_test'));
    });
  });

  group('Phase 1 - RoadmapModel & RoadmapNodeModel Tests', () {
    test('RoadmapNodeModel variants and copyWith', () {
      const node = RoadmapNodeModel(
        id: 'node_test',
        roadmapId: 'roadmap_1',
        title: 'درس اول: فیزیک نیوتنی',
        type: RoadmapNodeType.videoLesson,
        order: 1,
        positionX: 0,
        positionY: 0,
        xpReward: 50,
        lessonId: 'lesson_101',
      );

      expect(node.type, equals(RoadmapNodeType.videoLesson));
      expect(node.xpReward, equals(50));
      expect(node.lessonId, equals('lesson_101'));

      final modified = node.copyWith(
        title: 'درس جدید',
        type: RoadmapNodeType.bossBattle,
        xpReward: 150,
      );

      expect(modified.title, equals('درس جدید'));
      expect(modified.type, equals(RoadmapNodeType.bossBattle));
      expect(modified.xpReward, equals(150));
      expect(modified.id, equals('node_test'));
    });

    test('RoadmapModel progress metrics calculation', () {
      const nodes = [
        RoadmapNode(
          id: 'n1',
          roadmapId: 'rm1',
          title: 'ویدیو ۱',
          type: RoadmapNodeType.videoLesson,
          order: 1,
          positionX: 0,
          positionY: 0,
          xpReward: 50,
        ),
        RoadmapNode(
          id: 'n2',
          roadmapId: 'rm1',
          title: 'آزمونک ۱',
          type: RoadmapNodeType.miniExam,
          order: 2,
          positionX: 0,
          positionY: 0,
          xpReward: 50,
        ),
      ];

      final roadmap = RoadmapModel(
        id: 'rm1',
        courseId: 'c1',
        title: 'ریاضی دهم',
        isPublished: true,
        nodes: nodes,
      );

      const progress = UserRoadmapProgress(
        roadmapId: 'rm1',
        nodesProgress: [
          NodeProgressModel(nodeId: 'n1', status: NodeProgressStatus.completed),
          NodeProgressModel(nodeId: 'n2', status: NodeProgressStatus.available),
        ],
      );

      expect(roadmap.completedNodesCount(progress), equals(1));
      expect(roadmap.completionPercent(progress), closeTo(0.5, 0.001));
      expect(roadmap.isCompleted(progress), isFalse);
    });

    test('All roadmap node types are properly parsed', () {
      final types = [
        RoadmapNodeType.videoLesson,
        RoadmapNodeType.readingLesson,
        RoadmapNodeType.miniExam,
        RoadmapNodeType.bossBattle,
        RoadmapNodeType.finalExam,
        RoadmapNodeType.consultation,
        RoadmapNodeType.task,
      ];

      for (final type in types) {
        final node = RoadmapNode(
          id: 'test_${type.name}',
          roadmapId: 'rm1',
          title: type.name,
          type: type,
          order: 1,
          positionX: 0,
          positionY: 0,
          xpReward: 20,
        );
        expect(node.type, equals(type));
      }
    });
  });

  group('Phase 1 - RoadmapLayoutConstants Tests', () {
    test('canvas matches biome art ratio and covers the viewport', () {
      const viewportW = 400.0;
      const viewportH = 800.0;
      const zoom = 1.0;

      final width = RoadmapLayoutConstants.computeCanvasWidth(
        viewportW,
        viewportH,
        10,
        zoom: zoom,
      );
      final height = RoadmapLayoutConstants.computeCanvasHeight(width);

      expect(
        width / height,
        closeTo(RoadmapLayoutConstants.biomeAspectRatio, 0.0001),
      );
      expect(height, greaterThanOrEqualTo(viewportH));
      expect(
        width,
        greaterThanOrEqualTo(
          RoadmapLayoutConstants.computeTotalWidth(viewportW, 10, zoom: zoom),
        ),
      );
    });
  });

  group('Phase 1 - RoadmapPathPainter Tests', () {
    test('Paint executes safely with empty or single node positions', () {
      final painterEmpty = RoadmapPathPainter(
        nodePositions: [],
        nodeStatuses: [],
      );
      expect(painterEmpty.shouldRepaint(painterEmpty), isFalse);

      final painterSingle = RoadmapPathPainter(
        nodePositions: [const Offset(100, 100)],
        nodeStatuses: [NodeProgressStatus.available],
      );

      final pictureRecorder = PictureRecorder();
      final canvas = Canvas(pictureRecorder);
      painterSingle.paint(canvas, const Size(400, 800));
      expect(pictureRecorder.endRecording(), isNotNull);
    });

    test(
      'Paint renders multiple nodes and detects changes in shouldRepaint',
      () {
        final p1 = [const Offset(100, 100), const Offset(200, 200)];
        final s1 = [NodeProgressStatus.completed, NodeProgressStatus.available];

        final painter1 = RoadmapPathPainter(
          nodePositions: p1,
          nodeStatuses: s1,
          isDark: false,
        );

        final painter2 = RoadmapPathPainter(
          nodePositions: p1,
          nodeStatuses: s1,
          isDark: true,
        );

        expect(painter1.shouldRepaint(painter2), isTrue);

        final pictureRecorder = PictureRecorder();
        final canvas = Canvas(pictureRecorder);
        painter1.paint(canvas, const Size(400, 800));
        final picture = pictureRecorder.endRecording();
        expect(picture, isNotNull);
      },
    );
  });

  group('Phase 1 - RoadmapNodeButton Widget Tests', () {
    testWidgets('Renders video lesson with progress ring when in progress', (
      tester,
    ) async {
      const node = RoadmapNode(
        id: 'n_video',
        roadmapId: 'rm1',
        title: 'آموزش مشتق',
        type: RoadmapNodeType.videoLesson,
        order: 1,
        positionX: 0,
        positionY: 0,
        xpReward: 50,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: node,
              status: NodeProgressStatus.inProgress,
              progressPercent: 0.65,
              onTap: () {},
            ),
          ),
        ),
      );

      expect(find.text('آموزش مشتق'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('Renders final exam with golden lock when locked', (
      tester,
    ) async {
      const node = RoadmapNode(
        id: 'n_final',
        roadmapId: 'rm1',
        title: 'آزمون پایان ترم',
        type: RoadmapNodeType.finalExam,
        order: 10,
        positionX: 0,
        positionY: 0,
        xpReward: 300,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: node,
              status: NodeProgressStatus.locked,
              onTap: () {},
            ),
          ),
        ),
      );

      expect(find.text('آزمون پایان ترم'), findsOneWidget);
      expect(find.byIcon(Icons.lock_rounded), findsOneWidget);
    });

    testWidgets('Renders companion speech bubble when isCurrentTarget', (
      tester,
    ) async {
      const node = RoadmapNode(
        id: 'n_active',
        roadmapId: 'rm1',
        title: 'مرحله جاری',
        type: RoadmapNodeType.readingLesson,
        order: 2,
        positionX: 0,
        positionY: 0,
        xpReward: 40,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: node,
              status: NodeProgressStatus.available,
              isCurrentTarget: true,
              onTap: () {},
            ),
          ),
        ),
      );

      expect(find.text('شروع کن!'), findsOneWidget);
      expect(find.byIcon(Icons.pets_rounded), findsOneWidget);
    });

    testWidgets('Tap callback fires only for unlocked node', (tester) async {
      bool tapped = false;

      const nodeUnlocked = RoadmapNode(
        id: 'n_unlocked',
        roadmapId: 'rm1',
        title: 'مرحله باز',
        type: RoadmapNodeType.miniExam,
        order: 1,
        positionX: 0,
        positionY: 0,
        xpReward: 60,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: nodeUnlocked,
              status: NodeProgressStatus.available,
              onTap: () => tapped = true,
            ),
          ),
        ),
      );

      await tester.tap(find.byType(GestureDetector).first);
      await tester.pumpAndSettle();
      expect(tapped, isTrue);

      // Locked node test
      bool lockedTapped = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: nodeUnlocked,
              status: NodeProgressStatus.locked,
              onTap: () => lockedTapped = true,
            ),
          ),
        ),
      );

      await tester.tap(find.byType(GestureDetector).first);
      await tester.pumpAndSettle();
      expect(lockedTapped, isFalse);
    });
  });

  group('Phase 1 - RoadmapPage Widget & Scroll Tests', () {
    testWidgets('RoadmapPage renders header and mock nodes', (tester) async {
      const testRoadmap = RoadmapDetail(
        id: 'test_roadmap',
        courseId: 'test_course',
        title: 'مسیر آموزشی ریاضی دهم',
        isPublished: true,
        nodes: [
          RoadmapNode(
            id: 'n1',
            roadmapId: 'test_roadmap',
            title: 'درس اول',
            type: RoadmapNodeType.videoLesson,
            order: 1,
            positionX: 0,
            positionY: 0,
            xpReward: 50,
          ),
          RoadmapNode(
            id: 'n2',
            roadmapId: 'test_roadmap',
            title: 'آزمونک اول',
            type: RoadmapNodeType.miniExam,
            order: 2,
            positionX: 0,
            positionY: 0,
            xpReward: 50,
          ),
          RoadmapNode(
            id: 'n3',
            roadmapId: 'test_roadmap',
            title: 'آزمون نهایی',
            type: RoadmapNodeType.finalExam,
            order: 3,
            positionX: 0,
            positionY: 0,
            xpReward: 50,
          ),
        ],
      );

      const testProgress = UserRoadmapProgress(
        roadmapId: 'test_roadmap',
        nodesProgress: [
          NodeProgressModel(
            nodeId: 'n1',
            status: NodeProgressStatus.inProgress,
            score: 50,
          ),
          NodeProgressModel(nodeId: 'n2', status: NodeProgressStatus.available),
        ],
      );

      final router = GoRouter(
        initialLocation: '/roadmap',
        routes: [
          GoRoute(
            path: '/roadmap',
            builder: (context, state) =>
                const RoadmapPage(courseId: 'test_course'),
          ),
        ],
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            roadmapProvider.overrideWith(
              () => MockRoadmapNotifier(
                null,
                const RoadmapState(
                  roadmap: testRoadmap,
                  progress: testProgress,
                  activeNodeId: 'n2',
                ),
              ),
            ),
          ],
          child: MaterialApp.router(routerConfig: router),
        ),
      );

      await tester.pump();
      await tester.pump(const Duration(milliseconds: 700));

      // Check header course dropdown, InteractiveViewer, and mock nodes
      expect(find.text('مسیر آموزشی ریاضی دهم'), findsOneWidget);
      expect(find.text('درس اول'), findsOneWidget);
      expect(find.text('آزمونک اول'), findsOneWidget);
      expect(find.byType(InteractiveViewer), findsOneWidget);
      expect(find.byType(RefreshIndicator), findsOneWidget);
      expect(find.byType(CustomPaint), findsWidgets);
      final roadmapPage = tester.widget<RoadmapPage>(find.byType(RoadmapPage));
      expect(roadmapPage.bgOffset, equals(Offset.zero));

      final viewer = find.byType(InteractiveViewer);
      final bottomNav = find.byType(CurvedNavigationBar);
      expect(
        tester.widget<CurvedNavigationBar>(bottomNav).backgroundColor,
        Colors.transparent,
      );
      expect(
        tester.getBottomLeft(viewer).dy,
        tester.getBottomLeft(bottomNav).dy,
      );
      final controller = tester
          .widget<InteractiveViewer>(viewer)
          .transformationController!;
      final initialX = controller.value.storage[12];

      final path = find.byWidgetPredicate(
        (widget) => widget is CustomPaint && widget.painter is WorldMapPainter,
      );
      final painter =
          tester.widget<CustomPaint>(path).painter as WorldMapPainter;
      final canvasOrigin = tester.getTopLeft(path);
      expect(painter.nodePositions, hasLength(testRoadmap.nodes.length));
      for (final (index, node) in testRoadmap.nodes.indexed) {
        final button = find.byWidgetPredicate(
          (widget) => widget is RoadmapNodeButton && widget.node.id == node.id,
        );
        final graphic = find.descendant(
          of: button,
          matching: find.byType(Image),
        );
        final center = tester.getCenter(graphic) - canvasOrigin;
        expect(
          (center - painter.nodePositions[index]).distance,
          lessThan(0.001),
          reason: '${node.id} must be centered on its path point',
        );
      }
      expect(find.text('شروع کن!').hitTestable(), findsOneWidget);

      await tester.drag(viewer, const Offset(0, -100));
      await tester.pump(const Duration(milliseconds: 700));
      expect(controller.value.storage[12], initialX);
      expect(controller.value.storage[13], 0);

      final horizontalDrag = initialX == 0 ? -120.0 : 120.0;
      await tester.drag(viewer, Offset(horizontalDrag, -100));
      await tester.pump(const Duration(milliseconds: 700));
      expect(controller.value.storage[12], isNot(initialX));
      expect(controller.value.storage[13], 0);

      await tester.sendEventToBinding(
        PointerScrollEvent(
          kind: PointerDeviceKind.trackpad,
          position: tester.getCenter(viewer),
          scrollDelta: const Offset(0, 100),
        ),
      );
      await tester.pump();
      expect(controller.value.storage[13], 0);
    });

    testWidgets('RoadmapPage renders error view with retry button on failure', (
      tester,
    ) async {
      final router = GoRouter(
        initialLocation: '/roadmap',
        routes: [
          GoRoute(
            path: '/roadmap',
            builder: (context, state) =>
                const RoadmapPage(courseId: 'test_course'),
          ),
        ],
      );

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            roadmapProvider.overrideWith(
              () => MockRoadmapNotifier(
                null,
                const RoadmapState(error: 'عدم اتصال به اینترنت'),
              ),
            ),
          ],
          child: MaterialApp.router(routerConfig: router),
        ),
      );

      await tester.pump();
      expect(find.text('عدم اتصال به اینترنت'), findsOneWidget);
      expect(find.text('تلاش مجدد'), findsOneWidget);
    });

    testWidgets(
      'Tapping MascotDock on RoadmapPage opens conversation sheet and explicit mic opens voice recorder',
      (tester) async {
        final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000'));
        dio.httpClientAdapter = _MockApiAdapter();
        final testApiService = ApiService.forTesting(dio: dio);

        final router = GoRouter(
          initialLocation: '/roadmap',
          routes: [
            GoRoute(
              path: '/roadmap',
              builder: (context, state) =>
                  const RoadmapPage(courseId: 'test_course'),
            ),
          ],
        );

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              apiServiceProvider.overrideWithValue(testApiService),
              roadmapProvider.overrideWith(
                () => MockRoadmapNotifier(
                  null,
                  const RoadmapState(
                    roadmap: RoadmapDetail(
                      id: 'rm',
                      courseId: 'test_course',
                      title: 'تست',
                      isPublished: true,
                      nodes: [],
                    ),
                  ),
                ),
              ),
            ],
            child: MaterialApp.router(routerConfig: router),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 700));

        expect(find.byType(VoiceRecorderWidget), findsNothing);
        expect(find.byKey(const Key('pet_agent_text_input')), findsNothing);

        // Tap companion pet to open interactive conversation sheet
        await tester.tap(find.byType(MascotDock));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(find.byKey(const Key('pet_agent_text_input')), findsOneWidget);
        expect(find.byIcon(Icons.mic_rounded), findsOneWidget);

        // Tap explicit mic button to start voice recording
        await tester.tap(find.byIcon(Icons.mic_rounded));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        expect(find.byType(VoiceRecorderWidget), findsOneWidget);

        // Cancel to cleanly dispose timers
        await tester.tap(find.byIcon(Icons.stop_rounded));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        expect(find.byType(VoiceRecorderWidget), findsNothing);
      },
    );

    test('RoadmapNotifier cancels superseded loadRoadmap calls without setting error', () async {
      sqfliteFfiInit();
      final db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
      await Migrations.createTables(db);
      await RoadmapDao.createTables(db);
      final dbService = DatabaseService.forTesting(db);

      final firstCancelCompleter = Completer<void>();
      bool firstCancelled = false;

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1'));
      dio.httpClientAdapter = _CancelAwareAdapter(
        onFetch: (options, cancelFuture) async {
          if (options.path.contains('course_1')) {
            if (cancelFuture != null) {
              unawaited(
                cancelFuture.then((_) {
                  firstCancelled = true;
                  if (!firstCancelCompleter.isCompleted) {
                    firstCancelCompleter.complete();
                  }
                }),
              );
            }
            await firstCancelCompleter.future.timeout(
              const Duration(seconds: 2),
              onTimeout: () {},
            );
            throw DioException(
              requestOptions: options,
              type: DioExceptionType.cancel,
            );
          }

          if (options.path.endsWith('/progress')) {
            return {
              'progress': {
                'roadmapId': 'rm_2',
                'status': 'IN_PROGRESS',
                'currentOrder': 1,
                'nodesProgress': <dynamic>[],
              },
            };
          }
          return {
            'roadmap': {
              'id': 'rm_2',
              'courseId': 'course_2',
              'title': 'دوره دوم',
              'isPublished': true,
              'nodes': <dynamic>[],
            },
          };
        },
      );

      final roadmapApi = RoadmapApi(
        CoreApiClient(
          customCoreDio: dio,
          customCacheService: CacheService(cacheDao: dbService.cacheDao),
        ),
      );
      final notifier = RoadmapNotifier(null, dbService, roadmapApi);

      final firstLoad = notifier.loadRoadmap('course_1', forceRefresh: true);
      await Future<void>.delayed(const Duration(milliseconds: 50));
      final secondLoad = notifier.loadRoadmap('course_2', forceRefresh: true);

      await Future.wait([firstLoad, secondLoad]);
      expect(firstCancelled, isTrue);
      expect(notifier.state.error, isNull);
      expect(notifier.state.roadmap?.courseId, equals('course_2'));
      expect(notifier.state.isLoading, isFalse);
      await db.close();
    });
  });
}

class _CancelAwareAdapter implements HttpClientAdapter {
  final Future<Map<String, dynamic>> Function(
    RequestOptions options,
    Future<void>? cancelFuture,
  )
  onFetch;

  _CancelAwareAdapter({required this.onFetch});

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final payload = await onFetch(options, cancelFuture);
    return ResponseBody.fromString(
      jsonEncode(payload),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}
