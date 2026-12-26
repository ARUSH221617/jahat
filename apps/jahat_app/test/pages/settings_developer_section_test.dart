import 'package:dio/dio.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:jahat/services/dio/network_monitor.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/config/routes/app_routes.dart';
import 'package:jahat/config/routes/developer_routes.dart';
import 'package:jahat/pages/developer/logs_page.dart';
import 'package:jahat/pages/student/settings_developer_section.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:material_ui/material_ui.dart';
import 'package:package_info_plus/package_info_plus.dart';

class _TestUserProvider extends UserProvider {
  @override
  UserState build() => const UserState();
}

void main() {
  testWidgets('version unlocks the local developer menu on the tenth tap', (
    tester,
  ) async {
    PackageInfo.setMockInitialValues(
      appName: 'Jahat',
      packageName: 'ir.jahat',
      version: '1.2.3',
      buildNumber: '45',
      buildSignature: '',
    );
    final auth = AuthStateNotifier(initialAuthStatus: true);
    final settingsRoute = routes.firstWhere(
      (route) => route.path == '/settings',
    );
    final router = GoRouter(
      initialLocation: '/settings',
      routes: [
        GoRoute(
          path: '/settings',
          builder: (context, state) =>
              const Scaffold(body: SettingsDeveloperSection()),
          routes: settingsRoute.routes,
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authStateProvider.overrideWith((ref) => auth),
          userProviderNotifier.overrideWith(_TestUserProvider.new),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();

    final version = find.textContaining('1.2.3 (45)');
    expect(version, findsOneWidget);
    for (var tap = 0; tap < 9; tap++) {
      await tester.tap(version);
    }
    await tester.pump();
    expect(auth.hasLocalDeveloperBadge, isFalse);
    expect(find.text('توسعه‌دهنده'), findsNothing);

    await tester.tap(version);
    await tester.pumpAndSettle();
    expect(auth.hasLocalDeveloperBadge, isTrue);
    expect(find.text('نشان موقت'), findsOneWidget);
    expect(find.text('گزارش‌های برنامه'), findsNothing);
    await tester.tap(find.text('توسعه‌دهنده'));
    await tester.pumpAndSettle();
    expect(router.state.matchedLocation, developerPath);
    expect(find.text('گزارش‌های برنامه'), findsOneWidget);
    expect(find.text('وضعیت شبکه و همگام‌سازی'), findsOneWidget);
    expect(find.text('گزارش‌های خرابی'), findsOneWidget);

    final client = createAppDio();
    client.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          handler.resolve(
            Response(
              requestOptions: request,
              statusCode: 200,
              data: {'count': 3},
            ),
            true,
          );
        },
      ),
    );
    await tester.runAsync(() => client.get('https://example.test/courses'));
    client.close();
    await tester.tap(find.text('پایش درخواست‌های شبکه'));
    await tester.pumpAndSettle();
    expect(router.state.matchedLocation, developerNetworkPath);
    await tester.tap(find.text('GET'));
    await tester.pumpAndSettle();
    expect(find.text('Response'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'missing');
    await tester.pumpAndSettle();
    expect(find.text('GET'), findsNothing);
    router.pop();
    await tester.pumpAndSettle();

    await tester.tap(find.text('گزارش‌های برنامه'));
    await tester.pumpAndSettle();
    expect(router.state.matchedLocation, developerLogsPath);
    expect(find.byType(DeveloperLogsPage), findsOneWidget);
    router.pop();
    await tester.pumpAndSettle();
    expect(router.state.matchedLocation, developerPath);

    await tester.tap(find.text('غیرفعال کردن حالت توسعه‌دهنده'));
    await tester.pumpAndSettle();
    expect(auth.hasLocalDeveloperBadge, isFalse);
    expect(NetworkMonitor.instance.entries, isEmpty);
    expect(NetworkMonitor.instance.recording, isFalse);
    expect(router.state.matchedLocation, '/settings');
    expect(find.text('توسعه‌دهنده'), findsNothing);
  });

  testWidgets('logs page hides its contents without a local badge', (
    tester,
  ) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authStateProvider.overrideWith(
            (ref) => AuthStateNotifier(initialAuthStatus: true),
          ),
        ],
        child: const MaterialApp(home: DeveloperLogsPage()),
      ),
    );
    expect(find.byType(TextField), findsNothing);
    expect(find.text('گزارش‌های برنامه'), findsNothing);
  });
}
