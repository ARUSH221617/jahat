import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/pages/gamification/skill_tree_page.dart';
import 'package:jahat/services/api.dart';

class _FakeSkillTreeApi implements GamificationApi {
  final List<SkillTreeTopic> topics;
  _FakeSkillTreeApi(this.topics);

  @override
  Future<List<SkillTreeTopic>> getSkillTree(String courseId) async => topics;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeApiService extends ApiService {
  _FakeApiService(Ref ref) : super(ref: ref);

  @override
  Future<List<dynamic>> getEnrolledCourses() async => [
    {'id': 'c1', 'title': 'آموزش جامع مهارت‌های اداری و آفیس'},
  ];
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  final sampleTopics = [
    const SkillTreeTopic(
      id: 'node_1',
      title: 'مبانی ورد و قلم‌ها',
      category: 'ورد',
      isUnlocked: true,
      isCompleted: true,
      x: 140,
      y: 80,
      xpReward: 50,
      totalLessons: 1,
      completedLessons: 1,
    ),
    const SkillTreeTopic(
      id: 'node_2',
      title: 'جداول و تصاویر',
      category: 'ورد',
      isUnlocked: true,
      isCompleted: true,
      dependencies: ['node_1'],
      x: 250,
      y: 180,
      xpReward: 60,
      totalLessons: 1,
      completedLessons: 1,
    ),
    const SkillTreeTopic(
      id: 'node_3',
      title: 'کوییز ورد',
      category: 'آزمون',
      isUnlocked: true,
      isCompleted: true,
      dependencies: ['node_2'],
      x: 180,
      y: 280,
      xpReward: 80,
      totalLessons: 1,
      completedLessons: 1,
    ),
    const SkillTreeTopic(
      id: 'node_4',
      title: 'ورود به اکسل',
      category: 'اکسل',
      isUnlocked: true,
      isCompleted: true,
      dependencies: ['node_3'],
      x: 120,
      y: 380,
      xpReward: 90,
      totalLessons: 1,
      completedLessons: 1,
    ),
    const SkillTreeTopic(
      id: 'node_5',
      title: 'نبرد گولم ریاضی اکسل',
      category: 'غول مرحله',
      isUnlocked: true,
      isCompleted: true,
      dependencies: ['node_4'],
      x: 230,
      y: 480,
      xpReward: 150,
      totalLessons: 1,
      completedLessons: 1,
    ),
  ];

  group('SkillTreePage Visual & Interactive UI Tests', () {
    testWidgets(
      'renders all course nodes with protected pills and boss styling',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(800, 1000));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              apiServiceProvider.overrideWith((ref) => _FakeApiService(ref)),
              gamificationApiProvider.overrideWithValue(
                _FakeSkillTreeApi(sampleTopics),
              ),
            ],
            child: const MaterialApp(home: SkillTreePage(courseId: 'c1')),
          ),
        );

        await tester.pumpAndSettle();

        // 1. All topic titles rendered
        expect(find.text('مبانی ورد و قلم‌ها'), findsOneWidget);
        expect(find.text('جداول و تصاویر'), findsOneWidget);
        expect(find.text('کوییز ورد'), findsOneWidget);
        expect(find.text('ورود به اکسل'), findsOneWidget);
        expect(find.text('نبرد گولم ریاضی اکسل'), findsOneWidget);

        // 2. Boss badge rendered on boss battle node
        expect(find.text('غول'), findsOneWidget);

        // 3. Recenter view button & course selector
        expect(find.byIcon(Icons.center_focus_strong_rounded), findsOneWidget);
        expect(find.text('آموزش جامع مهارت‌های اداری و آفیس'), findsOneWidget);
        expect(find.text('5/5'), findsOneWidget);

        // 4. Interactive bottom sheet opens on node tap
        await tester.tap(find.text('مبانی ورد و قلم‌ها'));
        await tester.pumpAndSettle();

        expect(find.text('مرور دوباره مبحث'), findsOneWidget);
        expect(find.text('50 XP پاداش'), findsOneWidget);
      },
    );
  });
}
