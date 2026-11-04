import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/pages/gamification/skill_tree_page.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/widgets/states/loading_state.dart';

class MockApiForSkillTree extends ApiService {
  final Completer<List<dynamic>> enrolledCoursesCompleter =
      Completer<List<dynamic>>();

  MockApiForSkillTree(Ref ref) : super(ref: ref);

  @override
  Future<List<dynamic>> getEnrolledCourses() {
    return enrolledCoursesCompleter.future;
  }
}

class MockGamificationApi implements GamificationApi {
  final Completer<List<SkillTreeTopic>> skillTreeCompleter =
      Completer<List<SkillTreeTopic>>();

  @override
  Future<List<SkillTreeTopic>> getSkillTree(String courseId) {
    return skillTreeCompleter.future;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('SkillTreePage Skeleton Loading Tests', () {
    testWidgets(
      'SkillTreePage shows LoadingState.skillTree skeleton and never shows mock data while loading',
      (tester) async {
        late MockApiForSkillTree mockApiService;
        final mockGamificationApi = MockGamificationApi();

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              apiServiceProvider.overrideWith((ref) {
                mockApiService = MockApiForSkillTree(ref);
                return mockApiService;
              }),
              gamificationApiProvider.overrideWithValue(mockGamificationApi),
            ],
            child: const MaterialApp(
              home: SkillTreePage(courseId: 'c_flutter'),
            ),
          ),
        );

        // First frame: initial loading
        await tester.pump();

        // 1. Must render skeleton loading like roadmap page
        expect(find.byType(LoadingState), findsOneWidget);

        // 2. Must NEVER show mock math data
        expect(find.text('مجموعه‌ها و الگوها'), findsNothing);
        expect(find.text('اتحادهای جبری'), findsNothing);
        expect(find.text('توان و ریشه‌گیری'), findsNothing);
        expect(find.text('معادلات درجه دوم'), findsNothing);

        // Complete enrolled courses
        mockApiService.enrolledCoursesCompleter.complete([
          {
            'id': 'c_flutter',
            'title': 'دوره فلاتر پیشرفته',
          },
        ]);
        await tester.pump();

        // Still loading tree for current course: skeleton MUST remain visible and NO mock data
        expect(find.byType(LoadingState), findsOneWidget);
        expect(find.text('مجموعه‌ها و الگوها'), findsNothing);

        // Complete skill tree with real course topics
        mockGamificationApi.skillTreeCompleter.complete([
          const SkillTreeTopic(
            id: 'node_dart_basics',
            title: 'مبانی دارت',
            category: 'فلاتر',
            description: 'آشنایی با سینتکس دارت',
            isUnlocked: true,
            isCompleted: true,
            dependencies: [],
            x: 180,
            y: 80,
            totalLessons: 3,
            completedLessons: 3,
            xpReward: 100,
          ),
        ]);

        await tester.pumpAndSettle();

        // 3. Skeleton is gone, real course tree is displayed
        expect(find.byType(LoadingState), findsNothing);
        expect(find.text('مبانی دارت'), findsOneWidget);
        expect(find.text('مجموعه‌ها و الگوها'), findsNothing);
      },
    );

    testWidgets(
      'SkillTreePage shows empty state without mock data when course has no tree',
      (tester) async {
        late MockApiForSkillTree mockApiService;
        final mockGamificationApi = MockGamificationApi();

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              apiServiceProvider.overrideWith((ref) {
                mockApiService = MockApiForSkillTree(ref);
                return mockApiService;
              }),
              gamificationApiProvider.overrideWithValue(mockGamificationApi),
            ],
            child: const MaterialApp(
              home: SkillTreePage(courseId: 'c_empty'),
            ),
          ),
        );

        await tester.pump();

        // Initially shows skeleton
        expect(find.byType(LoadingState), findsOneWidget);
        expect(find.text('مجموعه‌ها و الگوها'), findsNothing);

        // Complete enrolled courses
        mockApiService.enrolledCoursesCompleter.complete([
          {
            'id': 'c_empty',
            'title': 'دوره خالی',
          },
        ]);
        await tester.pump();

        // Return empty skill tree from API
        mockGamificationApi.skillTreeCompleter.complete([]);

        await tester.pumpAndSettle();

        // Must show empty state and never show mock data
        expect(find.byType(LoadingState), findsNothing);
        expect(find.text('درختی برای این دوره ثبت نشده است'), findsOneWidget);
        expect(find.text('مجموعه‌ها و الگوها'), findsNothing);
      },
    );
  });
}
