import 'package:jahat/models/roadmap/roadmap_model.dart';

/// Pass mark used when a node has an unlock rule but no `unlockScore`.
///
/// The same default the server applies (DEFAULT_MIN_PASS_SCORE).
const double defaultMinPassScore = 60;

/// Whether `node`'s unlock rule is satisfied by its prerequisite's progress.
///
/// The client-side copy of the server rule (data-model.md section 3.4), used
/// only to decide what is open while offline; the server stays the
/// authority and recomputes the same rule on every sync. [prerequisite] is
/// null when the node has no prerequisite at all (first in order), which
/// satisfies every rule except [NodeUnlockType.manualByAdmin] - that one is
/// only ever opened by an admin.
bool isUnlockRuleSatisfied(RoadmapNode node, UserNodeProgress? prerequisite) {
  switch (node.unlockType) {
    case NodeUnlockType.manualByAdmin:
      return false;
    case NodeUnlockType.minScore:
      final threshold = node.unlockScore ?? defaultMinPassScore;
      return prerequisite != null && (prerequisite.score ?? 0) >= threshold;
    case NodeUnlockType.starsCount:
      final threshold = node.unlockScore ?? defaultMinPassScore;
      return prerequisite != null && prerequisite.stars >= threshold;
    case NodeUnlockType.previousCompleted:
      return prerequisite == null ||
          prerequisite.status == NodeProgressStatus.completed;
  }
}

/// The node whose progress gates [node]: its `requiredNodeId` when that is a
/// node of [nodes], otherwise the node before it in `order`. Null when
/// [node] comes first.
RoadmapNode? resolvePrerequisite(RoadmapNode node, List<RoadmapNode> nodes) {
  final requiredId = node.requiredNodeId;
  if (requiredId != null) {
    for (final candidate in nodes) {
      if (candidate.id == requiredId) return candidate;
    }
  }

  RoadmapNode? previous;
  for (final candidate in nodes) {
    if (candidate.id == node.id) continue;
    if (candidate.order < node.order &&
        (previous == null || candidate.order > previous.order)) {
      previous = candidate;
    }
  }
  return previous;
}

/// Whether [node] is open for the learner given the progress of every node.
///
/// Any recorded status other than `locked` means the learner may enter it
/// (a completed, started or failed node, or one an admin unlocked). A node
/// with no recorded progress, or a locked one, is open only when its rule
/// is satisfied by its prerequisite's progress.
bool isNodeUnlocked(
  RoadmapNode node,
  List<RoadmapNode> nodes,
  UserNodeProgress? Function(String nodeId) progressFor,
) {
  final own = progressFor(node.id);
  if (own != null && own.status != NodeProgressStatus.locked) return true;

  final prerequisiteNode = resolvePrerequisite(node, nodes);
  if (prerequisiteNode == null) {
    return node.unlockType != NodeUnlockType.manualByAdmin;
  }
  final prerequisiteProgress = progressFor(prerequisiteNode.id);
  if (prerequisiteProgress == null) return false;
  return isUnlockRuleSatisfied(node, prerequisiteProgress);
}
