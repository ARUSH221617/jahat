import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_node_button.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';

class _TestRoadmapNotifier extends RoadmapNotifier {
  _TestRoadmapNotifier(RoadmapDetail roadmap, UserRoadmapProgress progress)
    : _initialRoadmap = roadmap,
      _initialProgress = progress,
      super(ApiService.forTesting(), DatabaseService());

  final RoadmapDetail _initialRoadmap;
  final UserRoadmapProgress _initialProgress;

  @override
  RoadmapState build() {
    return RoadmapState(
      roadmap: _initialRoadmap,
      progress: _initialProgress,
      activeNodeId: _initialRoadmap.nodes.first.id,
    );
  }
}

void main() {
  final sampleNode = RoadmapNode(
    id: 'n1',
    roadmapId: 'rm-1',
    title: 'آزمون میان‌دوره',
    type: RoadmapNodeType.miniExam,
    order: 1,
    positionX: 0,
    positionY: 0,
  );

  final sampleRoadmap = RoadmapDetail(
    id: 'rm-1',
    courseId: 'c1',
    title: 'نقشه آزمون',
    nodes: [sampleNode],
  );

  group('RoadmapNotifier attempt & FAILED state (T038)', () {
    test(
      'startAttempt increments attempts and failAttempt keeps FAILED state',
      () async {
        final initialProgress = UserRoadmapProgress(
          roadmapId: 'rm-1',
          status: 'IN_PROGRESS',
          currentOrder: 1,
          nodesProgress: [
            const UserNodeProgress(
              nodeId: 'n1',
              userId: 'u1',
              status: NodeProgressStatus.available,
            ),
          ],
        );

        final container = ProviderContainer(
          overrides: [
            roadmapProvider.overrideWith(
              () => _TestRoadmapNotifier(sampleRoadmap, initialProgress),
            ),
          ],
        );
        addTearDown(container.dispose);

        final notifier = container.read(roadmapProvider.notifier);

        await notifier.startAttempt('n1');
        var prog = container
            .read(roadmapProvider)
            .progress!
            .progressForNode('n1')!;
        expect(prog.attempts, 1);
        expect(prog.status, NodeProgressStatus.inProgress);

        await notifier.failAttempt('n1', score: 45);
        prog = container.read(roadmapProvider).progress!.progressForNode('n1')!;
        expect(prog.status, NodeProgressStatus.failed);
        expect(prog.score, 45);
        expect(prog.attempts, 1);
      },
    );
  });

  group('RoadmapNodeButton FAILED state (T032)', () {
    testWidgets('renders retry affordance and triggers onTap for retry', (
      WidgetTester tester,
    ) async {
      var tapped = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: sampleNode,
              status: NodeProgressStatus.failed,
              onTap: () => tapped = true,
            ),
          ),
        ),
      );

      expect(find.byIcon(Icons.refresh_rounded), findsOneWidget);

      final semanticsFinder = find.bySemanticsLabel(
        RegExp('نیاز به تلاش مجدد'),
      );
      expect(semanticsFinder, findsOneWidget);

      await tester.tap(find.byType(RoadmapNodeButton));
      await tester.pump();
      expect(tapped, isTrue);
    });
  });
}
