import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/user.dart';
import 'package:jahat/pages/student/settings.dart';
import 'package:jahat/provider/user_provider.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  final testUser = User(
    id: 1,
    name: 'رضا علوی',
    mobile: '09123456789',
    password: '',
    avatar: null,
    createdAt: DateTime(2026, 1, 1),
    updatedAt: DateTime(2026, 1, 1),
  );

  GoRouter createTestRouter() {
    return GoRouter(
      initialLocation: '/settings',
      routes: [
        GoRoute(
          path: '/settings',
          builder: (context, state) => const SettingsPage(),
        ),
      ],
    );
  }

  testWidgets('SettingsPage renders avatar with camera badge and subtitle', (
    tester,
  ) async {
    final router = createTestRouter();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          userProviderNotifier.overrideWith(() => _MockUserNotifier(testUser)),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),
    );

    await tester.pumpAndSettle();

    // Verify User initials avatar
    expect(find.text('ر'), findsOneWidget);

    // Verify subtitle
    expect(find.text('تصویر پروفایل (فرمت‌های رایج تصویر)'), findsOneWidget);

    // Verify button
    expect(find.text('تغییر تصویر'), findsOneWidget);
    expect(find.byIcon(Icons.camera_alt_rounded), findsWidgets);
  });

  testWidgets(
    'Tapping upload button opens modal bottom sheet with gallery & camera options',
    (tester) async {
      final router = createTestRouter();

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            userProviderNotifier.overrideWith(
              () => _MockUserNotifier(testUser),
            ),
          ],
          child: MaterialApp.router(routerConfig: router),
        ),
      );

      await tester.pumpAndSettle();

      // Tap change avatar button
      await tester.tap(find.text('تغییر تصویر'));
      await tester.pumpAndSettle();

      // Verify Persian bottom sheet options matching dashboard
      expect(find.text('انتخاب تصویر پروفایل'), findsOneWidget);
      expect(find.text('انتخاب تصویر از گالری'), findsOneWidget);
      expect(find.text('گرفتن عکس با دوربین'), findsOneWidget);
      expect(find.byIcon(Icons.photo_library_rounded), findsOneWidget);
    },
  );
}

class _MockUserNotifier extends UserProvider {
  final User? initialUser;

  _MockUserNotifier(this.initialUser);

  @override
  UserState build() {
    return UserState(userData: initialUser, isLoading: false);
  }
}
