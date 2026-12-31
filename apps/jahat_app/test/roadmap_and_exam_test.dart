import 'package:flutter/painting.dart' show Color;
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/exam/boss_battle_state.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/models/roadmap/roadmap_unlock.dart';

RoadmapNode _node({
  required String id,
  required int order,
  NodeUnlockType unlockType = NodeUnlockType.previousCompleted,
  double? unlockScore,
  String? requiredNodeId,
}) {
  return RoadmapNode(
    id: id,
    roadmapId: 'rm-1',
    title: 'Node $id',
    type: RoadmapNodeType.videoLesson,
    order: order,
    positionX: order * 100.0,
    positionY: 120.0,
    unlockType: unlockType,
    unlockScore: unlockScore,
    requiredNodeId: requiredNodeId,
  );
}

void main() {
  group('roadmap_unlock', () {
    test('isUnlockRuleSatisfied evaluates all NodeUnlockType variants', () {
      final prevNode = _node(id: 'n2', order: 2);
      expect(isUnlockRuleSatisfied(prevNode, null), isTrue);
      expect(
        isUnlockRuleSatisfied(
          prevNode,
          const UserNodeProgress(
            nodeId: 'n1',
            status: NodeProgressStatus.inProgress,
          ),
        ),
        isFalse,
      );
      expect(
        isUnlockRuleSatisfied(
          prevNode,
          const UserNodeProgress(
            nodeId: 'n1',
            status: NodeProgressStatus.completed,
          ),
        ),
        isTrue,
      );

      final defaultMinScoreNode = _node(
        id: 'n3',
        order: 3,
        unlockType: NodeUnlockType.minScore,
      );
      expect(
        isUnlockRuleSatisfied(
          defaultMinScoreNode,
          const UserNodeProgress(
            nodeId: 'n2',
            status: NodeProgressStatus.completed,
            score: 59.9,
          ),
        ),
        isFalse,
      );
      expect(
        isUnlockRuleSatisfied(
          defaultMinScoreNode,
          const UserNodeProgress(
            nodeId: 'n2',
            status: NodeProgressStatus.completed,
            score: defaultMinPassScore,
          ),
        ),
        isTrue,
      );

      final customScoreNode = _node(
        id: 'n4',
        order: 4,
        unlockType: NodeUnlockType.minScore,
        unlockScore: 80,
      );
      expect(
        isUnlockRuleSatisfied(
          customScoreNode,
          const UserNodeProgress(
            nodeId: 'n3',
            status: NodeProgressStatus.completed,
            score: 79,
          ),
        ),
        isFalse,
      );
      expect(
        isUnlockRuleSatisfied(
          customScoreNode,
          const UserNodeProgress(
            nodeId: 'n3',
            status: NodeProgressStatus.completed,
            score: 85,
          ),
        ),
        isTrue,
      );

      final starsNode = _node(
        id: 'n5',
        order: 5,
        unlockType: NodeUnlockType.starsCount,
        unlockScore: 2,
      );
      expect(
        isUnlockRuleSatisfied(
          starsNode,
          const UserNodeProgress(
            nodeId: 'n4',
            status: NodeProgressStatus.completed,
            stars: 1,
          ),
        ),
        isFalse,
      );
      expect(
        isUnlockRuleSatisfied(
          starsNode,
          const UserNodeProgress(
            nodeId: 'n4',
            status: NodeProgressStatus.completed,
            stars: 2,
          ),
        ),
        isTrue,
      );

      final manualNode = _node(
        id: 'n6',
        order: 6,
        unlockType: NodeUnlockType.manualByAdmin,
      );
      expect(isUnlockRuleSatisfied(manualNode, null), isFalse);
      expect(
        isUnlockRuleSatisfied(
          manualNode,
          const UserNodeProgress(
            nodeId: 'n5',
            status: NodeProgressStatus.completed,
            score: 100,
            stars: 3,
          ),
        ),
        isFalse,
      );
    });

    test('resolvePrerequisite uses requiredNodeId when present, else order fallback', () {
      final n1 = _node(id: 'n1', order: 1);
      final n2 = _node(id: 'n2', order: 2);
      final n3 = _node(id: 'n3', order: 3, requiredNodeId: 'n1');
      final n4 = _node(id: 'n4', order: 4, requiredNodeId: 'missing-id');
      final nodes = [n4, n2, n1, n3];

      expect(resolvePrerequisite(n1, nodes), isNull);
      expect(resolvePrerequisite(n2, nodes)?.id, 'n1');
      expect(resolvePrerequisite(n3, nodes)?.id, 'n1');
      // Missing requiredNodeId gracefully falls back to previous in order.
      expect(resolvePrerequisite(n4, nodes)?.id, 'n3');
    });

    test(
      'isNodeUnlocked respects own non-locked progress and manualByAdmin gate',
      () {
        final firstAuto = _node(id: 'n1', order: 1);
        final firstManual = _node(
          id: 'm1',
          order: 1,
          unlockType: NodeUnlockType.manualByAdmin,
        );
        final second = _node(
          id: 'n2',
          order: 2,
          unlockType: NodeUnlockType.minScore,
          unlockScore: 70,
        );
        final nodes = [firstAuto, second];

        expect(isNodeUnlocked(firstAuto, nodes, (_) => null), isTrue);
        expect(
          isNodeUnlocked(firstManual, [firstManual], (_) => null),
          isFalse,
        );

        // Failed or started own status remains enterable.
        expect(
          isNodeUnlocked(
            second,
            nodes,
            (id) => id == 'n2'
                ? const UserNodeProgress(
                    nodeId: 'n2',
                    status: NodeProgressStatus.failed,
                  )
                : null,
          ),
          isTrue,
        );

        // Locked own status requires prerequisite satisfaction.
        expect(
          isNodeUnlocked(
            second,
            nodes,
            (id) => id == 'n1'
                ? const UserNodeProgress(
                    nodeId: 'n1',
                    status: NodeProgressStatus.completed,
                    score: 75,
                  )
                : const UserNodeProgress(
                    nodeId: 'n2',
                    status: NodeProgressStatus.locked,
                  ),
          ),
          isTrue,
        );
      },
    );
  });

  group('BiomeBackgroundVariant & RoadmapDetail', () {
    test('BiomeBackgroundVariant clamps tintOpacity to 0.14, resolves URLs, and roundtrips JSON', () {
      final variant = BiomeBackgroundVariant.fromJson({
        'source': 'ai',
        'presetKey': 'desert',
        'rasterUrl': 'https://cdn.jahat.local/light.webp',
        'darkRasterUrl': '   ',
        'tintColor': '#224466',
        'tintOpacity': 0.85,
        'version': 2,
      });

      expect(variant.tintOpacity, closeTo(0.14, 1e-9));
      expect(variant.tintColor, const Color(0xFF224466));
      // Blank darkRasterUrl falls back to rasterUrl in dark mode.
      expect(
        variant.resolveUrl(isDark: true),
        'https://cdn.jahat.local/light.webp',
      );
      expect(
        variant.resolveUrl(isDark: false),
        'https://cdn.jahat.local/light.webp',
      );

      final withDark = BiomeBackgroundVariant.fromJson({
        'rasterUrl': 'https://cdn.jahat.local/light.webp',
        'darkRasterUrl': 'https://cdn.jahat.local/dark.webp',
        'tintOpacity': 0.08,
      });
      expect(
        withDark.resolveUrl(isDark: true),
        'https://cdn.jahat.local/dark.webp',
      );

      final roundtrip = BiomeBackgroundVariant.fromJson(variant.toJson());
      expect(roundtrip.source, 'ai');
      expect(roundtrip.presetKey, 'desert');
      expect(roundtrip.tintOpacity, closeTo(0.14, 1e-9));
      expect(roundtrip.version, 2);
    });

    test('RoadmapDetail sorts nodes by order and resolves chapter background overrides', () {
      final detail = RoadmapDetail.fromJson({
        'id': 'rm-1',
        'courseId': 'c-1',
        'title': 'فصل اول',
        'isPublished': true,
        'canvasConfig': {
          'background': {
            'default': {'rasterUrl': 'https://cdn.jahat.local/default.webp'},
            'chapters': {
              'ch-2': {'rasterUrl': 'https://cdn.jahat.local/ch2.webp'},
            },
          },
        },
        'nodes': [
          {'id': 'b', 'roadmapId': 'rm-1', 'title': 'Second', 'order': 2},
          {'id': 'a', 'roadmapId': 'rm-1', 'title': 'First', 'order': 1},
        ],
      });

      expect(detail.nodes.map((n) => n.id), ['a', 'b']);
      expect(
        detail.backgroundConfig?.resolveForChapter('ch-2')?.rasterUrl,
        'https://cdn.jahat.local/ch2.webp',
      );
      expect(
        detail.backgroundConfig?.resolveForChapter('ch-1')?.rasterUrl,
        'https://cdn.jahat.local/default.webp',
      );

      const progress = UserRoadmapProgress(
        roadmapId: 'rm-1',
        nodesProgress: [
          UserNodeProgress(nodeId: 'a', status: NodeProgressStatus.completed),
        ],
      );
      expect(detail.completionPercent(progress), closeTo(0.5, 1e-9));
      expect(detail.isCompleted(progress), isFalse);
    });
  });

  group('BossBattleState', () {
    test('PredefinedBossType.fromString resolves case-insensitively with mathGolem fallback', () {
      expect(
        PredefinedBossType.fromString('vector_dragon'),
        PredefinedBossType.vectorDragon,
      );
      expect(
        PredefinedBossType.fromString('CHRONO_TITAN'),
        PredefinedBossType.chronoTitan,
      );
      expect(
        PredefinedBossType.fromString('unknown_boss'),
        PredefinedBossType.mathGolem,
      );
    });

    test('applyPlayerAttack increments combo, XP, and marks victory on 0 HP', () {
      const initial = BossBattleState(
        bossType: PredefinedBossType.shadowAlgebra,
        bossMaxHp: 100,
        bossCurrentHp: 100,
      );

      // First hit: combo 1 -> no combo bonus, baseScore 25
      final hit1 = initial.applyPlayerAttack(30);
      expect(hit1.comboStreak, 1);
      expect(hit1.lastDamageDealt, 30);
      expect(hit1.bossCurrentHp, 70);
      expect(hit1.earnedXp, 25);
      expect(hit1.isVictory, isFalse);

      // Second hit: combo 2 -> +4 dmg (34), +10 bonus XP (25+10=35 -> total 60)
      final hit2 = hit1.applyPlayerAttack(30);
      expect(hit2.comboStreak, 2);
      expect(hit2.lastDamageDealt, 34);
      expect(hit2.bossCurrentHp, 36);
      expect(hit2.earnedXp, 60);

      // Third hit: combo 3 -> +6 dmg (46) knocks boss to 0, victory +15 gems
      final hit3 = hit2.applyPlayerAttack(40);
      expect(hit3.comboStreak, 3);
      expect(hit3.bossCurrentHp, 0);
      expect(hit3.isVictory, isTrue);
      expect(hit3.earnedGems, 15);
    });

    test('applyBossAttack absorbs damage via shield before HP and triggers defeat', () {
      const state = BossBattleState(
        bossType: PredefinedBossType.mathGolem,
        bossMaxHp: 120,
        bossCurrentHp: 80,
        studentMaxHp: 100,
        studentCurrentHp: 100,
        studentMaxShield: 50,
        studentCurrentShield: 30,
        comboStreak: 3,
      );

      // Damage within shield: shield drops 30 -> 10, HP stays 100, combo resets
      final absorbed = state.applyBossAttack(20);
      expect(absorbed.studentCurrentShield, 10);
      expect(absorbed.studentCurrentHp, 100);
      expect(absorbed.comboStreak, 0);
      expect(absorbed.isDefeat, isFalse);

      // Damage exceeds remaining shield (10): 90 spills into HP -> HP 10
      final broken = absorbed.applyBossAttack(100);
      expect(broken.studentCurrentShield, 0);
      expect(broken.studentCurrentHp, 10);
      expect(broken.isDefeat, isFalse);

      // Fatal blow -> HP 0, isDefeat true
      final defeated = broken.applyBossAttack(25);
      expect(defeated.studentCurrentHp, 0);
      expect(defeated.isDefeat, isTrue);
    });
  });
}
