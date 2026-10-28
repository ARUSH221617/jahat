import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/user.dart';
import 'package:jahat/models/user_stats.dart';
import 'package:jahat/pages/student/profile.dart';
import 'package:jahat/provider/dashboard_provider.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/widgets/states/loading_state.dart';

class _MockUserNotifier extends UserProvider {
  final User? initialUser;
  final bool initialLoading;

  _MockUserNotifier({this.initialUser, this.initialLoading = false});

  @override
  UserState build() {
    return UserState(userData: initialUser, isLoading: initialLoading);
  }

  @override
  Future<void> refreshUserData() async {}
}

class _MockGamificationNotifier extends GamificationNotifier {
  final GamificationSummary summary;

  _MockGamificationNotifier(this.summary);

  @override
  GamificationSummary build() {
    return summary;
  }

  @override
  Future<void> fetchProfile() async {}
}

class _MockDashboardNotifier extends DashboardProvider {
  final UserStats? stats;

  _MockDashboardNotifier({this.stats});

  @override
  DashboardState build() {
    return DashboardState(stats: stats);
  }

  @override
  Future<void> refreshData() async {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  final testUser = User(
    id: 101,
    name: 'علی محمدی',
    mobile: '09129876543',
    password: '',
    grade: 'پایه دهم ریاضی',
    avatar: null,
    createdAt: DateTime(2026, 1, 1),
    updatedAt: DateTime(2026, 1, 1),
  );

  const testGamification = GamificationSummary(
    currentLevel: 4,
    totalXp: 850,
    streakDays: 7,
    isStreakActiveToday: true,
    gems: 45,
    coins: 320,
    totalCompletedLessons: 18,
    totalDefeatedBosses: 2,
    unlockedAchievements: ['FIRST_EXAM', 'STREAK_7_DAYS', 'BOSS_SLAYER'],
    rank: 5,
  );

  const testUserStats = UserStats(
    averageGrade: 88.5,
    accuracy: 88.5,
    activeCoursesCount: 3,
    assignmentsLeft: 2,
    daysUntilExams: 5,
    studyTimeMinutes: 340, // 5 hours 40 minutes
    completedTests: 6,
  );

  GoRouter createTestRouter() {
    return GoRouter(
      initialLocation: '/profile',
      routes: [
        GoRoute(
          path: '/profile',
          builder: (context, state) => const StudentProfilePage(),
        ),
      ],
    );
  }

  group('Student Profile Page 4-Section Rebuild Tests', () {
    testWidgets(
      '1. Loading State adheres to Zero-Mock Policy (LoadingState.profile)',
      (tester) async {
        final router = createTestRouter();

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              userProviderNotifier.overrideWith(
                () => _MockUserNotifier(initialLoading: true),
              ),
            ],
            child: MaterialApp.router(routerConfig: router),
          ),
        );

        // Verify layout-matched skeleton shimmer loading state is displayed
        expect(find.byType(LoadingState), findsOneWidget);
      },
    );

    testWidgets(
      '2. Info Section renders user avatar, full name, grade, and level info',
      (tester) async {
        tester.view.physicalSize = const Size(1080, 1920);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        final router = createTestRouter();

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              userProviderNotifier.overrideWith(
                () => _MockUserNotifier(initialUser: testUser),
              ),
              gamificationProvider.overrideWith(
                () => _MockGamificationNotifier(testGamification),
              ),
              dashboardProviderNotifier.overrideWith(
                () => _MockDashboardNotifier(stats: testUserStats),
              ),
            ],
            child: MaterialApp.router(routerConfig: router),
          ),
        );

        await tester.pumpAndSettle();

        // Info card assertions
        expect(find.text('علی محمدی'), findsWidgets);
        expect(find.text('پایه دهم ریاضی'), findsOneWidget);
        expect(find.byIcon(Icons.edit), findsOneWidget);

        // Verify Level, XP, and Streak badges under the info card
        expect(find.text('سطح ۴'), findsWidgets);
        expect(find.text('۸۵۰ XP'), findsWidgets);
        expect(find.text('۷ روز استمرار'), findsOneWidget);
      },
    );

    testWidgets(
      '3. Stat Section renders API-synced metrics (Lessons, Study Time, Tests, Accuracy)',
      (tester) async {
        tester.view.physicalSize = const Size(1080, 1920);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        final router = createTestRouter();

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              userProviderNotifier.overrideWith(
                () => _MockUserNotifier(initialUser: testUser),
              ),
              gamificationProvider.overrideWith(
                () => _MockGamificationNotifier(testGamification),
              ),
              dashboardProviderNotifier.overrideWith(
                () => _MockDashboardNotifier(stats: testUserStats),
              ),
            ],
            child: MaterialApp.router(routerConfig: router),
          ),
        );

        await tester.pumpAndSettle();

        // Verify stat card labels exist
        expect(find.text('درس‌های تکمیل‌شده'), findsOneWidget);
        expect(find.text('زمان مطالعه'), findsOneWidget);
        expect(find.text('آزمون‌ها'), findsOneWidget);
        expect(find.text('دقت پاسخ‌ها'), findsOneWidget);
      },
    );

    testWidgets(
      '4. Achievement Section renders horizontal slider and circular achievements',
      (tester) async {
        tester.view.physicalSize = const Size(1080, 1920);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        final router = createTestRouter();

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              userProviderNotifier.overrideWith(
                () => _MockUserNotifier(initialUser: testUser),
              ),
              gamificationProvider.overrideWith(
                () => _MockGamificationNotifier(testGamification),
              ),
              dashboardProviderNotifier.overrideWith(
                () => _MockDashboardNotifier(stats: testUserStats),
              ),
            ],
            child: MaterialApp.router(routerConfig: router),
          ),
        );

        await tester.pumpAndSettle();

        // Section title
        expect(find.text('دستاوردها'), findsOneWidget);

        // Verify circular achievements appear in horizontal list
        expect(find.text('اولین آزمون'), findsOneWidget);
        expect(find.text('استمرار طلایی'), findsOneWidget);
        expect(find.text('شکارچی غول'), findsOneWidget);

        // Tap on an achievement to open detailed modal
        await tester.tap(find.text('اولین آزمون'));
        await tester.pumpAndSettle();

        // Verify modal opened with details and reward
        expect(
          find.text('شرکت در اولین آزمون و ثبت نمره اولیه در سامانه جهت'),
          findsOneWidget,
        );
        expect(find.text('آزاد شده'), findsOneWidget);
        expect(find.text('بستن'), findsOneWidget);

        // Close modal
        await tester.tap(find.text('بستن'));
        await tester.pumpAndSettle();
      },
    );

    testWidgets(
      '5. Timeline Section renders what comes up and when with day filter chips',
      (tester) async {
        tester.view.physicalSize = const Size(1080, 2200);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        final router = createTestRouter();

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              userProviderNotifier.overrideWith(
                () => _MockUserNotifier(initialUser: testUser),
              ),
              gamificationProvider.overrideWith(
                () => _MockGamificationNotifier(testGamification),
              ),
              dashboardProviderNotifier.overrideWith(
                () => _MockDashboardNotifier(stats: testUserStats),
              ),
            ],
            child: MaterialApp.router(routerConfig: router),
          ),
        );

        await tester.pumpAndSettle();

        // Timeline section title
        expect(find.text('گاه‌شمار برنامه‌ها (Timeline)'), findsOneWidget);

        // Day filters
        expect(find.text('امروز'), findsOneWidget);
        expect(find.text('فردا'), findsOneWidget);
        expect(find.text('روزهای آینده'), findsOneWidget);

        // Verify today schedule events ("what comes up and when")
        expect(find.text('ریاضیات دهم - الگو و دنباله'), findsOneWidget);
        expect(find.text('۰۸:۰۰ - ۰۹:۳۰'), findsOneWidget);

        // Switch to tomorrow tab
        await tester.tap(find.text('فردا'));
        await tester.pumpAndSettle();

        expect(find.text('زیست‌شناسی - سلول و بافت'), findsOneWidget);
        expect(find.text('۰۹:۰۰ - ۱۰:۳۰'), findsOneWidget);
      },
    );
  });
}
