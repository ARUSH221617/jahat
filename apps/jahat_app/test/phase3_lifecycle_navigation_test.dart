import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/hooks/configurators/use_deep_linking.dart';
import 'package:jahat/main.dart';
import 'package:jahat/services/logger/startup_audit_service.dart';
import 'package:jahat/services/push_notification_router.dart';
import 'package:jahat/services/notification_service.dart';
import 'package:jahat/widgets/template.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group(
    'Phase 3 - Item 19 & 20: Parallelize initializeApp & Server Health Gate',
    () {
      test('StartupDependencies.production initializes without throwaway ProviderContainer', () {
        final deps = StartupDependencies.production();
        expect(deps.checkServerHealth, isNotNull);
        expect(deps.loadEnv, isNotNull);
        expect(deps.initializeDatabase, isNotNull);
        expect(deps.initializeNotifications, isNotNull);
        expect(deps.initializeScreenGuard, isNotNull);
        expect(deps.initializeTerrainCache, isNotNull);
        expect(deps.initializeXorCipher, isNotNull);
      });

      test(
        'initializeApp executes steps and finishes with clean result',
        () async {
          final audit = StartupAuditService();
          final executedSteps = <String>[];

          final fakeDeps = StartupDependencies(
            loadEnv: () async {
              executedSteps.add('loadEnv');
            },
            initializeScreenGuard: () async {
              executedSteps.add('initializeScreenGuard');
            },
            initializeXorCipher: () async {
              executedSteps.add('initializeXorCipher');
            },
            initializeNotifications: () async {
              executedSteps.add('initializeNotifications');
            },
            initializeDatabase: () async {
              executedSteps.add('initializeDatabase');
            },
            initializeTerrainCache: () async {
              executedSteps.add('initializeTerrainCache');
            },
            checkServerHealth: () async {
              executedSteps.add('checkServerHealth');
              return true;
            },
          );

          final result = await initializeApp(audit, dependencies: fakeDeps);

          expect(result.errors, isEmpty);
          expect(executedSteps.first, equals('loadEnv'));
          expect(executedSteps, contains('initializeScreenGuard'));
          expect(executedSteps, contains('initializeXorCipher'));
          expect(executedSteps, contains('initializeNotifications'));
          expect(executedSteps, contains('initializeDatabase'));
          expect(executedSteps, contains('initializeTerrainCache'));
          expect(executedSteps, contains('checkServerHealth'));
        },
      );

      test('initializeApp handles unhealthy server gracefully without locking app with errors', () async {
        final audit = StartupAuditService();

        final fakeDeps = StartupDependencies(
          loadEnv: () async {},
          initializeScreenGuard: () async {},
          initializeXorCipher: () async {},
          initializeNotifications: () async {},
          initializeDatabase: () async {},
          initializeTerrainCache: () async {},
          checkServerHealth: () async {
            return false; // Server down/offline
          },
        );

        final result = await initializeApp(audit, dependencies: fakeDeps);

        // Non-blocking: Server being offline does not populate blocking errors
        expect(result.errors, isEmpty);
      });

      test('initializeApp handles server health exception gracefully without locking app with errors', () async {
        final audit = StartupAuditService();

        final fakeDeps = StartupDependencies(
          loadEnv: () async {},
          initializeScreenGuard: () async {},
          initializeXorCipher: () async {},
          initializeNotifications: () async {},
          initializeDatabase: () async {},
          initializeTerrainCache: () async {},
          checkServerHealth: () async {
            throw Exception('Connection refused');
          },
        );

        final result = await initializeApp(audit, dependencies: fakeDeps);

        // Non-blocking: Exception does not populate blocking errors
        expect(result.errors, isEmpty);
      });
    },
  );

  group('Phase 3 - Item 21: AppRouteObserver & Navigation Tracking', () {
    test('AppRouteObserver normalizes and notifies route changes', () async {
      final notifiedRoutes = <String>[];
      final observer = AppRouteObserver((path) {
        notifiedRoutes.add(path);
      });

      final route1 = MaterialPageRoute(
        builder: (_) => const SizedBox(),
        settings: const RouteSettings(name: '/dashboard'),
      );
      final route2 = MaterialPageRoute(
        builder: (_) => const SizedBox(),
        settings: const RouteSettings(name: 'interactive-player'),
      );
      final route3 = MaterialPageRoute(
        builder: (_) => const SizedBox(),
        settings: const RouteSettings(name: 'course-roadmap'),
      );

      observer.didPush(route1, null);
      await Future<void>.delayed(Duration.zero);
      expect(notifiedRoutes.last, equals('/dashboard'));

      observer.didPush(route2, route1);
      await Future<void>.delayed(Duration.zero);
      expect(notifiedRoutes.last, equals('/player'));

      observer.didPush(route3, route2);
      await Future<void>.delayed(Duration.zero);
      expect(notifiedRoutes.last, equals('/roadmap'));
    });
  });

  group('Phase 3 - Item 22: Template Navigation & Nested Scaffold Removal', () {
    testWidgets(
      'Template unwraps nested Scaffold cleanly to avoid double Scaffold',
      (tester) async {
        final key = GlobalKey();

        await tester.pumpWidget(
          ProviderScope(
            child: MaterialApp(
              home: Template(
                pageTitle: 'تست',
                showBottomNav: false,
                showAppBar: false,
                child: Scaffold(
                  key: key,
                  backgroundColor: Colors.purple,
                  body: const Center(child: Text('بدنه داخلی')),
                ),
              ),
            ),
          ),
        );

        // Verify only a single Scaffold widget is rendered
        expect(find.byType(Scaffold), findsOneWidget);
        expect(find.text('بدنه داخلی'), findsOneWidget);
      },
    );

    testWidgets(
      'Template unwraps nested Scaffold wrapped inside Directionality',
      (tester) async {
        await tester.pumpWidget(
          ProviderScope(
            child: MaterialApp(
              home: Template(
                pageTitle: 'تست جهت',
                showBottomNav: false,
                showAppBar: false,
                child: const Directionality(
                  textDirection: TextDirection.rtl,
                  child: Scaffold(
                    body: Center(child: Text('محتوای راست به چپ')),
                  ),
                ),
              ),
            ),
          ),
        );

        // Only 1 Scaffold should exist
        expect(find.byType(Scaffold), findsOneWidget);
        expect(find.text('محتوای راست به چپ'), findsOneWidget);
      },
    );
  });

  group('Phase 3 - Item 23: Deep Linking URL Parsing & Routing', () {
    testWidgets(
      'handleUri supports arush://jahat scheme and navigates to deep link routes',
      (tester) async {
        String? routedLocation;

        final router = GoRouter(
          initialLocation: '/dashboard',
          routes: [
            GoRoute(
              path: '/dashboard',
              builder: (context, state) => const SizedBox(),
            ),
            GoRoute(
              path: '/roadmap/:courseId',
              builder: (_, state) {
                routedLocation = '/roadmap/${state.pathParameters['courseId']}';
                return const SizedBox();
              },
            ),
            GoRoute(
              path: '/player/:lessonId',
              builder: (_, state) {
                routedLocation = '/player/${state.pathParameters['lessonId']}';
                return const SizedBox();
              },
            ),
            GoRoute(
              path: '/exam/:examId',
              builder: (_, state) {
                routedLocation = '/exam/${state.pathParameters['examId']}';
                return const SizedBox();
              },
            ),
            GoRoute(
              path: '/chat/:roomId',
              builder: (_, state) {
                routedLocation = '/chat/${state.pathParameters['roomId']}';
                return const SizedBox();
              },
            ),
          ],
        );

        await tester.pumpWidget(
          ProviderScope(child: MaterialApp.router(routerConfig: router)),
        );

        final element = tester.element(find.byType(SizedBox));
        final ref = ProviderScope.containerOf(element);

        // 1. arush://jahat/roadmap/course-101
        await handleUri(
          Uri.parse('arush://jahat/roadmap/course-101'),
          router,
          ref,
          element,
        );
        await tester.pumpAndSettle();
        expect(routedLocation, equals('/roadmap/course-101'));

        // 2. https://jahat.ir/player/lesson-202
        await handleUri(
          Uri.parse('https://jahat.ir/player/lesson-202'),
          router,
          ref,
          element,
        );
        await tester.pumpAndSettle();
        expect(routedLocation, equals('/player/lesson-202'));

        // 3. https://jahat.academy/exam/exam-303
        await handleUri(
          Uri.parse('https://jahat.academy/exam/exam-303'),
          router,
          ref,
          element,
        );
        await tester.pumpAndSettle();
        expect(routedLocation, equals('/exam/exam-303'));

        // 4. arush://jahat/chat/room-404
        await handleUri(
          Uri.parse('arush://jahat/chat/room-404'),
          router,
          ref,
          element,
        );
        await tester.pumpAndSettle();
        expect(routedLocation, equals('/chat/room-404'));
      },
    );
  });

  group(
    'Phase 3 - Item 24: PushNotificationRouter Valid Destinations & Tap Wiring',
    () {
      test('resolveDestination filters out non-existent routes and maps to valid prefixes', () {
        final pnr = PushNotificationRouter.instance;

        // 1. Valid /roadmap route
        final payloadRoadmap = NotificationNavigationPayload.fromData({
          'type': 'roadmap',
          'courseId': 'course_abc',
        });
        expect(
          pnr.resolveDestination(payloadRoadmap),
          equals('/roadmap/course_abc'),
        );

        // 2. Replaces old class_reminder with /roadmap
        final payloadClassReminder = NotificationNavigationPayload.fromData({
          'type': 'class_reminder',
        });
        expect(
          pnr.resolveDestination(payloadClassReminder),
          equals('/roadmap'),
        );

        // 3. Replaces old homework with /remedial
        final payloadHomework = NotificationNavigationPayload.fromData({
          'type': 'homework',
          'submissionId': 'sub_123',
        });
        expect(
          pnr.resolveDestination(payloadHomework),
          equals('/remedial/sub_123'),
        );

        // 4. Allowed prefixes verification
        final allowedPrefixes = [
          '/roadmap',
          '/player/12',
          '/chat/main',
          '/remedial',
          '/exam/123',
          '/exams',
          '/dashboard',
          '/notifications',
        ];

        for (final prefix in allowedPrefixes) {
          final payload = NotificationNavigationPayload(
            intent: NotificationIntent.unknown,
            routePath: prefix,
            entityIds: const {},
          );
          expect(pnr.resolveDestination(payload), equals(prefix));
        }

        // 5. Unallowed route falls back to /notifications
        final disallowedPayload = NotificationNavigationPayload(
          intent: NotificationIntent.unknown,
          routePath: '/invalid_secret_route',
          entityIds: const {},
        );
        expect(
          pnr.resolveDestination(disallowedPayload),
          equals('/notifications'),
        );
      });

      test('PushNotificationRouter.initialize wires notification tap to NotificationService', () async {
        await PushNotificationRouter.instance.initialize();
        expect(NotificationService().onNotificationTapped, isNotNull);
      });
    },
  );
}
