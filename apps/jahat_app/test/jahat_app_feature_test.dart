import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/config/navigation/navigation_items.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/exam/boss_battle_state.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:jahat/models/video/in_video_quiz.dart';
import 'package:jahat/models/video/video_chapter.dart';
import 'package:jahat/config/routes/app_routes.dart';

void main() {
  group('Jahat Design System & Tokens', () {
    test('JahatColors palette adheres to OKLCH sRGB specs', () {
      expect(JahatColors.background.toARGB32(), equals(0xFFF8FDFE));
      expect(JahatColors.backgroundDark.toARGB32(), equals(0xFF01070B));
      expect(JahatColors.primary.toARGB32(), equals(0xFF2D38C8));
      expect(JahatColors.accent.toARGB32(), equals(0xFFFFCB00));
      expect(JahatColors.nodeCompleted.toARGB32(), equals(0xFF10B981));
    });

    test('Radius ladder adheres to the 6/8/10/14px ladder', () {
      expect(JahatColors.radiusSm, equals(6.0));
      expect(JahatColors.radiusMd, equals(8.0));
      expect(JahatColors.radiusLg, equals(10.0));
      expect(JahatColors.radiusXl, equals(14.0));
      expect(JahatColors.radiusPill, equals(999.0));
    });
  });

  group('Navigation & Routes Mapping', () {
    test('Bottom navigation items include all core hubs', () {
      final paths = bottomNavigationItems.map((i) => i.routePath).toList();
      expect(paths, contains('/dashboard'));
      expect(paths, contains('/roadmap'));
      expect(paths, contains('/chat'));
      expect(paths, contains('/gamification'));
      expect(paths, contains('/profile'));

      // Home (dashboard) sits in the exact center of the bar.
      expect(
        bottomNavigationItems[homeNavigationIndex].routePath,
        '/dashboard',
      );
      expect(homeNavigationIndex, bottomNavigationItems.length ~/ 2);
      // The pet mascot dock is a hold-to-reveal trigger, not a page jump.
      expect(
        bottomNavigationItems[petNavigationIndex].routePath,
        '/gamification',
      );
      expect(petNavigationIndex, bottomNavigationItems.length - 1);
    });

    test('App router defines all required modern user flows', () {
      final routeList = routes;
      final paths = routeList.map((r) => r.path).toList();

      expect(paths, contains('/'));
      expect(paths, contains('/login'));
      expect(paths, contains('/dashboard'));
      expect(paths, contains('/roadmap'));
      expect(paths, contains('/roadmap/:courseId'));
      expect(paths, contains('/player/:lessonId'));
      expect(paths, contains('/chat'));
      expect(paths, contains('/exam/boss/:examId'));
      expect(paths, contains('/exam/result/:submissionId'));
      expect(paths, contains('/gamification'));
      expect(paths, contains('/gamification/leaderboard'));
      expect(paths, contains('/gamification/pet'));
    });
  });

  group('Duolingo-style Roadmap Model Suite', () {
    test('RoadmapNode parsing and types', () {
      final json = {
        'id': 'node_boss_1',
        'roadmapId': 'rd_1',
        'title': 'نبرد با غول فصل اول',
        'type': 'BOSS_BATTLE',
        'order': 5,
        'positionX': 120.0,
        'positionY': 400.0,
        'xpReward': 200,
        'gemsReward': 15,
        'isRequired': true,
        'unlockType': 'PREVIOUS_COMPLETED',
      };

      final node = RoadmapNode.fromJson(json);
      expect(node.id, equals('node_boss_1'));
      expect(node.type, equals(RoadmapNodeType.bossBattle));
      expect(node.xpReward, equals(200));
      expect(node.gemsReward, equals(15));
    });

    test('UserNodeProgress tracking with stars and completion', () {
      final progress = UserNodeProgress(
        nodeId: 'node_1',
        userId: 'u1',
        status: NodeProgressStatus.completed,
        score: 95.0,
        stars: 3,
        completedAt: DateTime.now(),
      );

      expect(progress.status, equals(NodeProgressStatus.completed));
      expect(progress.stars, equals(3));
      expect(progress.score, equals(95.0));
    });
  });

  group('Interactive Video & In-Video Quiz Suite', () {
    test('VideoChapter segment duration and boundaries', () {
      const chapter = VideoChapter(
        id: 'c1',
        title: 'مقدمه و حل مثال اول',
        startSeconds: 60,
        endSeconds: 180,
      );

      expect(chapter.startSeconds, equals(60));
      expect(chapter.endSeconds, equals(180));
    });

    test('InVideoQuiz question and reward parsing', () {
      final json = {
        'id': 'quiz_chk_1',
        'lessonId': 'l_10',
        'timestampSeconds': 145,
        'questionText': 'حاصل عبارت کدام است؟',
        'options': ['گزینه الف', 'گزینه ب', 'گزینه ج'],
        'correctOptionIndex': 1,
        'xpReward': 20,
      };

      final quiz = InVideoQuiz.fromJson(json);
      expect(quiz.timestampSeconds, equals(145));
      expect(quiz.correctOptionIndex, equals(1));
      expect(quiz.options.length, equals(3));
      expect(quiz.xpReward, equals(20));
    });
  });

  group('Boss Battle RPG Suite', () {
    test('BossBattleState health percentage and attack updates', () {
      final state = const BossBattleState(
        bossType: PredefinedBossType.mathGolem,
        bossMaxHp: 100,
        bossCurrentHp: 75,
        studentMaxHp: 100,
        studentCurrentHp: 80,
      );

      expect(state.bossHpPercent, equals(0.75));
      expect(state.studentHpPercent, equals(0.80));

      final updated = state.copyWith(bossCurrentHp: 0, isVictory: true);
      expect(updated.bossHpPercent, equals(0.0));
      expect(updated.isVictory, isTrue);
    });
  });

  group('Telegram-style Chat Models', () {
    test('ChatRoom & ChatMessage creation with delivery status', () {
      final msg = ChatMessage(
        id: 'msg_1',
        roomId: 'room_1',
        senderId: 'me',
        senderName: 'دانش‌آموز',
        isFromMe: true,
        type: MessageType.text,
        content: 'سلام استاد',
        status: MessageDeliveryStatus.sent,
        createdAt: DateTime.now(),
      );

      expect(msg.isFromMe, isTrue);
      expect(msg.status, equals(MessageDeliveryStatus.sent));
      expect(msg.type, equals(MessageType.text));
    });
  });

  group('Gamification & Pet Companion Models', () {
    test('PetModel evolution progress', () {
      final pet = PetModel(
        name: 'جهت‌یار',
        stage: PetEvolutionStage.infant,
        level: 3,
        currentXp: 250,
        requiredXpForNextStage: 500,
        lastInteractedAt: DateTime.now(),
      );

      expect(pet.evolutionProgress, equals(0.5));
      expect(pet.stage, equals(PetEvolutionStage.infant));
    });

    test('GamificationSummary level calculation', () {
      const summary = GamificationSummary(
        totalXp: 180,
        currentLevel: 2,
        levelMinXp: 100,
        levelMaxXp: 200,
        streakDays: 14,
        gems: 25,
      );

      expect(summary.levelProgressPercent, closeTo(0.8, 0.01));
      expect(summary.streakDays, equals(14));
    });
  });
}
