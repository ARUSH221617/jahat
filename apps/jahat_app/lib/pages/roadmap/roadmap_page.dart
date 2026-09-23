import 'dart:math' as math;
import 'dart:ui' show PointerDeviceKind;
import 'package:curved_navigation_bar/curved_navigation_bar.dart';
import 'package:flutter/gestures.dart' show PointerScrollEvent;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/navigation/navigation_items.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:jahat/models/world/biome.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_node_button.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/gamification/gamification_header.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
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

  const RoadmapPage({super.key, this.courseId});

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

  List<Map<String, String>> _availableCourses = [
    {'id': 'course_default', 'title': 'ریاضی پایه هفتم'},
    {'id': 'c_math_8', 'title': 'ریاضی پایه هشتم'},
    {'id': 'c_math_9', 'title': 'ریاضی پایه نهم'},
    {'id': 'c_physics_10', 'title': 'فیزیک پایه دهم'},
  ];

  // Single shared animation controller for all pulsing nodes per screen budget (§10.1)
  late AnimationController _sharedAnimController;
  late AnimationController _biomeTransitionController;

  @override
  void initState() {
    super.initState();
    _currentCourseId = widget.courseId ?? _defaultCourseId;
    _sharedAnimController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    )..repeat(reverse: true);

    _biomeTransitionController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
      value: 1.0,
    );

    _scrollController.addListener(_onScroll);

    Future.microtask(() {
      ref.read(roadmapProvider.notifier).loadRoadmap(_currentCourseId);
    });
  }

  Future<void> _fetchEnrolledCourses() async {
    try {
      final apiService = ref.read(apiServiceProvider);
      final rawCourses = await apiService.getCourses();
      if (rawCourses.isNotEmpty && mounted) {
        final parsed = rawCourses
            .whereType<Map>()
            .map((c) {
              final id = c['id']?.toString() ?? '';
              final title = c['title']?.toString() ?? 'دوره آموزشی';
              return {'id': id, 'title': title};
            })
            .where((c) => c['id']!.isNotEmpty)
            .toList();

        if (parsed.isNotEmpty) {
          setState(() {
            _availableCourses = parsed;
          });
        }
      }
    } catch (_) {
      // Keep predefined fallback list if API fails
    }
  }

  void _onSwitchCourse(String newCourseId) {
    if (_currentCourseId == newCourseId) return;
    setState(() {
      _currentCourseId = newCourseId;
      _hasAutoScrolled = false;
      _activeBiomeIndex = 0;
    });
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
      ref.read(roadmapProvider.notifier).loadRoadmap(_currentCourseId);
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _sharedAnimController.dispose();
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

      final resolvedViewport = viewportWidth ?? _scrollController.position.viewportDimension;
      final maxScroll = _scrollController.position.maxScrollExtent;
      final resolvedTotalWidth = totalWidth ?? (maxScroll + resolvedViewport);
      final rtl = isRtl ?? (Directionality.of(context) == TextDirection.rtl);

      double targetOffset;
      if (rtl) {
        // In Flutter RTL horizontal scroll: offset 0 is at right edge
        targetOffset = (resolvedTotalWidth - positions[targetIndex].dx - (resolvedViewport / 2))
            .clamp(0.0, maxScroll);
      } else {
        targetOffset =
            (positions[targetIndex].dx - (resolvedViewport / 2)).clamp(0.0, maxScroll);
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
    final gamificationSummary = ref.watch(gamificationProvider);
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final bgColor = moodTheme?.surface ??
        (isDark ? JahatColors.backgroundDark : JahatColors.background);

    return Scaffold(
      backgroundColor: bgColor,
      extendBody: true,
      appBar: const GamificationHeader(showLevel: false),
      bottomNavigationBar: _buildBottomNav(context),
      body: Stack(
        children: [
          _buildBody(context, roadmapState, gamificationSummary, isDark),

          // Docked companion overlay elevated above bottom level card (§4.2)
          const MascotDock(bottom: 176),
        ],
      ),
    );
  }

  Widget _buildBottomNav(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final navItems = bottomNavigationItems.map((item) {
      return Container(
        padding: const EdgeInsets.all(8),
        child: Icon(item.icon, color: Colors.white, size: 24),
      );
    }).toList();

    return Container(
      decoration: BoxDecoration(
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.1),
            blurRadius: 20,
            offset: const Offset(0, -5),
          ),
        ],
      ),
      child: CurvedNavigationBar(
        items: navItems,
        index: 1, // /roadmap is index 1
        onTap: (index) {
          HapticFeedback.lightImpact();
          if (index >= 0 && index < bottomNavigationItems.length && index != 1) {
            final targetRoute = bottomNavigationItems[index].routePath;
            context.go(targetRoute);
          }
        },
        color: isDark ? Colors.grey[850]! : const Color(0xFF0A1034),
        backgroundColor: Colors.transparent,
        buttonBackgroundColor: const Color(0xFF4361EE),
        height: 65.0,
        animationCurve: Curves.easeInOutCubic,
        animationDuration: const Duration(milliseconds: 350),
      ),
    );
  }

  Widget _buildBody(
    BuildContext context,
    RoadmapState state,
    GamificationSummary gamificationSummary,
    bool isDark,
  ) {
    if (state.isLoading && state.roadmap == null) {
      return const LoadingState(itemCount: 3, itemHeight: 90);
    }

    if (state.error != null && state.roadmap == null) {
      return ErrorState(
        error: state.error!,
        onRetry: () {
          final targetCourseId = widget.courseId ?? _defaultCourseId;
          ref.read(roadmapProvider.notifier).loadRoadmap(targetCourseId);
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
          final targetCourseId = widget.courseId ?? _defaultCourseId;
          ref.read(roadmapProvider.notifier).loadRoadmap(targetCourseId);
        },
      );
    }

    return _buildWorldMapScroll(
      context,
      state,
      roadmap,
      gamificationSummary,
      isDark,
    );
  }

  Widget _buildWorldMapScroll(
    BuildContext context,
    RoadmapState state,
    RoadmapDetail roadmap,
    GamificationSummary gamificationSummary,
    bool isDark,
  ) {
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final nodes = roadmap.nodes;
    final progress = state.progress;
    final isRtl = Directionality.of(context) == TextDirection.rtl;

    const double nodeSpacingX = 160.0;

    return Stack(
      children: [
        // Main World Map Canvas (fills entire background)
        Positioned.fill(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final canvasHeight = constraints.maxHeight;
              final baselineY = (canvasHeight * 0.42).clamp(160.0, 320.0);
              const double waveAmplitude = 65.0;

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
                final y = baselineY +
                    waveAmplitude * (i % 2 == 0 ? 0.75 : -0.75);
                positions.add(Offset(x, y));

                final nodeProg = progress?.progressForNode(nodes[i].id);
                final status = nodeProg?.status ??
                    (i == 0
                        ? NodeProgressStatus.available
                        : NodeProgressStatus.locked);
                statuses.add(status);
              }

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
                              child: AnimatedBuilder(
                                animation: Listenable.merge([
                                  _sharedAnimController,
                                  _biomeTransitionController,
                                ]),
                                builder: (context, _) {
                                  final currentBiome =
                                      Biome.fromIndex(_activeBiomeIndex);
                                  final previousBiome =
                                      _previousBiomeIndex != null
                                          ? Biome.fromIndex(
                                              _previousBiomeIndex!,
                                            )
                                          : null;

                                  return WorldMapCanvas(
                                    nodePositions: positions,
                                    nodeStatuses: statuses,
                                    biome: currentBiome,
                                    previousBiome: previousBiome,
                                    transitionProgress:
                                        _biomeTransitionController.value,
                                    scrollOffset:
                                        _scrollController.hasClients
                                            ? _scrollController.offset
                                            : 0.0,
                                    isDark: isDark,
                                    isRtl: isRtl,
                                    moodTheme: moodTheme,
                                    pulseValue:
                                        _sharedAnimController.value,
                                  );
                                },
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
                                  stars: progress
                                          ?.progressForNode(nodes[i].id)
                                          ?.stars ??
                                      0,
                                  progressPercent: progress
                                              ?.progressForNode(
                                                nodes[i].id,
                                              )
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
                                  isCurrentTarget: nodes[i].id ==
                                          state.activeNodeId ||
                                      (state.activeNodeId == null &&
                                          statuses[i] ==
                                              NodeProgressStatus.available),
                                  onTap: () => _handleNodeTap(
                                    nodes[i],
                                    statuses[i],
                                  ),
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

        // Fixed Top-Right Session Dropdown (§5.1)
        _buildSessionDropdown(context, isDark),

        // Floating Rounded Bottom User Level & Course Switcher Component
        Positioned(
          left: 16,
          right: 16,
          bottom: 100,
          child: _buildBottomProgressFooter(
            context,
            roadmap,
            gamificationSummary,
            isDark,
          ),
        ),
      ],
    );
  }

  Widget _buildSessionDropdown(BuildContext context, bool isDark) {
    final currentBiome = Biome.fromIndex(_activeBiomeIndex);
    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();

    return Positioned(
      top: 14,
      right: 14,
      child: Container(
        decoration: BoxDecoration(
          color: (isDark ? const Color(0xFF101D24) : Colors.white)
              .withValues(alpha: 0.92),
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
        child: PopupMenuButton<int>(
          initialValue: _activeBiomeIndex,
          tooltip: 'انتخاب فصل و اقلیم',
          offset: const Offset(0, 42),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          color: isDark ? const Color(0xFF1A262C) : Colors.white,
          onSelected: (idx) => _scrollToBiome(idx, 160.0),
          itemBuilder: (context) {
            return List.generate(Biome.values.length, (idx) {
              final b = Biome.fromIndex(idx);
              final isCur = idx == _activeBiomeIndex;
              final isLocked = idx > _activeBiomeIndex;
              return PopupMenuItem<int>(
                value: idx,
                enabled: !isLocked,
                child: Row(
                  children: [
                    Icon(
                      b.icon,
                      size: 20,
                      color: isCur
                          ? b.tint
                          : (isLocked
                              ? JahatColors.mutedForeground
                              : (isDark ? Colors.white70 : Colors.black87)),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        b.titleFa,
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 13,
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
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(currentBiome.icon, size: 18, color: currentBiome.tint),
                const SizedBox(width: 8),
                Text(
                  currentBiome.titleFa,
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                    color: moodTheme?.onSurface ??
                        (isDark ? Colors.white : Colors.black87),
                  ),
                ),
                const SizedBox(width: 4),
                Icon(
                  Icons.keyboard_arrow_down_rounded,
                  size: 18,
                  color: isDark ? Colors.white54 : Colors.black54,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildBottomProgressFooter(
    BuildContext context,
    RoadmapDetail roadmap,
    GamificationSummary summary,
    bool isDark,
  ) {
    final courseMatch = _availableCourses.cast<Map<String, String>?>().firstWhere(
      (c) => c?['id'] == _currentCourseId,
      orElse: () => null,
    );
    final currentCourseTitle = courseMatch?['title'] ?? roadmap.title;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      decoration: BoxDecoration(
        color: (isDark ? const Color(0xFF101D24) : Colors.white)
            .withValues(alpha: 0.92),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: isDark ? Colors.white12 : Colors.black12,
          width: 1.0,
        ),
        boxShadow: const [
          BoxShadow(
            color: Colors.black12,
            blurRadius: 12,
            offset: Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              // User Level & XP from Header on Right (RTL start)
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: JahatColors.primary.withValues(alpha: isDark ? 0.25 : 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.military_tech_rounded,
                      size: 18,
                      color: JahatColors.primary,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    'سطح ${NumeralFormatter.toPersianDigits(summary.currentLevel.toString())}',
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12.5,
                      fontWeight: FontWeight.bold,
                      color: JahatColors.primary,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '${NumeralFormatter.toPersianDigits(summary.totalXp.toString())} XP',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: isDark
                          ? JahatColors.mutedForegroundDark
                          : JahatColors.mutedForeground,
                    ),
                  ),
                ],
              ),

              const SizedBox(width: 12),

              // Course switcher dropdown button on Left (bottom left in RTL)
              Container(
                decoration: BoxDecoration(
                  color: isDark ? const Color(0xFF16232B) : Colors.white,
                  borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
                  border: Border.all(
                    color: isDark ? Colors.white12 : Colors.black12,
                    width: 1.0,
                  ),
                ),
                child: PopupMenuButton<String>(
                  tooltip: 'تغییر دوره',
                  offset: const Offset(0, -180),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  color: isDark ? const Color(0xFF1E2D36) : Colors.white,
                  onOpened: _fetchEnrolledCourses,
                  onSelected: _onSwitchCourse,
                  itemBuilder: (context) {
                    return _availableCourses.map((c) {
                      final isSelected = c['id'] == _currentCourseId;
                      return PopupMenuItem<String>(
                        value: c['id'],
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
                                c['title']!,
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
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 6,
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.swap_horiz_rounded,
                          size: 16,
                          color: JahatColors.primary,
                        ),
                        const SizedBox(width: 6),
                        ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 120),
                          child: Text(
                            currentCourseTitle,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                        const SizedBox(width: 4),
                        const Icon(Icons.arrow_drop_down_rounded, size: 18),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 8),

          // Rounded Linear Progress Bar (XP Progress from header)
          ClipRRect(
            borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
            child: LinearProgressIndicator(
              value: summary.levelProgressPercent,
              minHeight: 6,
              backgroundColor: isDark ? Colors.white10 : Colors.black12,
              valueColor: const AlwaysStoppedAnimation<Color>(
                JahatWorldColors.xp,
              ),
            ),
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
          padding: const EdgeInsets.all(AppDimensions.space24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.task_alt_rounded, color: JahatColors.primary),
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
                node.description ??
                    'محتوای آموزشی و دستورالعمل این بخش را مطالعه و اجرا نمایید.',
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
