import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/ai/remedial_model.dart';
import 'package:jahat/models/exam/boss_battle_state.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/services/api/api_endpoints.dart';

void main() {
  group('ApiEndpoints Test Suite', () {
    test('core and AI prefix format', () {
      expect(ApiEndpoints.authSendOtp, equals('/api/v1/auth/send-otp'));
      expect(ApiEndpoints.authVerifyOtp, equals('/api/v1/auth/verify-otp'));
      expect(ApiEndpoints.courses, equals('/api/v1/courses'));
      expect(
        ApiEndpoints.courseRoadmap('c1'),
        equals('/api/v1/courses/c1/roadmap'),
      );
      expect(
        ApiEndpoints.courseRoadmapProgress('c1'),
        equals('/api/v1/courses/c1/roadmap/progress'),
      );
      expect(ApiEndpoints.exams, equals('/api/v1/exams'));
      expect(ApiEndpoints.examStart('e1'), equals('/api/v1/exams/e1/start'));
      expect(ApiEndpoints.aiChatStream, equals('/ai/v1/chat/stream'));
      expect(ApiEndpoints.aiExamAnalyze, equals('/ai/v1/exam/analyze'));
    });

    test('resolveUrl properly handles various schemes and relative paths', () {
      expect(ApiEndpoints.resolveUrl(''), equals(''));
      expect(
        ApiEndpoints.resolveUrl('http://cdn.example.com/stream.m3u8'),
        equals('http://cdn.example.com/stream.m3u8'),
      );
      expect(
        ApiEndpoints.resolveUrl('https://example.com/video.mp4'),
        equals('https://example.com/video.mp4'),
      );
      expect(
        ApiEndpoints.resolveUrl('file:///sdcard/Download/video.mp4'),
        equals('file:///sdcard/Download/video.mp4'),
      );
      expect(
        ApiEndpoints.resolveUrl('//cdn.example.com/hls.m3u8'),
        equals('https://cdn.example.com/hls.m3u8'),
      );
      expect(
        ApiEndpoints.resolveUrl('/api/media/hls/123/master.m3u8'),
        equals('${ApiEndpoints.mediaBaseUrl}/api/media/hls/123/master.m3u8'),
      );
      expect(
        ApiEndpoints.resolveUrl('/api/v1/lessons/456/stream'),
        equals('${ApiEndpoints.coreBaseUrl}/api/v1/lessons/456/stream'),
      );
      expect(
        ApiEndpoints.resolveUrl(
          'http://other-host:3000/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8',
        ),
        equals(
          '${ApiEndpoints.mediaBaseUrl}/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8',
        ),
      );
    });
  });

  group('Roadmap Models Test Suite', () {
    test('RoadmapDetail and RoadmapNode deserialization', () {
      final json = {
        'id': 'rd_101',
        'courseId': 'course_55',
        'title': 'مسیر آموزش ریاضی دهم',
        'isPublished': true,
        'nodes': [
          {
            'id': 'node_1',
            'roadmapId': 'rd_101',
            'title': 'مجموعه‌ها و الگوها',
            'type': 'VIDEO_LESSON',
            'order': 1,
            'positionX': 150.0,
            'positionY': 80.0,
            'xpReward': 60,
            'gemsReward': 5,
            'isRequired': true,
            'unlockType': 'PREVIOUS_COMPLETED',
          },
          {
            'id': 'node_2',
            'roadmapId': 'rd_101',
            'title': 'غول معادلات درجه ۲',
            'type': 'BOSS_BATTLE',
            'order': 2,
            'positionX': 220.0,
            'positionY': 240.0,
            'xpReward': 250,
            'gemsReward': 20,
            'isRequired': true,
            'unlockType': 'MIN_SCORE',
            'unlockScore': 75.0,
          },
        ],
      };

      final roadmap = RoadmapDetail.fromJson(json);
      expect(roadmap.id, equals('rd_101'));
      expect(roadmap.nodes.length, equals(2));
      expect(roadmap.nodes[0].type, equals(RoadmapNodeType.videoLesson));
      expect(roadmap.nodes[1].type, equals(RoadmapNodeType.bossBattle));
      expect(roadmap.nodes[1].unlockType, equals(NodeUnlockType.minScore));
      expect(roadmap.nodes[1].unlockScore, equals(75.0));
    });

    test('UserRoadmapProgress lookup for node state', () {
      final progressJson = {
        'roadmapId': 'rd_101',
        'status': 'IN_PROGRESS',
        'currentOrder': 2,
        'nodesProgress': [
          {
            'nodeId': 'node_1',
            'userId': 'usr_1',
            'status': 'COMPLETED',
            'score': 100.0,
            'stars': 3,
            'attempts': 1,
            'completedAt': '2026-09-06T12:00:00Z',
          },
          {
            'nodeId': 'node_2',
            'userId': 'usr_1',
            'status': 'AVAILABLE',
            'stars': 0,
            'attempts': 0,
          },
        ],
      };

      final prog = UserRoadmapProgress.fromJson(progressJson);
      final n1 = prog.progressForNode('node_1');
      expect(n1?.status, equals(NodeProgressStatus.completed));
      expect(n1?.stars, equals(3));

      final n2 = prog.progressForNode('node_2');
      expect(n2?.status, equals(NodeProgressStatus.available));
    });
  });

  group('Boss Battle & AI Remedial Test Suite', () {
    test('BossBattleState HP and turn calculations', () {
      final battle = BossBattleState(
        bossType: PredefinedBossType.mathGolem,
        bossMaxHp: 200,
        bossCurrentHp: 150,
        studentMaxHp: 100,
        studentCurrentHp: 80,
      );

      expect(battle.bossHpPercent, closeTo(0.75, 0.01));
      expect(battle.studentHpPercent, closeTo(0.80, 0.01));

      final nextTurn = battle.copyWith(
        bossCurrentHp: 100,
        currentTurn: 2,
        lastAttackLog: 'ضربه کاری به غول وارد شد! ۵۰ آسیب',
      );
      expect(nextTurn.bossCurrentHp, equals(100));
      expect(nextTurn.bossHpPercent, closeTo(0.50, 0.01));
    });

    test('ExamDiagnosticReport and RemedialAction parsing', () {
      final reportJson = {
        'overallScore': 78.5,
        'grade': 'B+',
        'summary': 'عملکرد شما در مبحث مثلثات نیازمند تقویت است.',
        'strengths': ['محاسبه دترمینان', 'معادلات خط'],
        'weaknesses': ['دایره مثلثاتی و زوایای قرینه'],
        'recommendedStudyTopics': [
          {
            'actionType': 'WATCH_VIDEO_SEGMENT',
            'title': 'مشاهده برش ویدیویی زوایای قرینه',
            'description': 'دقیقه ۱۴ تا ۱۸ جلسه سوم دوره',
            'lessonId': 'les_33',
            'startSeconds': 840,
            'endSeconds': 1080,
          },
          {
            'actionType': 'SOLVE_PRACTICE_QUESTIONS',
            'title': 'تمرین هدفمند',
            'description': 'حل ۵ سوال تستی مشابه',
            'practiceQuestionCount': 5,
          },
        ],
      };

      final report = ExamDiagnosticReport.fromJson(reportJson);
      expect(report.overallScore, equals(78.5));
      expect(report.recommendations.length, equals(2));
      expect(
        report.recommendations[0].actionType,
        equals(RemedialActionType.watchVideoSegment),
      );
      expect(report.recommendations[0].startSeconds, equals(840));
      expect(report.recommendations[1].practiceQuestionCount, equals(5));
    });
  });

  group('Gamification & Pet Sanctuary Test Suite', () {
    test('Gamification level progress percent calculation', () {
      final summary = GamificationSummary(
        totalXp: 350,
        currentLevel: 2,
        levelMinXp: 200,
        levelMaxXp: 400,
        streakDays: 12,
        isStreakActiveToday: true,
      );

      expect(summary.levelProgressPercent, closeTo(0.75, 0.01));
      expect(summary.streakDays, equals(12));
    });

    test('Pet companion evolution progress', () {
      final pet = PetModel(
        id: 'pet_01',
        name: 'جهت‌یار',
        stage: PetEvolutionStage.infant,
        mood: PetMood.happy,
        level: 3,
        currentXp: 450,
        requiredXpForNextStage: 600,
        lastInteractedAt: DateTime.now(),
      );

      expect(pet.evolutionProgress, closeTo(0.75, 0.01));
    });
  });
}
