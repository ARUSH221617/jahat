import 'dart:math' as math;
import 'dart:ui' show PointerDeviceKind;

import 'package:jahat/widgets/template.dart';
import 'package:flutter/gestures.dart' show PointerScrollEvent;
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/models/world/biome.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_node_button.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/provider/pet_agent_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:jahat/widgets/roadmap/world_map_canvas.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/loading_state.dart';

class _DesktopScrollBehavior extends MaterialScrollBehavior {
  @override
  Set<PointerDeviceKind> get dragDevices => {
    PointerDeviceKind.touch,
    PointerDeviceKind.mouse,
    PointerDeviceKind.trackpad,
    PointerDeviceKind.stylus,
  };
}

/// Horizontally-scrolling Living World Arcade Roadmap page (§5.1 & §8.1).
class RoadmapPage extends ConsumerStatefulWidget {
  final String? courseId;
  final Offset bgOffset;

  const RoadmapPage({
    super.key,
    this.courseId,
    this.bgOffset = const Offset(0, 65.0),
  });

  @override
  ConsumerState<RoadmapPage> createState() => _RoadmapPageState();
}

class _RoadmapPageState extends ConsumerState<RoadmapPage>
    with TickerProviderStateMixin {
  final ScrollController _scrollController = ScrollController();
  final String _defaultCourseId = 'course_default';
  late String _currentCourseId;
  bool _hasAutoScrolled = false;
  int _activeBiomeIndex = 0;
  int? _previousBiomeIndex;
  String? _selectedChapterId;
  bool _isLoadingCourses = true;

  List<Map<String, dynamic>> _availableCourses = [];

  late AnimationController _biomeTransitionController;

  @override
  void initState() {
    super.initState();
    _currentCourseId = widget.courseId ?? _defaultCourseId;
    _biomeTransitionController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
      value: 1.0,
    );

    _scrollController.addListener(_onScroll);

    if (widget.courseId == null) {
      _fetchEnrolledCourses();
    } else {
      _isLoadingCourses = false;
    }

    Future.microtask(() {
      final activeCourse = ref.read(activeCourseIdProvider);
      if (widget.courseId == null &&
          activeCourse != null &&
          activeCourse.isNotEmpty) {
        _currentCourseId = activeCourse;
      }
      ref.read(activeCourseIdProvider.notifier).setCourseId(_currentCourseId);
      ref.read(roadmapProvider.notifier).loadRoadmap(_currentCourseId);
      ref
          .read(petAgentProvider.notifier)
          .setContext(courseId: _currentCourseId);
    });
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
    setState(() {
      _currentCourseId = newCourseId;
      _hasAutoScrolled = false;
      _activeBiomeIndex = 0;
      _selectedChapterId = null;
    });
    ref.read(activeCourseIdProvider.notifier).setCourseId(newCourseId);
    ref.read(roadmapProvider.notifier).loadRoadmap(newCourseId);
  }

  void _onScroll() {
    if (mounted) setState(() {});
  }

  @override
  void didUpdateWidget(covariant RoadmapPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.courseId != widget.courseId) {
      _hasAutoScrolled = false;
      _currentCourseId = widget.courseId ?? _defaultCourseId;
      ref.read(activeCourseIdProvider.notifier).setCourseId(_currentCourseId);
      ref.read(roadmapProvider.notifier).loadRoadmap(_currentCourseId);
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _biomeTransitionController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _scrollToBiome(int biomeIndex, double nodeSpacing) {
    if (_activeBiomeIndex != biomeIndex) {
      _previousBiomeIndex = _activeBiomeIndex;
      _activeBiomeIndex = biomeIndex;
      _biomeTransitionController.forward(from: 0.0);
    }
    setState(() {});
    if (_scrollController.hasClients) {
      final targetX = (biomeIndex * 4 * nodeSpacing);
      final maxScroll = _scrollController.position.maxScrollExtent;
      _scrollController.animateTo(
        targetX.clamp(0.0, maxScroll),
        duration: const Duration(milliseconds: 500),
        curve: Curves.easeInOutCubic,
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

    if (_scrollController.hasClients &&
        targetNodeIndex >= 0 &&
        targetNodeIndex < nodes.length) {
      final isRtl = Directionality.of(context) == TextDirection.rtl;
      final maxScroll = _scrollController.position.maxScrollExtent;
      final viewport = _scrollController.position.viewportDimension;
      final totalWidth = math.max(
        viewport * 1.35,
        180.0 + (nodes.length * nodeSpacing),
      );
      final x = isRtl
          ? (totalWidth - 100.0 - (targetNodeIndex * nodeSpacing))
          : (100.0 + (targetNodeIndex * nodeSpacing));
      final targetOffset = isRtl
          ? (totalWidth - x - (viewport / 2)).clamp(0.0, maxScroll)
          : (x - (viewport / 2)).clamp(0.0, maxScroll);
      _scrollController.animateTo(
        targetOffset,
        duration: const Duration(milliseconds: 550),
        curve: Curves.easeInOutCubic,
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
      if (!mounted || !_scrollController.hasClients) return;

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

      final resolvedViewport =
          viewportWidth ?? _scrollController.position.viewportDimension;
      final maxScroll = _scrollController.position.maxScrollExtent;
      final resolvedTotalWidth = totalWidth ?? (maxScroll + resolvedViewport);
      final rtl = isRtl ?? (Directionality.of(context) == TextDirection.rtl);

      double targetOffset;
      if (rtl) {
        // In Flutter RTL horizontal scroll: offset 0 is at right edge
        targetOffset =
            (resolvedTotalWidth -
                    positions[targetIndex].dx -
                    (resolvedViewport / 2))
                .clamp(0.0, maxScroll);
      } else {
        targetOffset = (positions[targetIndex].dx - (resolvedViewport / 2))
            .clamp(0.0, maxScroll);
      }

      _scrollController.animateTo(
        targetOffset,
        duration: const Duration(milliseconds: 650),
        curve: Curves.easeInOutCubic,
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

    return Template(
      pageTitle: 'نقشه راه',
      showAppBar: false,
      backgroundColor: bgColor,
      child: Stack(
        children: [
          _buildBody(context, roadmapState, isDark),

          // Cat companion pet (rendered locally only if global overlay is not active)
          if (!hasGlobalPet)
            RoadmapPetAgent(courseId: _currentCourseId, bottom: 84),
        ],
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

    const double nodeSpacingX = 100.0;

    return Stack(
      children: [
        // Main World Map Canvas (fills entire background)
        Positioned.fill(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final canvasHeight = constraints.maxHeight;
              final baselineY = (canvasHeight * 0.42).clamp(160.0, 320.0);
              const double waveAmplitude = 25.0;

              final List<Offset> positions = [];
              final List<NodeProgressStatus> statuses = [];

              final double totalWidth = math.max(
                constraints.maxWidth * 1.35,
                180.0 + (nodes.length * nodeSpacingX),
              );

              for (int i = 0; i < nodes.length; i++) {
                // RTL flows right to left: Node 0 on the right
                final x = isRtl
                    ? (totalWidth - 100.0 - (i * nodeSpacingX))
                    : (100.0 + (i * nodeSpacingX));
                final y =
                    baselineY + waveAmplitude * (i % 2 == 0 ? 0.75 : -0.75);
                positions.add(Offset(x, y));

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
                onRefresh: () async {
                  _hasAutoScrolled = false;
                  await ref
                      .read(roadmapProvider.notifier)
                      .refreshRoadmap(_currentCourseId);
                },
                child: Listener(
                  onPointerSignal: (pointerSignal) {
                    if (pointerSignal is PointerScrollEvent &&
                        _scrollController.hasClients) {
                      final delta = pointerSignal.scrollDelta.dy != 0
                          ? pointerSignal.scrollDelta.dy
                          : pointerSignal.scrollDelta.dx;
                      if (delta != 0) {
                        final newOffset = (_scrollController.offset + delta)
                            .clamp(
                              0.0,
                              _scrollController.position.maxScrollExtent,
                            );
                        _scrollController.jumpTo(newOffset);
                      }
                    }
                  },
                  child: ScrollConfiguration(
                    behavior: _DesktopScrollBehavior(),
                    child: SingleChildScrollView(
                      controller: _scrollController,
                      scrollDirection: Axis.horizontal,
                      physics: const BouncingScrollPhysics(),
                      child: SizedBox(
                        width: totalWidth,
                        height: canvasHeight,
                        child: Stack(
                          children: [
                            // Canvas Path and Terrain Layer (§3, §5 & §6)
                            Positioned.fill(
                              child: RepaintBoundary(
                                child: AnimatedBuilder(
                                  animation: _biomeTransitionController,
                                  builder: (context, _) {
                                    final currentBiome = Biome.fromIndex(
                                      _activeBiomeIndex,
                                    );
                                    final previousBiome =
                                        _previousBiomeIndex != null
                                        ? Biome.fromIndex(_previousBiomeIndex!)
                                        : null;

                                    return WorldMapCanvas(
                                      nodePositions: positions,
                                      nodeStatuses: statuses,
                                      biome: currentBiome,
                                      previousBiome: previousBiome,
                                      transitionProgress:
                                          _biomeTransitionController.value,
                                      scrollOffset: _scrollController.hasClients
                                          ? _scrollController.offset
                                          : 0.0,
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
                                left: positions[i].dx - 40,
                                top: positions[i].dy - 40,
                                child: RoadmapNodeButton(
                                  node: nodes[i],
                                  status: statuses[i],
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
                                                    .progressForNode(
                                                      nodes[i].id,
                                                    )!
                                                    .score!) /
                                                100.0)
                                            .clamp(0.0, 1.0)
                                      : null,
                                  isCurrentTarget:
                                      !isRoadmapCompleted &&
                                      (nodes[i].id == state.activeNodeId ||
                                          (state.activeNodeId == null &&
                                              statuses[i] ==
                                                  NodeProgressStatus
                                                      .available)),
                                  onTap: () =>
                                      _handleNodeTap(nodes[i], statuses[i]),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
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
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          child: Row(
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

    return Container(
      decoration: BoxDecoration(
        color: (isDark ? const Color(0xFF101D24) : Colors.white).withValues(
          alpha: 0.92,
        ),
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
        border: Border.all(
          color: isDark ? Colors.white12 : Colors.black12,
          width: 1.0,
        ),
        boxShadow: const [
          BoxShadow(color: Colors.black12, blurRadius: 8, offset: Offset(0, 2)),
        ],
      ),
      child: PopupMenuButton<String>(
        tooltip: 'تغییر دوره',
        offset: const Offset(0, 42),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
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
                            ? FontWeight.bold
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
              const Icon(
                Icons.swap_horiz_rounded,
                size: 16,
                color: JahatColors.primary,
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
                    fontWeight: FontWeight.bold,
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

    if (realChapters.isNotEmpty) {
      final activeIndex = realChapters.indexWhere(
        (ch) => ch['id'] == _selectedChapterId,
      );
      final currentChapterIndex = activeIndex != -1 ? activeIndex : 0;
      final shortChapterName = _formatChapterOrdinal(currentChapterIndex);

      return Container(
        decoration: BoxDecoration(
          color: (isDark ? const Color(0xFF101D24) : Colors.white).withValues(
            alpha: 0.92,
          ),
          borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
          border: Border.all(
            color: isDark ? Colors.white12 : Colors.black12,
            width: 1.0,
          ),
          boxShadow: const [
            BoxShadow(
              color: Colors.black12,
              blurRadius: 8,
              offset: Offset(0, 2),
            ),
          ],
        ),
        child: PopupMenuButton<String>(
          tooltip: 'انتخاب فصل آموزشی',
          offset: const Offset(0, 42),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          color: isDark ? const Color(0xFF1A262C) : Colors.white,
          onSelected: (chId) {
            final idx = realChapters.indexWhere((c) => c['id'] == chId);
            _scrollToChapter(chId, idx != -1 ? idx : 0, roadmap, 160.0);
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
                              ? FontWeight.bold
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
                const Icon(
                  Icons.menu_book_rounded,
                  size: 16,
                  color: JahatColors.primary,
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
                      fontWeight: FontWeight.bold,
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
      );
    }

    final fallbackChapterName = _formatChapterOrdinal(_activeBiomeIndex);

    return Container(
      decoration: BoxDecoration(
        color: (isDark ? const Color(0xFF101D24) : Colors.white).withValues(
          alpha: 0.92,
        ),
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
        border: Border.all(
          color: isDark ? Colors.white12 : Colors.black12,
          width: 1.0,
        ),
        boxShadow: const [
          BoxShadow(color: Colors.black12, blurRadius: 8, offset: Offset(0, 2)),
        ],
      ),
      child: PopupMenuButton<int>(
        initialValue: _activeBiomeIndex,
        tooltip: 'انتخاب فصل و اقلیم',
        offset: const Offset(0, 42),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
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
                        fontWeight: isCur ? FontWeight.bold : FontWeight.w500,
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
              Icon(currentBiome.icon, size: 16, color: currentBiome.tint),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  fallbackChapterName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 11.5,
                    fontWeight: FontWeight.bold,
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
    );
  }

  Future<void> _handleNodeTap(
    RoadmapNode node,
    NodeProgressStatus status,
  ) async {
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
              .refreshRoadmap(_currentCourseId);
        }
        break;
      case RoadmapNodeType.bossBattle:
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
              .refreshRoadmap(_currentCourseId);
        }
        break;
      case RoadmapNodeType.miniExam:
      case RoadmapNodeType.finalExam:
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
              .refreshRoadmap(_currentCourseId);
        }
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
          padding: const EdgeInsets.all(AppDimensions.space24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(
                    Icons.task_alt_rounded,
                    color: JahatColors.primary,
                  ),
                  const SizedBox(width: AppDimensions.space8),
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
              const SizedBox(height: AppDimensions.space12),
              Text(
                node.description ?? 'محتوای آموزشی و دستورالعمل این بخش را مطالعه و اجرا نمایید.',
                style: const TextStyle(fontFamily: 'IRANSans', fontSize: 14),
              ),
              const SizedBox(height: AppDimensions.space24),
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
}
