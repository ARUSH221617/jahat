import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/exam/boss_battle_state.dart';
import 'package:jahat/models/exam/exam_model.dart';

void main() {
  group('Phase 3 - BossBattleState RPG Mechanics', () {
    test('Initial battle state defaults', () {
      const state = BossBattleState(
        bossType: PredefinedBossType.mathGolem,
        bossMaxHp: 120,
        bossCurrentHp: 120,
      );

      expect(state.bossHpPercent, equals(1.0));
      expect(state.studentHpPercent, equals(1.0));
      expect(state.studentShieldPercent, equals(1.0));
      expect(state.comboStreak, equals(0));
      expect(state.isVictory, isFalse);
      expect(state.isDefeat, isFalse);
    });

    test('Player attack reduces boss HP and awards combo bonus', () {
      const initial = BossBattleState(
        bossType: PredefinedBossType.shadowAlgebra,
        bossMaxHp: 100,
        bossCurrentHp: 100,
      );

      final turn1 = initial.applyPlayerAttack(30);
      expect(turn1.bossCurrentHp, equals(70));
      expect(turn1.comboStreak, equals(1));
      expect(turn1.isBossHit, isTrue);
      expect(turn1.isVictory, isFalse);

      final turn2 = turn1.applyPlayerAttack(30);
      expect(turn2.comboStreak, equals(2));
      // damage 30 + combo bonus (2*2=4) = 34
      expect(turn2.bossCurrentHp, equals(70 - 34));
      expect(turn2.isBossHit, isTrue);

      final turn3 = turn2.applyPlayerAttack(50);
      expect(turn3.isVictory, isTrue);
      expect(turn3.bossCurrentHp, equals(0));
      expect(turn3.earnedGems, greaterThan(10));
    });

    test('Boss attack absorbs shield first then HP and resets combo', () {
      const initial = BossBattleState(
        bossType: PredefinedBossType.vectorDragon,
        bossMaxHp: 150,
        bossCurrentHp: 150,
        studentMaxHp: 100,
        studentCurrentHp: 100,
        studentMaxShield: 40,
        studentCurrentShield: 40,
        comboStreak: 3,
      );

      final hit1 = initial.applyBossAttack(25);
      expect(hit1.studentCurrentShield, equals(15));
      expect(hit1.studentCurrentHp, equals(100));
      expect(hit1.comboStreak, equals(0));
      expect(hit1.isStudentHit, isTrue);
      expect(hit1.isDefeat, isFalse);

      final hit2 = hit1.applyBossAttack(35);
      // shield was 15, remainder 20 hits HP => 100 - 20 = 80
      expect(hit2.studentCurrentShield, equals(0));
      expect(hit2.studentCurrentHp, equals(80));

      final hitFatal = hit2.applyBossAttack(100);
      expect(hitFatal.studentCurrentHp, equals(0));
      expect(hitFatal.isDefeat, isTrue);
    });

    test('PredefinedBossType parsing and fallbacks', () {
      expect(
        PredefinedBossType.fromString('CHRONO_TITAN'),
        equals(PredefinedBossType.chronoTitan),
      );
      expect(
        PredefinedBossType.fromString('logic_beast'),
        equals(PredefinedBossType.logicBeast),
      );
      expect(
        PredefinedBossType.fromString('UNKNOWN_BOSS'),
        equals(PredefinedBossType.mathGolem),
      );
    });
  });

  group('Phase 3 - ExamReportDetail & Models Serialization', () {
    test('ExamReportDetail deserializes correctly', () {
      final json = {
        'submissionId': 'sub_001',
        'examId': 'exam_101',
        'examTitle': 'آزمون پایان ترم مشتق',
        'studentScore': 85.5,
        'maxScore': 100.0,
        'percentage': 85.5,
        'percentileRank': 92.0,
        'passed': true,
        'xpEarned': 120,
        'gemsEarned': 15,
        'skillMasteries': [
          {
            'skillName': 'مشتق‌گیری زنجیره‌ای',
            'totalQuestions': 10,
            'correctQuestions': 9,
            'scorePercent': 90.0,
            'percentile': 95.0,
            'isMastered': true,
          },
          {
            'skillName': 'بهینه‌سازی توابع',
            'totalQuestions': 10,
            'correctQuestions': 4,
            'scorePercent': 40.0,
            'percentile': 35.0,
            'isMastered': false,
          },
        ],
        'questionFeedbacks': [
          {
            'questionId': 'q1',
            'questionText': 'مشتق تابع f(x) چیست؟',
            'type': 'MULTIPLE_CHOICE',
            'submissionType': 'DIGITAL',
            'userAnswer': '2',
            'correctAnswer': '2',
            'isCorrect': true,
            'earnedScore': 5.0,
            'maxScore': 5.0,
            'skillTag': 'مشتق‌گیری زنجیره‌ای',
            'explanation': 'راه حل تشریحی...',
          },
        ],
        'remedialLessonId': 'lesson_diff_02',
        'summary': 'عملکرد شما در این آزمون بسیار خوب بود.',
      };

      final report = ExamReportDetail.fromJson(json);
      expect(report.submissionId, equals('sub_001'));
      expect(report.examId, equals('exam_101'));
      expect(report.studentScore, equals(85.5));
      expect(report.skillMasteries.length, equals(2));
      expect(report.skillMasteries.first.isMastered, isTrue);
      expect(report.skillMasteries.last.isMastered, isFalse);
      expect(report.questionFeedbacks.length, equals(1));
      expect(report.remedialLessonId, equals('lesson_diff_02'));
      expect(report.toJson()['examId'], equals('exam_101'));
    });

    test('PaperSubmission creates and converts to JSON', () {
      final submission = PaperSubmission(
        localPath: '/tmp/paper_page_1.jpg',
        remoteUrl: 'https://storage.jahat.ir/papers/p1.jpg',
        pageNumber: 1,
        status: PaperUploadStatus.uploaded,
        progress: 1.0,
        fileSizeBytes: 204800,
        uploadedAt: DateTime.parse('2025-01-01T12:00:00Z'),
      );

      final json = submission.toJson();
      expect(json['localPath'], equals('/tmp/paper_page_1.jpg'));
      expect(
        json['remoteUrl'],
        equals('https://storage.jahat.ir/papers/p1.jpg'),
      );
      expect(json['status'], equals('UPLOADED'));
      expect(submission.isUploaded, isTrue);

      final reconstructed = PaperSubmission.fromJson(json);
      expect(reconstructed.localPath, equals('/tmp/paper_page_1.jpg'));
      expect(
        reconstructed.remoteUrl,
        equals('https://storage.jahat.ir/papers/p1.jpg'),
      );
      expect(reconstructed.pageNumber, equals(1));
    });
  });
}
