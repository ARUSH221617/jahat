import 'dart:async' show unawaited;
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:jahat/services/world/terrain_cache.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/models/world/biome.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_node_button.dart';
import 'package:jahat/pages/roadmap/roadmap_layout_constants.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_node_content_sheet.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/provider/pet_agent_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:jahat/widgets/roadmap/world_map_canvas.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/loading_state.dart';

/// Horizontally-scrolling Living World Arcade Roadmap page (§5.1 & §8.1).
class RoadmapPage extends ConsumerStatefulWidget {
  final String? courseId;
  final Offset bgOffset;

  const RoadmapPage({super.key, this.courseId, this.bgOffset = Offset.zero});

  @override
  ConsumerState<RoadmapPage> createState() => _RoadmapPageState();
}

class _RoadmapPageState extends ConsumerState<RoadmapPage>
    with TickerProviderStateMixin {
  final TransformationController _transformationController =
      TransformationController();
  late String _currentCourseId;
  bool _hasAutoScrolled = false;
  int _activeBiomeIndex = 0;
  int? _previousBiomeIndex;
  String? _selectedChapterId;
  String? _activeCustomRasterUrl;
  String? _previousCustomRasterUrl;
  String? _requestedCustomRasterUrl;
  bool _isLoadingCourses = true;
  double _lastViewportWidth = 0;
  double _lastViewportHeight = 0;
  double _lastCanvasHeight = 0;
  double _lastTotalWidth = 0;

  List<Map<String, dynamic>> _availableCourses = [];

  late AnimationController _biomeTransitionController;
  late AnimationController _panZoomController;
  Animation<Matrix4>? _panZoomAnimation;

  @override
  void initState() {
    super.initState();
    _currentCourseId = widget.courseId ?? '';
    _biomeTransitionController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
      value: 1.0,
    );
    _panZoomController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 550),
    )..addListener(_onPanZoomTick);

    if (widget.courseId == null) {
      final activeCourse = ref.read(activeCourseIdProvider);
      if (activeCourse != null && activeCourse.isNotEmpty) {
        _currentCourseId = activeCourse;
      }
      _fetchEnrolledCourses();
    } else {
      _isLoadingCourses = false;
    }

    Future.microtask(() {
      if (!mounted) return;
      if (_currentCourseId.isNotEmpty) {
        ref.read(activeCourseIdProvider.notifier).setCourseId(_currentCourseId);
        ref.read(roadmapProvider.notifier).loadRoadmap(_currentCourseId);
        ref
            .read(petAgentProvider.notifier)
            .setContext(courseId: _currentCourseId);
      }
    });
  }

  void _onPanZoomTick() {
    if (_panZoomAnimation != null && mounted) {
      _transformationController.value = _panZoomAnimation!.value;
    }
  }

  Future<void> _fetchEnrolledCourses() async {
    try {
      final apiService = ref.read(apiServiceProvider);
      final rawCourses = await apiService.getEnrolledCourses();
      if (!mounted) return;

      final parsed = rawCourses
          .whereType<Map<dynamic, dynamic>>()
          .map((c) {
            final id = c['id']?.toString() ?? '';
            final title =
                (c['product'] as Map?)?['title']?.toString() ??
                c['title']?.toString() ??
                'دوره آموزشی';
            final rawChapters =
                (c['chapters'] as List?)
                    ?.whereType<Map<dynamic, dynamic>>()
                    .map((ch) {
                      return {
                        'id': ch['id']?.toString() ?? '',
                        'title': ch['title']?.toString() ?? 'فصل',
                        'order': (ch['order'] as num?)?.toInt() ?? 0,
                      };
                    })
                    .toList() ??
                <Map<String, dynamic>>[];
            return {'id': id, 'title': title, 'chapters': rawChapters};
          })
          .where((c) => (c['id'] as String).isNotEmpty)
          .toList();

      setState(() {
        _availableCourses = parsed;
        _isLoadingCourses = false;
      });

      if (parsed.isNotEmpty) {
        final hasCurrent = parsed.any((c) => c['id'] == _currentCourseId);
        if (!hasCurrent) {
          final firstCourseId = parsed.first['id'] as String;
          _onSwitchCourse(firstCourseId);
        }
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _isLoadingCourses = false;
        });
      }
    }
  }

  void _onSwitchCourse(String newCourseId) {
    if (_currentCourseId == newCourseId) return;
    _panZoomController.stop();
    _transformationController.value = Matrix4.identity();
    setState(() {
      _currentCourseId = newCourseId;
      _hasAutoScrolled = false;
      _activeBiomeIndex = 0;
      _selectedChapterId = null;
      _activeCustomRasterUrl = null;
      _previousCustomRasterUrl = null;
      _requestedCustomRasterUrl = null;
    });
    ref.read(activeCourseIdProvider.notifier).setCourseId(newCourseId);
    ref.read(roadmapProvider.notifier).loadRoadmap(newCourseId);
    ref.read(petAgentProvider.notifier).setContext(courseId: newCourseId);
  }

  @override
  void didUpdateWidget(covariant RoadmapPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.courseId != widget.courseId) {
      _panZoomController.stop();
      _transformationController.value = Matrix4.identity();
      _hasAutoScrolled = false;
      _currentCourseId = widget.courseId ?? '';
      _activeCustomRasterUrl = null;
      _previousCustomRasterUrl = null;
      _requestedCustomRasterUrl = null;
      if (_currentCourseId.isNotEmpty) {
        ref.read(activeCourseIdProvider.notifier).setCourseId(_currentCourseId);
        ref.read(roadmapProvider.notifier).loadRoadmap(_currentCourseId);
        ref
            .read(petAgentProvider.notifier)
            .setContext(courseId: _currentCourseId);
      }
    }
  }

  @override
  void dispose() {
    _panZoomController.removeListener(_onPanZoomTick);
    _panZoomController.dispose();
    _biomeTransitionController.dispose();
    _transformationController.dispose();
    super.dispose();
  }

  Matrix4 _clampedHorizontalMatrix({
    required double targetTx,
    required double viewportWidth,
    required double totalWidth,
    required double viewportHeight,
    required double canvasHeight,
    double? scale,
  }) {
    // ponytail: canvas zoom is disabled; scale pinned to 1.0. Re-enable by
    // restoring InteractiveViewer min/maxScale and the 0.6–1.8 clamp here.
    final s = 1.0;
    final minTx = math.min(0.0, viewportWidth - totalWidth * s);
    final clampedTx = targetTx.clamp(minTx, 0.0);
    final currentTy = _transformationController.value.storage[13];
    final minTy = math.min(0.0, viewportHeight - canvasHeight * s);
    final clampedTy = currentTy.clamp(minTy, 0.0);
    return Matrix4.identity()
      ..setEntry(0, 0, s)
      ..setEntry(1, 1, s)
      ..setEntry(2, 2, 1.0)
      ..setEntry(0, 3, clampedTx)
      ..setEntry(1, 3, clampedTy);
  }

  void _animateToMatrix(
    Matrix4 targetMatrix, {
    Duration duration = const Duration(milliseconds: 550),
  }) {
    _panZoomController.stop();
    _panZoomController.duration = duration;
    _panZoomAnimation =
        Matrix4Tween(
          begin: _transformationController.value.clone(),
          end: targetMatrix,
        ).animate(
          CurvedAnimation(
            parent: _panZoomController,
            curve: Curves.easeInOutCubic,
          ),
        );
    _panZoomController.forward(from: 0.0);
  }

  void _scrollToBiome(int biomeIndex, double nodeSpacing) {
    if (_activeBiomeIndex != biomeIndex) {
      _previousBiomeIndex = _activeBiomeIndex;
      _activeBiomeIndex = biomeIndex;
      _biomeTransitionController.forward(from: 0.0);
    }
    setState(() {});
    if (_lastViewportWidth > 0 && _lastTotalWidth > 0) {
      final isRtl = Directionality.of(context) == TextDirection.rtl;
      const scale = 1.0;
      final worldCenterX = isRtl
          ? (_lastTotalWidth - (biomeIndex * 4 * nodeSpacing))
          : (biomeIndex * 4 * nodeSpacing);
      final targetTx = (_lastViewportWidth / 2) - (worldCenterX * scale);
      _animateToMatrix(
        _clampedHorizontalMatrix(
          targetTx: targetTx,
          viewportWidth: _lastViewportWidth,
          totalWidth: _lastTotalWidth,
          viewportHeight: _lastViewportHeight,
          canvasHeight: _lastCanvasHeight,
          scale: scale,
        ),
        duration: const Duration(milliseconds: 500),
      );
    }
  }

  void _scrollToChapter(
    String chapterId,
    int chapterIndex,
    RoadmapDetail roadmap,
    double nodeSpacing,
  ) {
    final nodes = roadmap.nodes;
    int targetNodeIndex = nodes.indexWhere((n) => n.chapterId == chapterId);
    if (targetNodeIndex == -1) {
      targetNodeIndex = (chapterIndex * 2).clamp(0, nodes.length - 1);
    }

    int resolvedBiomeIndex = chapterIndex.clamp(0, Biome.values.length - 1);
    if (targetNodeIndex >= 0 && targetNodeIndex < nodes.length) {
      final node = nodes[targetNodeIndex];
      if (node.chapterBiome != null && node.chapterBiome!.isNotEmpty) {
        final bIndex = Biome.values.indexWhere(
          (b) => b.name.toLowerCase() == node.chapterBiome!.toLowerCase(),
        );
        if (bIndex != -1) {
          resolvedBiomeIndex = bIndex;
        }
      }
    }

    if (_activeBiomeIndex != resolvedBiomeIndex) {
      _previousBiomeIndex = _activeBiomeIndex;
      _activeBiomeIndex = resolvedBiomeIndex;
      _biomeTransitionController.forward(from: 0.0);
    }

    setState(() {
      _selectedChapterId = chapterId;
      _activeBiomeIndex = resolvedBiomeIndex;
    });
    if (targetNodeIndex == -1) {
      targetNodeIndex = (chapterIndex * 2).clamp(0, nodes.length - 1);
    }

    if (_lastViewportWidth > 0 &&
        targetNodeIndex >= 0 &&
        targetNodeIndex < nodes.length) {
      final isRtl = Directionality.of(context) == TextDirection.rtl;
      final zoom = RoadmapLayoutConstants.resolveZoom(roadmap.canvasConfig);
      final panX = RoadmapLayoutConstants.resolvePanX(roadmap.canvasConfig);
      final totalWidth = RoadmapLayoutConstants.computeTotalWidth(
        _lastViewportWidth,
        nodes.length,
        zoom: zoom,
      );
      final positions = RoadmapLayoutConstants.computeNodePositions(
        nodeCount: nodes.length,
        totalWidth: totalWidth,
        baselineY: 0,
        isRtl: isRtl,
        zoom: zoom,
      );
      const scale = 1.0;
      final targetWorldX = positions[targetNodeIndex].dx + panX;
      final targetTx = (_lastViewportWidth / 2) - (targetWorldX * scale);
      _animateToMatrix(
        _clampedHorizontalMatrix(
          targetTx: targetTx,
          viewportWidth: _lastViewportWidth,
          totalWidth: totalWidth,
          viewportHeight: _lastViewportHeight,
          canvasHeight: _lastCanvasHeight,
          scale: scale,
        ),
        duration: const Duration(milliseconds: 550),
      );
    }
  }

  void _triggerAutoScroll(
    RoadmapState state,
    List<Offset> positions,
    List<RoadmapNode> nodes, [
    double? viewportWidth,
    double? totalWidth,
    bool? isRtl,
  ]) {
    if (_hasAutoScrolled || positions.isEmpty) return;
    _hasAutoScrolled = true;

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final resolvedViewport = viewportWidth ?? _lastViewportWidth;
      final resolvedTotalWidth = totalWidth ?? _lastTotalWidth;
      if (resolvedViewport <= 0 || resolvedTotalWidth <= 0) return;

      final activeId = state.activeNodeId;
      int targetIndex = 0;
      if (activeId != null) {
        final idx = nodes.indexWhere((n) => n.id == activeId);
        if (idx != -1) targetIndex = idx;
      } else {
        final idx = nodes.indexWhere((n) {
          final s = state.progress?.progressForNode(n.id)?.status;
          return s == NodeProgressStatus.available ||
              s == NodeProgressStatus.inProgress;
        });
        if (idx != -1) targetIndex = idx;
      }

      if (targetIndex >= 0 && targetIndex < nodes.length) {
        final activeNode = nodes[targetIndex];
        if (activeNode.chapterBiome != null &&
            activeNode.chapterBiome!.isNotEmpty) {
          final bIndex = Biome.values.indexWhere(
            (b) =>
                b.name.toLowerCase() == activeNode.chapterBiome!.toLowerCase(),
          );
          if (bIndex != -1 && bIndex != _activeBiomeIndex) {
            _activeBiomeIndex = bIndex;
            _biomeTransitionController.forward(from: 0.0);
          }
        }
      }

      const scale = 1.0;
      final targetTx =
          (resolvedViewport / 2) - (positions[targetIndex].dx * scale);

      _animateToMatrix(
        _clampedHorizontalMatrix(
          targetTx: targetTx,
          viewportWidth: resolvedViewport,
          totalWidth: resolvedTotalWidth,
          viewportHeight: _lastViewportHeight,
          canvasHeight: _lastCanvasHeight,
          scale: scale,
        ),
        duration: const Duration(milliseconds: 650),
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final roadmapState = ref.watch(roadmapProvider);
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final hasGlobalPet = ref.watch(hasGlobalPetAgentProvider);

    final bgColor =
        moodTheme?.surface ??
        (isDark ? JahatColors.backgroundDark : JahatColors.background);

    return MoodScope(
      mood: JahatMood.world,
      child: Template(
        pageTitle: 'نقشه راه',
        showAppBar: false,
        extendBody: true,
        backgroundColor: bgColor,
        child: Stack(
          children: [
            _buildBody(context, roadmapState, isDark),

            // Cat companion pet (rendered locally only if global overlay is not active)
            if (!hasGlobalPet)
              RoadmapPetAgent(courseId: _currentCourseId, bottom: 84),
          ],
        ),
      ),
    );
  }

  Widget _buildBody(BuildContext context, RoadmapState state, bool isDark) {
    if (state.error != null && state.roadmap == null) {
      return ErrorState(
        error: state.error!,
        onRetry: () {
          final targetCourseId = _currentCourseId;
          ref.read(roadmapProvider.notifier).loadRoadmap(targetCourseId);
        },
      );
    }

    if ((_isLoadingCourses || state.isLoading) && state.roadmap == null) {
      return const LoadingState.roadmap();
    }

    if (!_isLoadingCourses &&
        _availableCourses.isEmpty &&
        widget.courseId == null) {
      return EmptyState(
        title: 'شما هنوز در هیچ دوره‌ای ثبت‌نام نکرده‌اید',
        subtitle: 'برای مشاهده نقشه راه و پیشرفت یادگیری، ابتدا در یکی از دوره‌های آموزشی مؤسسه جهت ثبت‌نام کنید.',
        icon: Icons.school_outlined,
        ctaLabel: 'مشاهده دوره‌های آموزشی',
        onCtaPressed: () {
          context.go('/courses');
        },
      );
    }

    final roadmap = state.roadmap;
    if (roadmap == null || roadmap.nodes.isEmpty) {
      return EmptyState(
        title: 'هنوز نقشه‌ای برای این دوره ثبت نشده است',
        subtitle: 'به‌زودی مسیرهای یادگیری جدید اضافه خواهند شد.',
        icon: Icons.alt_route_rounded,
        ctaLabel: 'بروزرسانی',
        onCtaPressed: () {
          final targetCourseId = _currentCourseId;
          ref.read(roadmapProvider.notifier).loadRoadmap(targetCourseId);
        },
      );
    }

    return _buildWorldMapScroll(context, state, roadmap, isDark);
  }

  void _scheduleCustomBackgroundSync(RoadmapDetail roadmap, bool isDark) {
    final variant = roadmap.backgroundConfig?.resolveForChapter(
      _selectedChapterId,
    );
    final targetUrl = variant?.resolveUrl(isDark: isDark);
    if (targetUrl == _requestedCustomRasterUrl) return;
    _requestedCustomRasterUrl = targetUrl;

    if (targetUrl == null) {
      if (_activeCustomRasterUrl != null) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted || _requestedCustomRasterUrl != null) return;
          setState(() {
            _previousCustomRasterUrl = _activeCustomRasterUrl;
            _activeCustomRasterUrl = null;
          });
          _biomeTransitionController.forward(from: 0.0);
        });
      }
      return;
    }

    final cached = TerrainCache.getByUrl(targetUrl);
    if (cached != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted || _requestedCustomRasterUrl != targetUrl) return;
        if (_activeCustomRasterUrl == targetUrl) return;
        setState(() {
          _previousCustomRasterUrl = _activeCustomRasterUrl;
          _activeCustomRasterUrl = targetUrl;
        });
        _biomeTransitionController.forward(from: 0.0);
      });
      return;
    }

    unawaited(_loadCustomTerrainUrl(targetUrl));
  }

  Future<void> _loadCustomTerrainUrl(String targetUrl) async {
    final decoded = await TerrainCache.loadUrl(targetUrl);
    if (!mounted || _requestedCustomRasterUrl != targetUrl) return;
    if (decoded == null) return;
    setState(() {
      _previousCustomRasterUrl = _activeCustomRasterUrl;
      _activeCustomRasterUrl = targetUrl;
    });
    _biomeTransitionController.forward(from: 0.0);
  }

  Widget _buildWorldMapScroll(
    BuildContext context,
    RoadmapState state,
    RoadmapDetail roadmap,
    bool isDark,
  ) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final nodes = roadmap.nodes;
    final progress = state.progress;
    final isRtl = Directionality.of(context) == TextDirection.rtl;
    final activeVariant = roadmap.backgroundConfig?.resolveForChapter(
      _selectedChapterId,
    );
    _scheduleCustomBackgroundSync(roadmap, isDark);

    final zoom = RoadmapLayoutConstants.resolveZoom(roadmap.canvasConfig);

    return Stack(
      children: [
        // Main World Map Canvas (fills entire background)
        Positioned.fill(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final viewportHeight = constraints.maxHeight;
              // Canvas keeps the biome art ratio (1659:948) so a single terrain
              // tile spans the full height without stretching.
              final double totalWidth =
                  RoadmapLayoutConstants.computeCanvasWidth(
                    constraints.maxWidth,
                    viewportHeight,
                    nodes.length,
                    zoom: zoom,
                  );
              final canvasHeight = RoadmapLayoutConstants.computeCanvasHeight(
                totalWidth,
              );
              // Anchor the stepping-stones band to the initial viewport so nodes
              // stay on screen when the canvas grows taller than the viewport.
              final baselineY = (viewportHeight * 0.42).clamp(160.0, 320.0);
              _lastViewportWidth = constraints.maxWidth;
              _lastViewportHeight = viewportHeight;
              _lastCanvasHeight = canvasHeight;
              _lastTotalWidth = totalWidth;
              final List<Offset> positions =
                  RoadmapLayoutConstants.computeNodePositions(
                    nodeCount: nodes.length,
                    totalWidth: totalWidth,
                    baselineY: baselineY,
                    isRtl: isRtl,
                    zoom: zoom,
                  );
              final List<NodeProgressStatus> statuses = [];

              for (int i = 0; i < nodes.length; i++) {
                final nodeProg = progress?.progressForNode(nodes[i].id);
                final status =
                    nodeProg?.status ??
                    (i == 0
                        ? NodeProgressStatus.available
                        : NodeProgressStatus.locked);
                statuses.add(status);
              }

              final isRoadmapCompleted =
                  progress?.isCompleted == true ||
                  (nodes.isNotEmpty &&
                      nodes.every(
                        (n) =>
                            progress?.progressForNode(n.id)?.status ==
                            NodeProgressStatus.completed,
                      ));

              _triggerAutoScroll(
                state,
                positions,
                nodes,
                constraints.maxWidth,
                totalWidth,
                isRtl,
              );

              return RefreshIndicator(
                notificationPredicate: (_) => false,
                onRefresh: () async {
                  _hasAutoScrolled = false;
                  await ref
                      .read(roadmapProvider.notifier)
                      .refreshRoadmap(_currentCourseId);
                },
                child: InteractiveViewer(
                  transformationController: _transformationController,
                  constrained: false,
                  minScale: 1.0,
                  maxScale: 1.0,
                  panEnabled: true,
                  panAxis: PanAxis.horizontal,
                  scaleEnabled: false,
                  onInteractionUpdate: (_) {
                    // Trackpad scroll events can bypass InteractiveViewer's pan axis.
                    final transform = _transformationController.value;
                    if (transform.storage[13] != 0) {
                      _transformationController.value = transform.clone()
                        ..setEntry(1, 3, 0.0);
                    }
                  },
                  child: SizedBox(
                    width: totalWidth,
                    height: canvasHeight,
                    child: Stack(
                      children: [
                        // Canvas Path and Terrain Layer (§3, §5 & §6)
                        Positioned.fill(
                          child: RepaintBoundary(
                            child: AnimatedBuilder(
                              animation: Listenable.merge([
                                _biomeTransitionController,
                                _transformationController,
                              ]),
                              builder: (context, _) {
                                final currentBiome = Biome.fromIndex(
                                  _activeBiomeIndex,
                                );
                                final previousBiome =
                                    _previousBiomeIndex != null
                                    ? Biome.fromIndex(_previousBiomeIndex!)
                                    : null;
                                final tx =
                                    _transformationController.value.storage[12];
                                const scale = 1.0;
                                final double scrollOffset = isRtl
                                    ? ((totalWidth -
                                                  (constraints.maxWidth /
                                                      scale)) +
                                              (tx / scale))
                                          .clamp(0.0, totalWidth)
                                    : (-tx / scale).clamp(0.0, totalWidth);

                                final ui.Image? customTerrainImage =
                                    _activeCustomRasterUrl != null
                                    ? TerrainCache.getByUrl(
                                        _activeCustomRasterUrl!,
                                      )
                                    : null;
                                final ui.Image? previousCustomTerrainImage =
                                    _previousCustomRasterUrl != null
                                    ? TerrainCache.getByUrl(
                                        _previousCustomRasterUrl!,
                                      )
                                    : null;

                                return WorldMapCanvas(
                                  viewportSize: constraints.biggest,
                                  nodePositions: positions,
                                  nodeStatuses: statuses,
                                  biome: currentBiome,
                                  previousBiome: previousBiome,
                                  customTerrainImage: customTerrainImage,
                                  previousCustomTerrainImage:
                                      previousCustomTerrainImage,
                                  customTintColor: activeVariant?.tintColor,
                                  customTintOpacity: activeVariant?.tintOpacity,
                                  transitionProgress:
                                      _biomeTransitionController.value,
                                  scrollOffset: scrollOffset,
                                  bgOffset: widget.bgOffset,
                                  isDark: isDark,
                                  isRtl: isRtl,
                                  moodTheme: moodTheme,
                                );
                              },
                            ),
                          ),
                        ),

                        // Roadmap Node Buttons
                        for (int i = 0; i < nodes.length; i++) ...[
                          Positioned(
                            left: positions[i].dx,
                            top: positions[i].dy,
                            child: RoadmapNodeButton(
                              node: nodes[i],
                              status: statuses[i],
                              centerOnPath: true,
                              stars:
                                  progress
                                      ?.progressForNode(nodes[i].id)
                                      ?.stars ??
                                  0,
                              progressPercent:
                                  progress
                                          ?.progressForNode(nodes[i].id)
                                          ?.score !=
                                      null
                                  ? ((progress!
                                                .progressForNode(nodes[i].id)!
                                                .score!) /
                                            100.0)
                                        .clamp(0.0, 1.0)
                                  : null,
                              isCurrentTarget:
                                  !isRoadmapCompleted &&
                                  (nodes[i].id == state.activeNodeId ||
                                      (state.activeNodeId == null &&
                                          statuses[i] ==
                                              NodeProgressStatus.available)),
                              onTap: () =>
                                  _handleNodeTap(nodes[i], statuses[i]),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),

        // Transparent Top Header with Course and Biome Dropdowns
        _buildTransparentHeader(context, roadmap, isDark),
      ],
    );
  }

  String _formatChapterOrdinal(int index) {
    const ordinals = [
      'فصل اول',
      'فصل دوم',
      'فصل سوم',
      'فصل چهارم',
      'فصل پنجم',
      'فصل ششم',
      'فصل هفتم',
      'فصل هشتم',
      'فصل نهم',
      'فصل دهم',
      'فصل یازدهم',
      'فصل دوازدهم',
    ];
    if (index >= 0 && index < ordinals.length) {
      return ordinals[index];
    }
    return 'فصل ${index + 1}';
  }

  Widget _buildTransparentHeader(
    BuildContext context,
    RoadmapDetail roadmap,
    bool isDark,
  ) {
    final unsyncedCount = ref.watch(roadmapProvider).unsyncedCount;
    final gamification = ref.watch(gamificationProvider);
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    flex: 3,
                    child: _buildCourseDropdown(context, roadmap, isDark),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    flex: 2,
                    child: _buildSessionDropdown(context, roadmap, isDark),
                  ),
                ],
              ),
              if (gamification.isLoaded) ...[
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    _buildMiniHudPill(
                      icon: Icons.bolt_rounded,
                      color: JahatColors.accent,
                      lipColor: const Color(0xFFD49B00),
                      text: 'سطح ${fa(gamification.currentLevel)}',
                      isDark: isDark,
                      inkOverride: isDark
                          ? JahatColors.accentDark
                          : const Color(0xFF9A6B00),
                      onTap: () {
                        HapticFeedback.lightImpact();
                        context.push('/gamification/leaderboard');
                      },
                    ),
                    _buildMiniHudPill(
                      icon: Icons.local_fire_department_rounded,
                      color: JahatColors.streakFlame,
                      lipColor: const Color(0xFFC2410C),
                      text: fa(gamification.streakDays),
                      isDark: isDark,
                      onTap: () {
                        HapticFeedback.lightImpact();
                        context.push('/gamification/pet');
                      },
                    ),
                    _buildMiniHudPill(
                      icon: Icons.diamond_rounded,
                      color: JahatColors.gems,
                      lipColor: const Color(0xFF0891B2),
                      text: fa(gamification.gems),
                      isDark: isDark,
                      onTap: () {
                        HapticFeedback.lightImpact();
                        context.push('/gamification/pet');
                      },
                    ),
                  ],
                ),
              ],
              if (unsyncedCount > 0) ...[
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.only(bottom: 2.5),
                  decoration: BoxDecoration(
                    color: const Color(0xFFB45309),
                    borderRadius: BorderRadius.circular(
                      AppDimensions.radiusPill,
                    ),
                  ),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF59E0B),
                      borderRadius: BorderRadius.circular(
                        AppDimensions.radiusPill,
                      ),
                      border: Border.all(
                        color: const Color(0xFFFDE68A),
                        width: 1.5,
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.cloud_off_rounded,
                          size: 14,
                          color: JahatColors.foreground,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          'در انتظار همگام‌سازی (${fa(unsyncedCount)})',
                          style: const TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 11,
                            color: JahatColors.foreground,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  /// Compact tactile 3D HUD pill floating over the Living-World canvas (§5.1).
  Widget _buildMiniHudPill({
    required IconData icon,
    required Color color,
    required Color lipColor,
    required String text,
    required bool isDark,
    Color? inkOverride,
    VoidCallback? onTap,
  }) {
    final surface = (isDark ? const Color(0xFF101D24) : Colors.white)
        .withValues(alpha: 0.95);
    final border = isDark ? const Color(0xFF1E323B) : const Color(0xFFD7E4E9);
    final lip = isDark ? const Color(0xFF081115) : const Color(0xFFC5D6DF);

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.only(bottom: 2.5),
        decoration: BoxDecoration(
          color: lip,
          borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
        ),
        child: Container(
          height: 30,
          padding: const EdgeInsets.symmetric(horizontal: 10),
          decoration: BoxDecoration(
            color: surface,
            borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
            border: Border.all(color: border, width: 1.5),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 15, color: color),
              const SizedBox(width: 4),
              Text(
                text,
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 11.5,
                  fontWeight: FontWeight.w800,
                  color: inkOverride ?? color,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCourseDropdown(
    BuildContext context,
    RoadmapDetail roadmap,
    bool isDark,
  ) {
    final courseMatch = _availableCourses
        .where((c) => c['id'] == _currentCourseId)
        .firstOrNull;
    final currentCourseTitle =
        courseMatch?['title'] as String? ?? roadmap.title;
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final lipColor = isDark ? const Color(0xFF081115) : const Color(0xFFC5D6DF);
    final borderColor = isDark
        ? const Color(0xFF1E323B)
        : const Color(0xFFD7E4E9);

    return Container(
      padding: const EdgeInsets.only(bottom: 3),
      decoration: BoxDecoration(
        color: lipColor,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
        boxShadow: const [
          BoxShadow(color: Colors.black12, blurRadius: 8, offset: Offset(0, 3)),
        ],
      ),
      child: Container(
        decoration: BoxDecoration(
          color: (isDark ? const Color(0xFF101D24) : Colors.white).withValues(
            alpha: 0.96,
          ),
          borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
          border: Border.all(color: borderColor, width: 2.0),
        ),
        child: PopupMenuButton<String>(
          tooltip: 'تغییر دوره',
          offset: const Offset(0, 44),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
            side: BorderSide(color: borderColor, width: 2),
          ),
          color: isDark ? const Color(0xFF1E2D36) : Colors.white,
          onOpened: _fetchEnrolledCourses,
          onSelected: _onSwitchCourse,
          itemBuilder: (context) {
            return _availableCourses.map((c) {
              final courseId = c['id'] as String;
              final courseTitle = c['title'] as String;
              final isSelected = courseId == _currentCourseId;
              return PopupMenuItem<String>(
                value: courseId,
                child: Row(
                  children: [
                    Icon(
                      Icons.school_rounded,
                      size: 18,
                      color: isSelected
                          ? JahatColors.primary
                          : (isDark ? Colors.white60 : Colors.black54),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        courseTitle,
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 12,
                          fontWeight: isSelected
                              ? FontWeight.w800
                              : FontWeight.normal,
                          color: isSelected
                              ? JahatColors.primary
                              : (isDark ? Colors.white : Colors.black),
                        ),
                      ),
                    ),
                    if (isSelected)
                      const Icon(
                        Icons.check_rounded,
                        size: 16,
                        color: JahatColors.primary,
                      ),
                  ],
                ),
              );
            }).toList();
          },
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
            child: Row(
              children: [
                Container(
                  width: 22,
                  height: 22,
                  decoration: BoxDecoration(
                    color: JahatColors.primary.withValues(alpha: 0.14),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.swap_horiz_rounded,
                    size: 14,
                    color: JahatColors.primary,
                  ),
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    currentCourseTitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 11.5,
                      fontWeight: FontWeight.w800,
                      color:
                          moodTheme?.onSurface ??
                          (isDark ? Colors.white : Colors.black87),
                    ),
                  ),
                ),
                const SizedBox(width: 4),
                Icon(
                  Icons.keyboard_arrow_down_rounded,
                  size: 16,
                  color: isDark ? Colors.white54 : Colors.black54,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildSessionDropdown(
    BuildContext context,
    RoadmapDetail roadmap,
    bool isDark,
  ) {
    final currentCourse = _availableCourses
        .where((c) => c['id'] == _currentCourseId)
        .firstOrNull;
    final List<Map<String, dynamic>> realChapters =
        (currentCourse?['chapters'] as List?)
            ?.whereType<Map<String, dynamic>>()
            .toList() ??
        [];

    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final currentBiome = Biome.fromIndex(_activeBiomeIndex);
    final lipColor = isDark ? const Color(0xFF081115) : const Color(0xFFC5D6DF);
    final borderColor = isDark
        ? const Color(0xFF1E323B)
        : const Color(0xFFD7E4E9);

    if (realChapters.isNotEmpty) {
      final activeIndex = realChapters.indexWhere(
        (ch) => ch['id'] == _selectedChapterId,
      );
      final currentChapterIndex = activeIndex != -1 ? activeIndex : 0;
      final shortChapterName = _formatChapterOrdinal(currentChapterIndex);

      return Container(
        padding: const EdgeInsets.only(bottom: 3),
        decoration: BoxDecoration(
          color: lipColor,
          borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
          boxShadow: const [
            BoxShadow(
              color: Colors.black12,
              blurRadius: 8,
              offset: Offset(0, 3),
            ),
          ],
        ),
        child: Container(
          decoration: BoxDecoration(
            color: (isDark ? const Color(0xFF101D24) : Colors.white).withValues(
              alpha: 0.96,
            ),
            borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
            border: Border.all(color: borderColor, width: 2.0),
          ),
          child: PopupMenuButton<String>(
            tooltip: 'انتخاب فصل آموزشی',
            offset: const Offset(0, 44),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(18),
              side: BorderSide(color: borderColor, width: 2),
            ),
            color: isDark ? const Color(0xFF1A262C) : Colors.white,
            onSelected: (chId) {
              final idx = realChapters.indexWhere((c) => c['id'] == chId);
              _scrollToChapter(
                chId,
                idx != -1 ? idx : 0,
                roadmap,
                RoadmapLayoutConstants.nodeSpacingX,
              );
            },
            itemBuilder: (context) {
              return realChapters.asMap().entries.map((entry) {
                final idx = entry.key;
                final ch = entry.value;
                final isCur = idx == currentChapterIndex;
                final ordinal = _formatChapterOrdinal(idx);
                final rawTitle = ch['title']?.toString() ?? '';
                final itemTitle = rawTitle.startsWith('فصل')
                    ? rawTitle
                    : '$ordinal: $rawTitle';
                return PopupMenuItem<String>(
                  value: ch['id'] as String,
                  child: Row(
                    children: [
                      Icon(
                        Icons.menu_book_rounded,
                        size: 16,
                        color: isCur
                            ? JahatColors.primary
                            : (isDark ? Colors.white70 : Colors.black87),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          itemTitle,
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 12,
                            fontWeight: isCur
                                ? FontWeight.w800
                                : FontWeight.normal,
                            color: isCur
                                ? JahatColors.primary
                                : (isDark ? Colors.white : Colors.black),
                          ),
                        ),
                      ),
                      if (isCur)
                        const Icon(
                          Icons.check_rounded,
                          size: 16,
                          color: JahatColors.primary,
                        ),
                    ],
                  ),
                );
              }).toList();
            },
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
              child: Row(
                children: [
                  Container(
                    width: 22,
                    height: 22,
                    decoration: BoxDecoration(
                      color: JahatColors.primary.withValues(alpha: 0.14),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.menu_book_rounded,
                      size: 13,
                      color: JahatColors.primary,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      shortChapterName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        color:
                            moodTheme?.onSurface ??
                            (isDark ? Colors.white : Colors.black87),
                      ),
                    ),
                  ),
                  const SizedBox(width: 4),
                  Icon(
                    Icons.keyboard_arrow_down_rounded,
                    size: 16,
                    color: isDark ? Colors.white54 : Colors.black54,
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    final fallbackChapterName = _formatChapterOrdinal(_activeBiomeIndex);

    return Container(
      padding: const EdgeInsets.only(bottom: 3),
      decoration: BoxDecoration(
        color: lipColor,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
        boxShadow: const [
          BoxShadow(color: Colors.black12, blurRadius: 8, offset: Offset(0, 3)),
        ],
      ),
      child: Container(
        decoration: BoxDecoration(
          color: (isDark ? const Color(0xFF101D24) : Colors.white).withValues(
            alpha: 0.96,
          ),
          borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
          border: Border.all(color: borderColor, width: 2.0),
        ),
        child: PopupMenuButton<int>(
          initialValue: _activeBiomeIndex,
          tooltip: 'انتخاب فصل و اقلیم',
          offset: const Offset(0, 44),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
            side: BorderSide(color: borderColor, width: 2),
          ),
          color: isDark ? const Color(0xFF1A262C) : Colors.white,
          onSelected: (idx) => _scrollToBiome(idx, 160.0),
          itemBuilder: (context) {
            return List.generate(Biome.values.length, (idx) {
              final b = Biome.fromIndex(idx);
              final isCur = idx == _activeBiomeIndex;
              final isLocked = idx > _activeBiomeIndex;
              final ordinal = _formatChapterOrdinal(idx);
              return PopupMenuItem<int>(
                value: idx,
                enabled: !isLocked,
                child: Row(
                  children: [
                    Icon(
                      b.icon,
                      size: 18,
                      color: isCur
                          ? b.tint
                          : (isLocked
                                ? JahatColors.mutedForeground
                                : (isDark ? Colors.white70 : Colors.black87)),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        '$ordinal (${b.titleFa})',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 12,
                          fontWeight: isCur ? FontWeight.w800 : FontWeight.w500,
                          color: isLocked
                              ? JahatColors.mutedForeground
                              : (isCur
                                    ? b.tint
                                    : (isDark ? Colors.white : Colors.black)),
                        ),
                      ),
                    ),
                    if (isCur)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: b.tint.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Text(
                          'شما',
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      )
                    else if (isLocked)
                      const Icon(
                        Icons.lock_outline_rounded,
                        size: 16,
                        color: JahatColors.mutedForeground,
                      ),
                  ],
                ),
              );
            });
          },
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
            child: Row(
              children: [
                Container(
                  width: 22,
                  height: 22,
                  decoration: BoxDecoration(
                    color: currentBiome.tint.withValues(alpha: 0.16),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    currentBiome.icon,
                    size: 13,
                    color: currentBiome.tint,
                  ),
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    fallbackChapterName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 11.5,
                      fontWeight: FontWeight.w800,
                      color:
                          moodTheme?.onSurface ??
                          (isDark ? Colors.white : Colors.black87),
                    ),
                  ),
                ),
                const SizedBox(width: 4),
                Icon(
                  Icons.keyboard_arrow_down_rounded,
                  size: 16,
                  color: isDark ? Colors.white54 : Colors.black54,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _handleNodeTap(
    RoadmapNode node,
    NodeProgressStatus status,
  ) async {
    if (status == NodeProgressStatus.locked) {
      unawaited(HapticFeedback.lightImpact());
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          behavior: SnackBarBehavior.floating,
          backgroundColor: const Color(0xFF1E293B),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: const BorderSide(color: Color(0xFF334155), width: 1.5),
          ),
          content: const Row(
            children: [
              Icon(Icons.lock_rounded, color: Color(0xFF94A3B8), size: 18),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'این مرحله قفل است. لطفاً مراحل پیشین را تکمیل کنید.',
                  style: TextStyle(fontFamily: 'IRANYekan', fontSize: 12.5),
                ),
              ),
            ],
          ),
          duration: const Duration(seconds: 2),
        ),
      );
      return;
    }

    switch (node.type) {
      case RoadmapNodeType.videoLesson:
        await ref.read(roadmapProvider.notifier).startAttempt(node.id);
        if (!mounted) return;
        await context.push('/player/${node.lessonId ?? node.id}');
        if (mounted) {
          _hasAutoScrolled = false;
          ref.read(currentRoutePathProvider.notifier).state = '/roadmap';
          ref
              .read(petAgentProvider.notifier)
              .setContext(
                courseId: _currentCourseId,
                lessonId: null,
                lessonTitle: null,
              );
          await ref
              .read(roadmapProvider.notifier)
              .refreshProgress(_currentCourseId);
        }
        break;
      case RoadmapNodeType.bossBattle:
        await ref.read(roadmapProvider.notifier).startAttempt(node.id);
        if (!mounted) return;
        await context.push('/exam/boss/${node.examId ?? node.id}');
        if (mounted) {
          _hasAutoScrolled = false;
          ref.read(currentRoutePathProvider.notifier).state = '/roadmap';
          ref
              .read(petAgentProvider.notifier)
              .setContext(
                courseId: _currentCourseId,
                lessonId: null,
                lessonTitle: null,
              );
          await ref
              .read(roadmapProvider.notifier)
              .refreshProgress(_currentCourseId);
        }
        break;
      case RoadmapNodeType.miniExam:
      case RoadmapNodeType.finalExam:
        await ref.read(roadmapProvider.notifier).startAttempt(node.id);
        if (!mounted) return;
        await context.push('/exam/${node.examId ?? node.id}');
        if (mounted) {
          _hasAutoScrolled = false;
          ref.read(currentRoutePathProvider.notifier).state = '/roadmap';
          ref
              .read(petAgentProvider.notifier)
              .setContext(
                courseId: _currentCourseId,
                lessonId: null,
                lessonTitle: null,
              );
          await ref
              .read(roadmapProvider.notifier)
              .refreshProgress(_currentCourseId);
        }
        break;
      case RoadmapNodeType.readingLesson:
      case RoadmapNodeType.consultation:
      case RoadmapNodeType.task:
        await showRoadmapNodeContentSheet(
          context: context,
          node: node,
          onComplete: ({required double score, required int stars}) async {
            final rewards = await ref
                .read(roadmapProvider.notifier)
                .completeNode(node.id, score: score, stars: stars);
            if (!mounted) return;
            if (rewards != null && rewards.hasRewards) {
              unawaited(HapticFeedback.mediumImpact());
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  behavior: SnackBarBehavior.floating,
                  backgroundColor: JahatColors.nodeCompleted,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                    side: const BorderSide(color: Color(0xFF059669), width: 2),
                  ),
                  content: Row(
                    children: [
                      const Icon(
                        Icons.auto_awesome_rounded,
                        color: JahatColors.accent,
                        size: 20,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'آفرین! +${fa(rewards.xp)} XP و +${fa(rewards.gems)} الماس دریافت کردید.',
                          style: const TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 12.5,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              );
              await ref.read(gamificationProvider.notifier).fetchProfile();
            }
          },
        );
        break;
    }
  }
}
