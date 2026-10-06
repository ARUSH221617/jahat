import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/pet_provider.dart';
import 'package:jahat/widgets/gamification/gamification_header.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('1. XP Level Progression Tests', () {
    test('Calculates level correctly from total XP', () {
      expect(GamificationSummary.calculateLevel(0), equals(1));
      expect(GamificationSummary.calculateLevel(100), equals(1));
      expect(GamificationSummary.calculateLevel(199), equals(1));
      expect(GamificationSummary.calculateLevel(200), equals(2));
      expect(GamificationSummary.calculateLevel(399), equals(2));
      expect(GamificationSummary.calculateLevel(400), equals(3));
      expect(GamificationSummary.calculateLevel(599), equals(3));
      expect(GamificationSummary.calculateLevel(1000), equals(6));
    });

    test('Min and max XP boundary thresholds for levels', () {
      expect(GamificationSummary.minXpForLevel(1), equals(0));
      expect(GamificationSummary.maxXpForLevel(1), equals(200));

      expect(GamificationSummary.minXpForLevel(2), equals(200));
      expect(GamificationSummary.maxXpForLevel(2), equals(400));

      expect(GamificationSummary.minXpForLevel(3), equals(400));
      expect(GamificationSummary.maxXpForLevel(3), equals(600));

      // Level 0 or negative defaults to 0-200
      expect(GamificationSummary.minXpForLevel(0), equals(0));
      expect(GamificationSummary.maxXpForLevel(0), equals(200));
    });

    test('levelProgressPercent computes and clamps accurately', () {
      const summaryStart = GamificationSummary(totalXp: 0, level: 1);
      expect(summaryStart.levelProgressPercent, equals(0.0));

      const summaryMid = GamificationSummary(totalXp: 100, level: 1);
      expect(summaryMid.levelProgressPercent, closeTo(0.5, 0.001));

      const summaryLevel2Mid = GamificationSummary(totalXp: 300, level: 2);
      expect(summaryLevel2Mid.levelProgressPercent, closeTo(0.5, 0.001));

      // Clamping test
      const summaryOverflow = GamificationSummary(totalXp: 800, level: 1);
      expect(summaryOverflow.levelProgressPercent, equals(1.0));
    });

    test('addXp updates totalXp and promotes level dynamically', () {
      const initial = GamificationSummary(totalXp: 150, level: 1);
      final updated = initial.addXp(100);

      expect(updated.totalXp, equals(250));
      expect(updated.level, equals(2));
      expect(updated.levelProgressPercent, closeTo(0.25, 0.001));
    });

    test('GamificationSummary JSON serialization roundtrip', () {
      final summary = GamificationSummary(
        totalXp: 850,
        streakDays: 14,
        gems: 45,
        coins: 1200,
        level: 5,
        achievements: const ['first_login', 'streak_7', 'math_master'],
        lastStudyDate: DateTime(2025, 3, 1),
      );

      final json = summary.toJson();
      expect(json['totalXp'], equals(850));
      expect(json['streakDays'], equals(14));
      expect(json['gems'], equals(45));
      expect(json['coins'], equals(1200));
      expect(json['level'], equals(5));
      expect(json['achievements'], contains('math_master'));

      final restored = GamificationSummary.fromJson(json);
      expect(restored.totalXp, equals(summary.totalXp));
      expect(restored.streakDays, equals(summary.streakDays));
      expect(restored.gems, equals(summary.gems));
      expect(restored.coins, equals(summary.coins));
      expect(restored.level, equals(summary.level));
      expect(restored.achievements, equals(summary.achievements));
    });
  });

  group('2. Streak Calculation Tests', () {
    test('First study session sets streak to 1', () {
      final streak = GamificationSummary.calculateStreak(
        0,
        null,
        DateTime(2025, 3, 10),
      );
      expect(streak, equals(1));
    });

    test('Studying again on the same calendar day preserves streak', () {
      final lastStudy = DateTime(2025, 3, 10, 8, 30);
      final todaySameDay = DateTime(2025, 3, 10, 20, 15);

      final streak = GamificationSummary.calculateStreak(
        7,
        lastStudy,
        todaySameDay,
      );
      expect(streak, equals(7));
    });

    test('Studying on consecutive day increments streak', () {
      final lastStudy = DateTime(2025, 3, 10, 22, 0);
      final todayNextDay = DateTime(2025, 3, 11, 7, 30);

      final streak = GamificationSummary.calculateStreak(
        7,
        lastStudy,
        todayNextDay,
      );
      expect(streak, equals(8));
    });

    test('Missing one or more full days resets streak to 1', () {
      final lastStudy = DateTime(2025, 3, 8, 14, 0);
      final todaySkipped = DateTime(2025, 3, 10, 10, 0);

      final streak = GamificationSummary.calculateStreak(
        15,
        lastStudy,
        todaySkipped,
      );
      expect(streak, equals(1));
    });

    test('recordDailyActivity updates streak and study timestamp', () {
      final initial = GamificationSummary(
        totalXp: 100,
        streakDays: 4,
        lastStudyDate: DateTime(2025, 3, 1),
      );

      final nextDay = DateTime(2025, 3, 2);
      final updated = initial.recordDailyActivity(nextDay);

      expect(updated.streakDays, equals(5));
      expect(updated.lastStudyDate, equals(nextDay));
    });
  });

  group('3. Pet Evolution Stages & Companion Tests', () {
    test(
      'Evolves companion through egg, infant, teen, and master milestones',
      () {
        expect(PetEvolutionStage.stageForXp(0), equals(PetEvolutionStage.egg));
        expect(
          PetEvolutionStage.stageForXp(149),
          equals(PetEvolutionStage.egg),
        );

        expect(
          PetEvolutionStage.stageForXp(150),
          equals(PetEvolutionStage.infant),
        );
        expect(
          PetEvolutionStage.stageForXp(599),
          equals(PetEvolutionStage.infant),
        );

        expect(
          PetEvolutionStage.stageForXp(600),
          equals(PetEvolutionStage.teen),
        );
        expect(
          PetEvolutionStage.stageForXp(1499),
          equals(PetEvolutionStage.teen),
        );

        expect(
          PetEvolutionStage.stageForXp(1500),
          equals(PetEvolutionStage.master),
        );
        expect(
          PetEvolutionStage.stageForXp(5000),
          equals(PetEvolutionStage.master),
        );
      },
    );

    test('Required XP milestones match stage evolution targets', () {
      expect(
        PetEvolutionStage.requiredXpForStage(PetEvolutionStage.egg),
        equals(150),
      );
      expect(
        PetEvolutionStage.requiredXpForStage(PetEvolutionStage.infant),
        equals(600),
      );
      expect(
        PetEvolutionStage.requiredXpForStage(PetEvolutionStage.teen),
        equals(1500),
      );
      expect(
        PetEvolutionStage.requiredXpForStage(PetEvolutionStage.master),
        equals(5000),
      );
    });

    test('PetEvolutionStage and PetMood parse strings case-insensitively', () {
      expect(
        PetEvolutionStage.fromString('egg'),
        equals(PetEvolutionStage.egg),
      );
      expect(
        PetEvolutionStage.fromString('INFANT'),
        equals(PetEvolutionStage.infant),
      );
      expect(
        PetEvolutionStage.fromString('teen'),
        equals(PetEvolutionStage.teen),
      );
      expect(
        PetEvolutionStage.fromString('MASTER'),
        equals(PetEvolutionStage.master),
      );
      expect(
        PetEvolutionStage.fromString('unknown'),
        equals(PetEvolutionStage.infant),
      );

      expect(PetMood.fromString('happy'), equals(PetMood.happy));
      expect(PetMood.fromString('SLEEPY'), equals(PetMood.sleepy));
      expect(PetMood.fromString('hungry'), equals(PetMood.hungry));
      expect(PetMood.fromString('STUDYING'), equals(PetMood.studying));
      expect(PetMood.fromString('invalid'), equals(PetMood.happy));
    });

    test('PetModel serialization, evolutionProgress, energy, and getters', () {
      final pet = PetModel(
        id: 'jahat_pet_1',
        name: 'جهت‌یار دانا',
        stage: PetEvolutionStage.teen,
        mood: PetMood.studying,
        level: 4,
        currentXp: 750,
        requiredXpForNextStage: 1500,
        activeSkin: 'cosmic_purple',
        activeHat: 'crown',
        lastInteractedAt: DateTime(2025, 3, 1),
      );

      expect(pet.evolutionProgress, equals(0.5));
      expect(pet.energy, equals(50));
      expect(pet.equippedSkin, equals('cosmic_purple'));
      expect(pet.equippedHat, equals('crown'));

      final json = pet.toJson();
      final restored = PetModel.fromJson(json);

      expect(restored.id, equals(pet.id));
      expect(restored.name, equals(pet.name));
      expect(restored.stage, equals(PetEvolutionStage.teen));
      expect(restored.mood, equals(PetMood.studying));
      expect(restored.currentXp, equals(750));
      expect(restored.equippedSkin, equals('cosmic_purple'));
      expect(restored.equippedHat, equals('crown'));
    });

    test(
      'PetNotifier handles feeding, training, sleeping, and customization',
      () async {
        final notifier = PetNotifier();

        // Test Feed
        await notifier.feed();
        expect(notifier.state.mood, equals(PetMood.happy));
        expect(notifier.state.currentXp, greaterThanOrEqualTo(65));

        // Test Train
        await notifier.train();
        expect(notifier.state.mood, equals(PetMood.studying));
        expect(notifier.state.currentXp, greaterThanOrEqualTo(95));

        // Test Sleep
        await notifier.sleep();
        expect(notifier.state.mood, equals(PetMood.sleepy));

        // Test Customization
        await notifier.customize(
          equippedSkin: 'gold_sun',
          equippedHat: 'grad_cap',
        );
        expect(notifier.state.equippedSkin, equals('gold_sun'));
        expect(notifier.state.equippedHat, equals('grad_cap'));
      },
    );
  });

  group('4. Leaderboard Sorting & Ranking Tests', () {
    test('LeaderboardEntry JSON serialization roundtrip', () {
      const entry = LeaderboardEntry(
        rank: 1,
        name: 'سارا رضایی',
        avatarUrl: 'https://example.com/avatar.jpg',
        xp: 3200,
        streak: 21,
        isMe: false,
      );

      final json = entry.toJson();
      expect(json['rank'], equals(1));
      expect(json['name'], equals('سارا رضایی'));
      expect(json['xp'], equals(3200));
      expect(json['streak'], equals(21));
      expect(json['isMe'], isFalse);

      final restored = LeaderboardEntry.fromJson(json);
      expect(restored.name, equals(entry.name));
      expect(restored.xp, equals(entry.xp));
      expect(restored.streak, equals(entry.streak));
      expect(restored.rank, equals(entry.rank));
    });

    test('sortAndRank orders descending by XP, then streak, and assigns 1-based ranks', () {
      final rawList = [
        const LeaderboardEntry(
          rank: 0,
          name: 'C',
          avatarUrl: '',
          xp: 1200,
          streak: 5,
        ),
        const LeaderboardEntry(
          rank: 0,
          name: 'A',
          avatarUrl: '',
          xp: 2500,
          streak: 12,
        ),
        const LeaderboardEntry(
          rank: 0,
          name: 'B2',
          avatarUrl: '',
          xp: 1800,
          streak: 10,
        ),
        const LeaderboardEntry(
          rank: 0,
          name: 'B1',
          avatarUrl: '',
          xp: 1800,
          streak: 20,
        ), // higher streak
      ];

      final ranked = LeaderboardEntry.sortAndRank(rawList);

      expect(ranked.length, equals(4));

      // Rank 1: A (2500 XP)
      expect(ranked[0].rank, equals(1));
      expect(ranked[0].name, equals('A'));

      // Rank 2: B1 (1800 XP, 20 streak)
      expect(ranked[1].rank, equals(2));
      expect(ranked[1].name, equals('B1'));

      // Rank 3: B2 (1800 XP, 10 streak)
      expect(ranked[2].rank, equals(3));
      expect(ranked[2].name, equals('B2'));

      // Rank 4: C (1200 XP)
      expect(ranked[3].rank, equals(4));
      expect(ranked[3].name, equals('C'));
    });

    test('GamificationNotifier awards achievements and boosts XP & gems without duplicates', () {
      final notifier = GamificationNotifier();

      final initialXp = notifier.state.totalXp;
      final initialGems = notifier.state.gems;

      notifier.awardAchievement('speed_learner');

      expect(notifier.state.achievements, contains('speed_learner'));
      expect(notifier.state.totalXp, equals(initialXp + 50));
      expect(notifier.state.gems, equals(initialGems + 5));

      // Duplicate award should not double-count
      notifier.awardAchievement('speed_learner');
      expect(notifier.state.totalXp, equals(initialXp + 50));
      expect(notifier.state.gems, equals(initialGems + 5));
    });

    test(
      'GamificationNotifier fetches sorted weekly and all-time leaderboards',
      () async {
        final notifier = GamificationNotifier();

        final weekly = await notifier.fetchWeeklyLeaderboard();
        expect(weekly, isNotEmpty);
        expect(weekly.first.rank, equals(1));
        expect(weekly.first.xp, greaterThanOrEqualTo(weekly.last.xp));

        final allTime = await notifier.fetchAllTimeLeaderboard();
        expect(allTime, isNotEmpty);
        expect(allTime.first.rank, equals(1));
        expect(allTime.first.xp, greaterThanOrEqualTo(allTime.last.xp));
      },
    );
  });

  group('5. Skill Tree Node Unlock Logic Tests', () {
    test('SkillTreeTopic serialization and lesson progress', () {
      final topic = SkillTreeTopic(
        id: 'topic_math_1',
        title: 'معادلات دیفرانسیل',
        category: 'ریاضی مهندسی',
        isUnlocked: true,
        isCompleted: false,
        dependencies: const ['calc_2'],
        x: 150.0,
        y: 280.0,
        completedLessons: 3,
        totalLessons: 6,
        xpReward: 120,
      );

      expect(topic.progressPercent, equals(0.5));

      final json = topic.toJson();
      expect(json['id'], equals('topic_math_1'));
      expect(json['totalLessons'], equals(6));
      expect(json['completedLessons'], equals(3));
      expect(json['dependencies'], equals(['calc_2']));

      final restored = SkillTreeTopic.fromJson(json);
      expect(restored.id, equals(topic.id));
      expect(restored.title, equals(topic.title));
      expect(restored.x, equals(topic.x));
      expect(restored.y, equals(topic.y));
      expect(restored.progressPercent, equals(0.5));
    });

    test('canUnlock logic respects single and multi-dependency chains', () {
      final rootNode = SkillTreeTopic(
        id: 's1',
        title: 'مفاهیم پایه',
        category: 'پایه',
        dependencies: const [],
      );
      expect(rootNode.canUnlock({}), isTrue);

      final childNode = SkillTreeTopic(
        id: 's2',
        title: 'جبر',
        category: 'جبر',
        dependencies: const ['s1'],
      );
      expect(childNode.canUnlock({}), isFalse);
      expect(childNode.canUnlock({'s1'}), isTrue);

      final branchConvergenceNode = SkillTreeTopic(
        id: 's6',
        title: 'ترکیبی پیشرفته',
        category: 'جامع',
        dependencies: const ['s4', 's5'],
      );
      expect(branchConvergenceNode.canUnlock({'s4'}), isFalse);
      expect(branchConvergenceNode.canUnlock({'s5'}), isFalse);
      expect(branchConvergenceNode.canUnlock({'s4', 's5'}), isTrue);
    });

    test('SkillTreeNotifier unlocks downstream nodes upon lesson and topic completion', () {
      final notifier = SkillTreeNotifier();

      // Initial state: s1 is completed, s2 and s3 are unlocked, s4, s5, s6 locked
      final initialS4 = notifier.state.firstWhere((t) => t.id == 's4');
      final initialS6 = notifier.state.firstWhere((t) => t.id == 's6');
      expect(
        initialS4.isUnlocked,
        isTrue,
      ); // depends on s2 which was completed initially
      expect(initialS6.isUnlocked, isFalse);

      // Complete s4
      notifier.completeTopic('s4');
      expect(
        notifier.state.firstWhere((t) => t.id == 's4').isCompleted,
        isTrue,
      );

      // s6 still locked because s5 is not yet completed
      expect(
        notifier.state.firstWhere((t) => t.id == 's6').isUnlocked,
        isFalse,
      );

      // Now unlock and complete s5
      notifier.unlockTopic('s5');
      notifier.completeTopic('s5');
      expect(
        notifier.state.firstWhere((t) => t.id == 's5').isCompleted,
        isTrue,
      );

      // Now s6 dependencies ('s4' and 's5') are all satisfied -> s6 must unlock!
      expect(notifier.state.firstWhere((t) => t.id == 's6').isUnlocked, isTrue);
    });
  });

  group('6. Gamification Header Widget Tests', () {
    testWidgets(
      'GamificationHeader renders streak flame, level badge, XP, gems, and coins',
      (tester) async {
        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              gamificationProvider.overrideWith(
                (ref) => _MockGamificationNotifier(),
              ),
            ],
            child: const MaterialApp(
              home: Scaffold(
                body: Directionality(
                  textDirection: TextDirection.rtl,
                  child: GamificationHeader(),
                ),
              ),
            ),
          ),
        );

        await tester.pump();

        // Verify streak flame icon & text
        expect(
          find.byIcon(Icons.local_fire_department_rounded),
          findsOneWidget,
        );
        expect(find.text('۷ روز'), findsOneWidget);

        // Verify level badge
        expect(find.text('سطح ۳'), findsOneWidget);

        // Verify XP text
        expect(find.text('۴۸۰ XP'), findsOneWidget);

        // Verify Gems
        expect(find.byIcon(Icons.diamond_rounded), findsOneWidget);
        expect(find.text('۲۵'), findsOneWidget);

        // Verify Coins
        expect(find.byIcon(Icons.monetization_on_rounded), findsOneWidget);
        expect(find.text('۳۵۰'), findsOneWidget);

        // Verify LinearProgressIndicator presence
        expect(find.byType(LinearProgressIndicator), findsOneWidget);
      },
    );
  });
}

class _MockGamificationNotifier extends GamificationNotifier {
  _MockGamificationNotifier() : super() {
    state = const GamificationSummary(
      totalXp: 480,
      streakDays: 7,
      gems: 25,
      coins: 350,
      level: 3,
      achievements: ['welcome'],
    );
  }
}
