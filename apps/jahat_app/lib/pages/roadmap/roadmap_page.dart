import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_node_button.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_path_painter.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/widgets/template.dart';

/// Duolingo-style organic learning roadmap page for Jahat students.
class RoadmapPage extends ConsumerStatefulWidget {
  final String? courseId;

  const RoadmapPage({super.key, this.courseId});

  @override
  ConsumerState<RoadmapPage> createState() => _RoadmapPageState();
}

class _RoadmapPageState extends ConsumerState<RoadmapPage> {
  final ScrollController _scrollController = ScrollController();
  final String _defaultCourseId = 'course_default';

  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      final targetCourseId = widget.courseId ?? _defaultCourseId;
      ref.read(roadmapProvider.notifier).loadRoadmap(targetCourseId);
    });
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final roadmapState = ref.watch(roadmapProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Template(
      pageTitle: 'نقشه راه آموزشی',
      showBackButton: false,
      showNotificationButton: true,
      child: Scaffold(
        backgroundColor:
            isDark ? JahatColors.backgroundDark : JahatColors.background,
        body: roadmapState.isLoading && roadmapState.roadmap == null
            ? const Center(child: CircularProgressIndicator())
            : roadmapState.error != null && roadmapState.roadmap == null
                ? _buildErrorView(roadmapState.error!)
                : _buildRoadmapContent(context, roadmapState, isDark),
      ),
    );
  }

  Widget _buildErrorView(String error) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.cloud_off_rounded,
                size: 64, color: JahatColors.mutedForeground),
            const SizedBox(height: 16),
            Text(
              error,
              textAlign: TextAlign.center,
              style: const TextStyle(fontFamily: 'IRANSans', fontSize: 16),
            ),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              onPressed: () {
                final targetCourseId = widget.courseId ?? _defaultCourseId;
                ref.read(roadmapProvider.notifier).loadRoadmap(targetCourseId);
              },
              icon: const Icon(Icons.refresh_rounded),
              label: const Text('تلاش مجدد'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRoadmapContent(
    BuildContext context,
    RoadmapState state,
    bool isDark,
  ) {
    final roadmap = state.roadmap ??
        RoadmapDetail(
          id: 'mock',
          courseId: 'mock_c',
          title: 'مسیر آموزش ریاضی دهم',
          isPublished: true,
          nodes: _generateDefaultNodes(),
        );

    final nodes = roadmap.nodes;
    final progress = state.progress;
    final screenWidth = MediaQuery.of(context).size.width;

    // Calculate node coordinates for organic S-curve zigzag
    final List<Offset> positions = [];
    final List<NodeProgressStatus> statuses = [];
    final double verticalSpacing = 130.0;
    final double horizontalAmplitude = (screenWidth * 0.28).clamp(60.0, 140.0);
    final double centerX = screenWidth / 2;

    for (int i = 0; i < nodes.length; i++) {
      // Oscillate around center X (e.g. center -> right -> center -> left -> center...)
      final x = centerX +
          horizontalAmplitude *
              (i % 2 == 0 ? 0.7 : -0.7) *
              (i % 3 == 0 ? 0.2 : 1.0);
      final y = 100.0 + (i * verticalSpacing);
      positions.add(Offset(x, y));

      final nodeProg = progress?.progressForNode(nodes[i].id);
      final status = nodeProg?.status ??
          (i == 0 ? NodeProgressStatus.available : NodeProgressStatus.locked);
      statuses.add(status);
    }

    final totalHeight = 160.0 + (nodes.length * verticalSpacing);

    return Column(
      children: [
        _buildRoadmapHeader(roadmap, progress, isDark),
        Expanded(
          child: SingleChildScrollView(
            controller: _scrollController,
            physics: const BouncingScrollPhysics(),
            child: SizedBox(
              height: totalHeight,
              width: screenWidth,
              child: Stack(
                children: [
                  // Curved connecting path
                  Positioned.fill(
                    child: CustomPaint(
                      painter: RoadmapPathPainter(
                        nodePositions: positions,
                        nodeStatuses: statuses,
                        isDark: isDark,
                      ),
                    ),
                  ),

                  // Node Buttons
                  for (int i = 0; i < nodes.length; i++) ...[
                    Positioned(
                      left: positions[i].dx - 65,
                      top: positions[i].dy - 35,
                      child: RoadmapNodeButton(
                        node: nodes[i],
                        status: statuses[i],
                        stars:
                            progress?.progressForNode(nodes[i].id)?.stars ?? 0,
                        isCurrentTarget: nodes[i].id == state.activeNodeId ||
                            (state.activeNodeId == null &&
                                statuses[i] == NodeProgressStatus.available),
                        onTap: () => _handleNodeTap(nodes[i], statuses[i]),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildRoadmapHeader(
    RoadmapDetail roadmap,
    UserRoadmapProgress? progress,
    bool isDark,
  ) {
    final completedCount = progress?.nodesProgress
            .where((p) => p.status == NodeProgressStatus.completed)
            .length ??
        0;
    final totalNodes = roadmap.nodes.length;
    final percent = totalNodes > 0 ? (completedCount / totalNodes) : 0.0;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        border: Border(
          bottom: BorderSide(
            color: isDark ? JahatColors.borderDark : JahatColors.border,
          ),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  roadmap.title,
                  style: const TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 17,
                    fontWeight: FontWeight.bold,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: JahatColors.accent.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(JahatColors.radiusPill),
                  border: Border.all(color: JahatColors.accent, width: 1),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.bolt_rounded,
                        color: JahatColors.accent, size: 16),
                    const SizedBox(width: 4),
                    Text(
                      '${completedCount * 50} XP',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontWeight: FontWeight.bold,
                        fontSize: 12,
                        color: JahatColors.accent,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(6),
                  child: LinearProgressIndicator(
                    value: percent,
                    minHeight: 8,
                    backgroundColor: isDark ? Colors.white10 : Colors.black12,
                    valueColor:
                        const AlwaysStoppedAnimation(JahatColors.nodeCompleted),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Text(
                '$completedCount از $totalNodes مرحله',
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 12,
                  color: isDark
                      ? JahatColors.mutedForegroundDark
                      : JahatColors.mutedForeground,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  void _handleNodeTap(RoadmapNode node, NodeProgressStatus status) {
    if (status == NodeProgressStatus.locked) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('این مرحله قفل است. لطفاً مراحل پیشین را تکمیل کنید.'),
          duration: Duration(seconds: 2),
        ),
      );
      return;
    }

    switch (node.type) {
      case RoadmapNodeType.videoLesson:
        context.push('/player/${node.lessonId ?? node.id}');
        break;
      case RoadmapNodeType.bossBattle:
        context.push('/exam/boss/${node.examId ?? node.id}');
        break;
      case RoadmapNodeType.miniExam:
      case RoadmapNodeType.finalExam:
        context.push('/exam/${node.examId ?? node.id}');
        break;
      case RoadmapNodeType.readingLesson:
      case RoadmapNodeType.consultation:
      case RoadmapNodeType.task:
        _showTaskModal(node);
        break;
    }
  }

  void _showTaskModal(RoadmapNode node) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.task_alt_rounded,
                      color: JahatColors.primary),
                  const SizedBox(width: 8),
                  Text(
                    node.title,
                    style: const TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                node.description ??
                    'محتوای آموزشی و دستورالعمل این بخش را مطالعه و اجرا نمایید.',
                style: const TextStyle(fontFamily: 'IRANSans', fontSize: 14),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () {
                    ref
                        .read(roadmapProvider.notifier)
                        .completeNode(node.id, stars: 3);
                    Navigator.pop(context);
                  },
                  child: const Text('تکمیل و ادامه مسیر'),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  List<RoadmapNode> _generateDefaultNodes() {
    return [
      const RoadmapNode(
        id: 'node_1',
        roadmapId: 'mock',
        title: 'معرفی دوره و پیش‌نیازها',
        type: RoadmapNodeType.videoLesson,
        order: 1,
        positionX: 0,
        positionY: 0,
        xpReward: 50,
      ),
      const RoadmapNode(
        id: 'node_2',
        roadmapId: 'mock',
        title: 'جزوه آموزشی مفاهیم پایه',
        type: RoadmapNodeType.readingLesson,
        order: 2,
        positionX: 0,
        positionY: 0,
        xpReward: 30,
      ),
      const RoadmapNode(
        id: 'node_3',
        roadmapId: 'mock',
        title: 'آزمونک تسلط مبحث ۱',
        type: RoadmapNodeType.miniExam,
        order: 3,
        positionX: 0,
        positionY: 0,
        xpReward: 80,
      ),
      const RoadmapNode(
        id: 'node_4',
        roadmapId: 'mock',
        title: 'جلسه دوم: معادلات پیشرفته',
        type: RoadmapNodeType.videoLesson,
        order: 4,
        positionX: 0,
        positionY: 0,
        xpReward: 70,
      ),
      const RoadmapNode(
        id: 'node_5',
        roadmapId: 'mock',
        title: '👑 نبرد با غول فصل اول',
        type: RoadmapNodeType.bossBattle,
        order: 5,
        positionX: 0,
        positionY: 0,
        xpReward: 200,
      ),
      const RoadmapNode(
        id: 'node_6',
        roadmapId: 'mock',
        title: 'آزمون جامع نهایی فصل',
        type: RoadmapNodeType.finalExam,
        order: 6,
        positionX: 0,
        positionY: 0,
        xpReward: 300,
      ),
    ];
  }
}
