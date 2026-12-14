import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/models/roadmap/roadmap_unlock.dart';

/// D11 / T030: the client-side copy of the server's unlock rule.
///
/// The cases mirror server/core-api/test/modules/roadmap_unlock.test.ts, so
/// the offline decision and the server's cannot drift apart unnoticed.
void main() {
  RoadmapNode node({
    String id = 'n',
    int order = 1,
    NodeUnlockType unlockType = NodeUnlockType.previousCompleted,
    double? unlockScore,
    String? requiredNodeId,
  }) {
    return RoadmapNode(
      id: id,
      roadmapId: 'rm-1',
      title: id,
      type: RoadmapNodeType.videoLesson,
      order: order,
      positionX: 0,
      positionY: 0,
      unlockType: unlockType,
      unlockScore: unlockScore,
      requiredNodeId: requiredNodeId,
    );
  }

  UserNodeProgress progress({
    NodeProgressStatus status = NodeProgressStatus.locked,
    double? score,
    int stars = 0,
  }) {
    return UserNodeProgress(
      nodeId: 'prerequisite',
      userId: 'user-1',
      status: status,
      score: score,
      stars: stars,
    );
  }

  group('isUnlockRuleSatisfied (every unlockType)', () {
    test('PREVIOUS_COMPLETED: unlocked when the prerequisite is completed', () {
      final rule = node();
      expect(
        isUnlockRuleSatisfied(
          rule,
          progress(status: NodeProgressStatus.completed),
        ),
        isTrue,
      );
      expect(
        isUnlockRuleSatisfied(
          rule,
          progress(status: NodeProgressStatus.available),
        ),
        isFalse,
      );
      expect(
        isUnlockRuleSatisfied(
          rule,
          progress(status: NodeProgressStatus.locked),
        ),
        isFalse,
      );
    });

    test(
      'PREVIOUS_COMPLETED with no prerequisite at all (first node): unlocked',
      () {
        expect(isUnlockRuleSatisfied(node(), null), isTrue);
      },
    );

    test(
      'MIN_SCORE: unlocked when the prerequisite score meets unlockScore',
      () {
        final rule = node(unlockType: NodeUnlockType.minScore, unlockScore: 80);
        expect(
          isUnlockRuleSatisfied(
            rule,
            progress(status: NodeProgressStatus.completed, score: 85),
          ),
          isTrue,
        );
        expect(
          isUnlockRuleSatisfied(
            rule,
            progress(status: NodeProgressStatus.completed, score: 75),
          ),
          isFalse,
        );
        expect(
          isUnlockRuleSatisfied(
            rule,
            progress(status: NodeProgressStatus.completed),
          ),
          isFalse,
          reason: 'no score is not enough',
        );
        expect(isUnlockRuleSatisfied(rule, null), isFalse);
      },
    );

    test('MIN_SCORE without unlockScore: falls back to the 60 default', () {
      final rule = node(unlockType: NodeUnlockType.minScore);
      expect(
        isUnlockRuleSatisfied(
          rule,
          progress(status: NodeProgressStatus.completed, score: 60),
        ),
        isTrue,
      );
      expect(
        isUnlockRuleSatisfied(
          rule,
          progress(status: NodeProgressStatus.completed, score: 59),
        ),
        isFalse,
      );
    });

    test('STARS_COUNT: unlockScore is a star threshold', () {
      final rule = node(unlockType: NodeUnlockType.starsCount, unlockScore: 2);
      expect(
        isUnlockRuleSatisfied(
          rule,
          progress(status: NodeProgressStatus.completed, stars: 2),
        ),
        isTrue,
      );
      expect(
        isUnlockRuleSatisfied(
          rule,
          progress(status: NodeProgressStatus.completed, stars: 3),
        ),
        isTrue,
      );
      expect(
        isUnlockRuleSatisfied(
          rule,
          progress(status: NodeProgressStatus.completed, stars: 1),
        ),
        isFalse,
      );
    });

    test('MANUAL_BY_ADMIN: never unlocked automatically', () {
      final rule = node(unlockType: NodeUnlockType.manualByAdmin);
      expect(
        isUnlockRuleSatisfied(
          rule,
          progress(status: NodeProgressStatus.completed, score: 100, stars: 3),
        ),
        isFalse,
      );
      expect(isUnlockRuleSatisfied(rule, null), isFalse);
    });
  });

  group('resolvePrerequisite (requiredNodeId with previous-in-order fallback)', () {
    final nodes = [
      node(id: 'a', order: 1),
      node(id: 'b', order: 2),
      node(id: 'c', order: 3, requiredNodeId: 'a'),
    ];
    String? prerequisiteId(RoadmapNode subject, List<RoadmapNode> list) =>
        resolvePrerequisite(subject, list)?.id;

    test('uses requiredNodeId when it points at a node in the roadmap', () {
      expect(prerequisiteId(nodes[2], nodes), 'a');
    });

    test(
      'falls back to the previous node in order when requiredNodeId is not set',
      () {
        expect(prerequisiteId(nodes[1], nodes), 'a');
      },
    );

    test(
      'falls back to the previous node when requiredNodeId points outside',
      () {
        final dangling = node(id: 'd', order: 4, requiredNodeId: 'not-here');
        expect(prerequisiteId(dangling, [...nodes, dangling]), 'c');
      },
    );

    test('is not fooled by a roadmap whose nodes are stored out of order', () {
      final shuffled = [nodes[2], nodes[0], nodes[1]];
      expect(prerequisiteId(nodes[1], shuffled), 'a');
    });

    test('returns null for the first node in order', () {
      expect(prerequisiteId(nodes[0], nodes), isNull);
    });
  });

  group('isNodeUnlocked (recorded progress, then the rule)', () {
    final nodes = [
      node(id: 'a', order: 1),
      node(id: 'b', order: 2),
      node(id: 'm', order: 3, unlockType: NodeUnlockType.manualByAdmin),
    ];

    test('a node the learner already started, finished or failed is open', () {
      for (final status in [
        NodeProgressStatus.available,
        NodeProgressStatus.inProgress,
        NodeProgressStatus.completed,
        NodeProgressStatus.failed,
      ]) {
        expect(
          isNodeUnlocked(nodes[1], nodes, (_) => progress(status: status)),
          isTrue,
          reason: status.name,
        );
      }
    });

    test('a locked node follows its rule against the prerequisite', () {
      expect(isNodeUnlocked(nodes[1], nodes, (_) => null), isFalse);
      expect(
        isNodeUnlocked(
          nodes[1],
          nodes,
          (id) =>
              id == 'a' ? progress(status: NodeProgressStatus.completed) : null,
        ),
        isTrue,
      );
    });

    test(
      'a MANUAL_BY_ADMIN node opens only once an admin made it available',
      () {
        expect(
          isNodeUnlocked(
            nodes[2],
            nodes,
            (id) => id == 'b'
                ? progress(status: NodeProgressStatus.completed)
                : null,
          ),
          isFalse,
          reason: 'a completed prerequisite does not open it',
        );
        expect(
          isNodeUnlocked(
            nodes[2],
            nodes,
            (id) => id == 'm'
                ? progress(status: NodeProgressStatus.available)
                : null,
          ),
          isTrue,
          reason: 'the admin unlock wrote AVAILABLE',
        );
      },
    );

    test('a low MIN_SCORE result keeps the next node closed', () {
      final gated = [
        node(id: 'exam', order: 1),
        node(
          id: 'next',
          order: 2,
          unlockType: NodeUnlockType.minScore,
          unlockScore: 80,
        ),
      ];
      bool open(double score) => isNodeUnlocked(
        gated[1],
        gated,
        (id) => id == 'exam'
            ? progress(status: NodeProgressStatus.completed, score: score)
            : null,
      );

      expect(open(75), isFalse);
      expect(open(85), isTrue);
    });
  });
}
