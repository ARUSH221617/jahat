import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';

/// Legacy alias for backward compatibility.
typedef SkillNode = SkillTreeTopic;

/// Interactive Skill Tree Page (§5.8) with zoom and pan support, connected to Riverpod.
///
/// Implements Jahat Living World Arcade aesthetics with tactile Duolingo-style
/// stepping stone nodes, smooth S-curve cubic Bezier branch connections,
/// glowing energy tracks, and solid frosted label pills that prevent branch line overlaps.
class SkillTreePage extends ConsumerStatefulWidget {
  final String? courseId;

  const SkillTreePage({super.key, this.courseId});

  @override
  ConsumerState<SkillTreePage> createState() => _SkillTreePageState();
}

class _SkillTreePageState extends ConsumerState<SkillTreePage>
    with SingleTickerProviderStateMixin {
  final TransformationController _transformController =
      TransformationController();
  late String _currentCourseId;
  List<Map<String, String>> _availableCourses = [];
  bool _isLoading = true;
  bool _hasCentered = false;

  @override
  void initState() {
    super.initState();
    final activeCourse = ref.read(activeCourseIdProvider);
    _currentCourseId =
        widget.courseId ??
        (activeCourse != null && activeCourse.isNotEmpty ? activeCourse : '');
    _fetchCoursesAndSkillTree();
  }

  Future<void> _fetchCoursesAndSkillTree() async {
    setState(() => _isLoading = true);
    try {
      final apiService = ref.read(apiServiceProvider);
      final enrolled = await apiService.getEnrolledCourses();
      if (!mounted) return;
      final parsed = enrolled
          .whereType<Map<dynamic, dynamic>>()
          .map(
            (c) => {
              'id': c['id']?.toString() ?? '',
              'title':
                  (c['product'] as Map?)?['title']?.toString() ??
                  c['title']?.toString() ??
                  'دوره آموزشی',
            },
          )
          .where((c) => c['id']!.isNotEmpty)
          .toList();

      if (parsed.isNotEmpty) {
        final activeCourse = ref.read(activeCourseIdProvider);
        final defaultId =
            widget.courseId ??
            (activeCourse != null && parsed.any((c) => c['id'] == activeCourse)
                ? activeCourse
                : parsed.first['id']!);
        setState(() {
          _availableCourses = parsed;
          _currentCourseId = defaultId;
        });
        ref.read(activeCourseIdProvider.notifier).setCourseId(defaultId);
        await ref
            .read(skillTreeProvider(defaultId).notifier)
            .fetchSkillTree(defaultId);
      } else if (_currentCourseId.isNotEmpty) {
        await ref
            .read(skillTreeProvider(_currentCourseId).notifier)
            .fetchSkillTree(_currentCourseId);
      }
    } catch (_) {
      if (_currentCourseId.isNotEmpty) {
        try {
          await ref
              .read(skillTreeProvider(_currentCourseId).notifier)
              .fetchSkillTree(_currentCourseId);
        } catch (_) {}
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
        _scheduleInitialCentering();
      }
    }
  }

  void _scheduleInitialCentering() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final topics = _currentCourseId.isNotEmpty
          ? ref.read(skillTreeProvider(_currentCourseId))
          : const <SkillTreeTopic>[];
      if (topics.isNotEmpty && !_hasCentered) {
        _centerOnTree(topics);
        _hasCentered = true;
      }
    });
  }

  void _centerOnTree(List<SkillTreeTopic> topics) {
    if (topics.isEmpty) return;
    final media = MediaQuery.of(context);
    final screenWidth = media.size.width;

    double minX = double.infinity, maxX = 0;
    double minY = double.infinity;
    for (final t in topics) {
      if (t.x < minX) minX = t.x;
      if (t.x > maxX) maxX = t.x;
      if (t.y < minY) minY = t.y;
    }

    final treeCenterX = (minX + maxX) / 2;
    final targetDx = (screenWidth / 2) - treeCenterX;
    final targetDy = 90.0 - minY;

    _transformController.value = Matrix4.identity()
      ..translate(targetDx, math.max(60.0, targetDy));
  }

  @override
  void dispose() {
    _transformController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<String?>(activeCourseIdProvider, (previous, next) async {
      if (next != null && next.isNotEmpty && next != _currentCourseId) {
        setState(() {
          _currentCourseId = next;
          _isLoading = true;
          _hasCentered = false;
        });
        try {
          await ref.read(skillTreeProvider(next).notifier).fetchSkillTree(next);
        } finally {
          if (mounted) {
            setState(() => _isLoading = false);
            _scheduleInitialCentering();
          }
        }
      }
    });

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final topics = _currentCourseId.isNotEmpty
        ? ref.watch(skillTreeProvider(_currentCourseId))
        : const <SkillTreeTopic>[];

    final completedCount = topics.where((t) => t.isCompleted).length;
    final totalXp = topics
        .where((t) => t.isCompleted)
        .fold<int>(0, (sum, t) => sum + t.xpReward);

    Widget bodyContent;
    if (_isLoading && topics.isEmpty) {
      bodyContent = const LoadingState.skillTree();
    } else if (topics.isEmpty) {
      bodyContent = Stack(
        children: [
          Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  Icons.account_tree_outlined,
                  size: 52,
                  color: isDark ? Colors.white38 : JahatColors.mutedForeground,
                ),
                const SizedBox(height: 14),
                Text(
                  'درختی برای این دوره ثبت نشده است',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                    color: isDark ? Colors.white70 : Colors.black87,
                  ),
                ),
              ],
            ),
          ),
          if (_availableCourses.isNotEmpty)
            Positioned(
              top: 10,
              right: 12,
              left: 12,
              child: _buildFloatingControlsBar(
                isDark: isDark,
                topics: topics,
                completedCount: 0,
                totalXp: 0,
              ),
            ),
        ],
      );
    } else {
      final maxX = topics.fold<double>(0.0, (m, n) => math.max(m, n.x));
      final maxY = topics.fold<double>(0.0, (m, n) => math.max(m, n.y));
      final screenWidth = MediaQuery.of(context).size.width;
      final canvasWidth = math.max(screenWidth * 1.25, maxX + 180.0);
      final canvasHeight = math.max(760.0, maxY + 240.0);

      bodyContent = Stack(
        children: [
          // Ambient living world background
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: isDark
                      ? const [
                          Color(0xFF040A10),
                          Color(0xFF07141C),
                          Color(0xFF0B1B25),
                        ]
                      : const [
                          Color(0xFFF7FCFE),
                          Color(0xFFEEF9FC),
                          Color(0xFFE4F4F8),
                        ],
                ),
              ),
            ),
          ),

          // Zoomable & Pannable Skill Tree Canvas
          InteractiveViewer(
            transformationController: _transformController,
            boundaryMargin: const EdgeInsets.all(320),
            minScale: 0.55,
            maxScale: 2.2,
            child: SizedBox(
              width: canvasWidth,
              height: canvasHeight,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  // 1. Tech & Constellation Background Grid
                  Positioned.fill(
                    child: CustomPaint(
                      painter: _SkillTreeBackgroundPainter(
                        isDark: isDark,
                        skills: topics,
                      ),
                    ),
                  ),

                  // 2. Smooth S-curve Bezier Branch Connections
                  Positioned.fill(
                    child: CustomPaint(
                      painter: _SkillTreeBranchesPainter(
                        skills: topics,
                        isDark: isDark,
                      ),
                    ),
                  ),

                  // 3. Stepping Stone Nodes & Protected Label Pills
                  ...topics.map(
                    (node) => _buildSkillNode(
                      node: node,
                      isDark: isDark,
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Floating Controls Bar: Course Selector + Stats + Reset Zoom
          Positioned(
            top: 10,
            right: 12,
            left: 12,
            child: _buildFloatingControlsBar(
              isDark: isDark,
              topics: topics,
              completedCount: completedCount,
              totalXp: totalXp,
            ),
          ),
        ],
      );
    }

    return MoodScope(
      mood: JahatMood.world,
      child: Template(
        pageTitle: 'درخت مهارت‌ها',
        showBackButton: false,
        child: Scaffold(
          backgroundColor: isDark
              ? JahatColors.backgroundDark
              : JahatColors.background,
          body: bodyContent,
        ),
      ),
    );
  }

  Widget _buildFloatingControlsBar({
    required bool isDark,
    required List<SkillTreeTopic> topics,
    required int completedCount,
    required int totalXp,
  }) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(20),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          decoration: BoxDecoration(
            color: (isDark ? const Color(0xFF101D24) : Colors.white).withValues(
              alpha: 0.90,
            ),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: isDark ? Colors.white12 : Colors.black12,
              width: 1.0,
            ),
            boxShadow: const [
              BoxShadow(
                color: Colors.black12,
                blurRadius: 12,
                offset: Offset(0, 3),
              ),
            ],
          ),
          child: Row(
            children: [
              // Course Selector Dropdown
              if (_availableCourses.isNotEmpty)
                Expanded(child: _buildCourseDropdown(isDark))
              else
                Expanded(
                  child: Row(
                    children: [
                      const Icon(
                        Icons.account_tree_rounded,
                        size: 16,
                        color: JahatColors.primary,
                      ),
                      const SizedBox(width: 6),
                      Text(
                        'درخت مهارت‌ها',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: isDark ? Colors.white : Colors.black87,
                        ),
                      ),
                    ],
                  ),
                ),

              const SizedBox(width: 8),

              // Progress Badge (e.g. 5 / 5)
              if (topics.isNotEmpty) ...[
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: completedCount == topics.length
                        ? JahatColors.nodeCompleted.withValues(alpha: 0.15)
                        : JahatColors.primary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        completedCount == topics.length
                            ? Icons.check_circle_rounded
                            : Icons.auto_awesome_rounded,
                        size: 13,
                        color: completedCount == topics.length
                            ? JahatColors.nodeCompleted
                            : JahatColors.primary,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '$completedCount/${topics.length}',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: completedCount == topics.length
                              ? JahatColors.nodeCompleted
                              : JahatColors.primary,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 6),
              ],

              // Recenter / Reset Zoom Button
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: () {
                    HapticFeedback.lightImpact();
                    _centerOnTree(topics);
                  },
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.all(7),
                    decoration: BoxDecoration(
                      color: isDark
                          ? Colors.white.withValues(alpha: 0.08)
                          : Colors.black.withValues(alpha: 0.05),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(
                      Icons.center_focus_strong_rounded,
                      size: 17,
                      color: isDark ? Colors.white70 : Colors.black87,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCourseDropdown(bool isDark) {
    final currentCourse = _availableCourses
        .where((c) => c['id'] == _currentCourseId)
        .firstOrNull;
    final currentTitle = currentCourse?['title'] ?? 'انتخاب دوره';

    return PopupMenuButton<String>(
      tooltip: 'تغییر دوره',
      offset: const Offset(0, 44),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      color: isDark ? const Color(0xFF1E2D36) : Colors.white,
      onSelected: (newId) async {
        if (newId != _currentCourseId) {
          setState(() {
            _currentCourseId = newId;
            _isLoading = true;
            _hasCentered = false;
          });
          ref.read(activeCourseIdProvider.notifier).setCourseId(newId);
          try {
            await ref
                .read(skillTreeProvider(newId).notifier)
                .fetchSkillTree(newId);
          } finally {
            if (mounted) {
              setState(() => _isLoading = false);
              _scheduleInitialCentering();
            }
          }
        }
      },
      itemBuilder: (context) {
        return _availableCourses.map((c) {
          final courseId = c['id']!;
          final courseTitle = c['title']!;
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
                      fontWeight:
                          isSelected ? FontWeight.bold : FontWeight.normal,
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
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.school_rounded,
              size: 16,
              color: JahatColors.primary,
            ),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                currentTitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: isDark ? Colors.white : Colors.black87,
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
    );
  }

  Widget _buildSkillNode({
    required SkillTreeTopic node,
    required bool isDark,
  }) {
    final titleLower = node.title.toLowerCase();
    final catLower = node.category.toLowerCase();

    final isBoss = titleLower.contains('غول') ||
        titleLower.contains('نبرد') ||
        titleLower.contains('boss') ||
        catLower.contains('boss');

    final isQuiz = !isBoss &&
        (titleLower.contains('کوییز') ||
            titleLower.contains('آزمون') ||
            titleLower.contains('quiz') ||
            titleLower.contains('exam') ||
            catLower.contains('exam'));

    final double nodeDiameter = isBoss ? 76.0 : 64.0;
    const double widgetWidth = 130.0;

    return Positioned(
      left: node.x - (widgetWidth / 2),
      top: node.y - (nodeDiameter / 2),
      width: widgetWidth,
      child: GestureDetector(
        onTap: () {
          HapticFeedback.lightImpact();
          _showSkillInfo(node, isBoss, isQuiz);
        },
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            // Tactile 3D Stepping Stone Button
            _buildSteppingStoneButton(
              node: node,
              isBoss: isBoss,
              isQuiz: isQuiz,
              nodeDiameter: nodeDiameter,
              isDark: isDark,
            ),

            const SizedBox(height: 8),

            // Solid Frosted Pill Card (Shields text from background branch lines)
            _buildProtectedLabelPill(
              node: node,
              isBoss: isBoss,
              isQuiz: isQuiz,
              isDark: isDark,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSteppingStoneButton({
    required SkillTreeTopic node,
    required bool isBoss,
    required bool isQuiz,
    required double nodeDiameter,
    required bool isDark,
  }) {
    List<Color> gradientColors;
    Color bevelColor;
    Color glowColor;
    Color borderColor;

    if (node.isCompleted) {
      gradientColors = const [Color(0xFF34D399), Color(0xFF059669)];
      bevelColor = const Color(0xFF047857);
      glowColor = const Color(0xFF10B981).withValues(alpha: 0.35);
      borderColor = Colors.white.withValues(alpha: 0.45);
    } else if (node.isUnlocked) {
      if (isBoss) {
        gradientColors = const [Color(0xFFA855F7), Color(0xFF7C3AED)];
        bevelColor = const Color(0xFF581C87);
        glowColor = const Color(0xFFA855F7).withValues(alpha: 0.5);
        borderColor = const Color(0xFFFFD95A);
      } else if (isQuiz) {
        gradientColors = const [Color(0xFFFBBF24), Color(0xFFD97706)];
        bevelColor = const Color(0xFFB45309);
        glowColor = const Color(0xFFF59E0B).withValues(alpha: 0.4);
        borderColor = Colors.white.withValues(alpha: 0.5);
      } else {
        gradientColors = const [Color(0xFF4F46E5), Color(0xFF2D38C8)];
        bevelColor = const Color(0xFF1E268A);
        glowColor = const Color(0xFF2D38C8).withValues(alpha: 0.4);
        borderColor = Colors.white.withValues(alpha: 0.4);
      }
    } else {
      gradientColors = isDark
          ? const [Color(0xFF334155), Color(0xFF1E293B)]
          : const [Color(0xFF94A3B8), Color(0xFF64748B)];
      bevelColor = isDark ? const Color(0xFF0F172A) : const Color(0xFF475569);
      glowColor = Colors.transparent;
      borderColor = isDark ? Colors.white12 : Colors.white30;
    }

    final iconData = _resolveTopicIcon(node, isBoss, isQuiz);

    return Stack(
      clipBehavior: Clip.none,
      alignment: Alignment.center,
      children: [
        // Outer pulsing/neon glow aura for active or boss nodes
        if (node.isUnlocked || isBoss)
          Container(
            width: nodeDiameter + 12,
            height: nodeDiameter + 12,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              boxShadow: [
                BoxShadow(
                  color: glowColor,
                  blurRadius: isBoss ? 20 : 14,
                  spreadRadius: isBoss ? 3 : 1,
                ),
              ],
            ),
          ),

        // Main 3D Stepping Stone Container
        AnimatedContainer(
          duration: const Duration(milliseconds: 240),
          width: nodeDiameter,
          height: nodeDiameter,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: gradientColors,
            ),
            border: Border.all(
              color: borderColor,
              width: isBoss ? 2.5 : 2.0,
            ),
            boxShadow: [
              // Bottom 3D bevel shadow (Duolingo tactile depth)
              BoxShadow(
                color: bevelColor,
                offset: const Offset(0, 4.5),
                blurRadius: 0,
              ),
              // Soft ambient drop shadow
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.16),
                offset: const Offset(0, 7),
                blurRadius: 10,
              ),
            ],
          ),
          child: Center(
            child: Icon(
              iconData,
              color: Colors.white,
              size: isBoss ? 34 : 28,
            ),
          ),
        ),

        // Completed Checkmark / Star Badge
        if (node.isCompleted)
          Positioned(
            top: -2,
            right: -2,
            child: Container(
              padding: const EdgeInsets.all(3.5),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: const Color(0xFF059669),
                border: Border.all(color: Colors.white, width: 2),
                boxShadow: const [
                  BoxShadow(
                    color: Colors.black26,
                    blurRadius: 4,
                    offset: Offset(0, 2),
                  ),
                ],
              ),
              child: const Icon(
                Icons.check_rounded,
                color: Colors.white,
                size: 13,
              ),
            ),
          ),

        // Boss Battle Crown Badge
        if (isBoss)
          Positioned(
            top: -10,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: const Color(0xFFFFB703),
                borderRadius: BorderRadius.circular(8),
                boxShadow: const [
                  BoxShadow(
                    color: Colors.black26,
                    blurRadius: 4,
                    offset: Offset(0, 2),
                  ),
                ],
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.workspace_premium_rounded,
                    size: 11,
                    color: Color(0xFF78350F),
                  ),
                  SizedBox(width: 2),
                  Text(
                    'غول',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 9,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF78350F),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildProtectedLabelPill({
    required SkillTreeTopic node,
    required bool isBoss,
    required bool isQuiz,
    required bool isDark,
  }) {
    return Container(
      constraints: const BoxConstraints(maxWidth: 122),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4.5),
      decoration: BoxDecoration(
        color: isDark
            ? const Color(0xFF16232F).withValues(alpha: 0.96)
            : Colors.white.withValues(alpha: 0.97),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isBoss
              ? const Color(0xFFA855F7).withValues(alpha: 0.5)
              : isDark
                  ? Colors.white12
                  : const Color(0xFFE2E8F0),
          width: isBoss ? 1.4 : 1.0,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.35 : 0.08),
            blurRadius: 8,
            offset: const Offset(0, 2.5),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            node.title,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: isDark ? Colors.white : JahatColors.foreground,
              height: 1.25,
            ),
          ),
          const SizedBox(height: 3),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                node.isCompleted ? Icons.star_rounded : Icons.bolt_rounded,
                size: 11.5,
                color: JahatColors.accent,
              ),
              const SizedBox(width: 2),
              Text(
                node.isCompleted
                    ? '+${node.xpReward} XP'
                    : '${node.xpReward} XP',
                style: const TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 9.5,
                  fontWeight: FontWeight.bold,
                  color: JahatColors.accent,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  IconData _resolveTopicIcon(
    SkillTreeTopic node,
    bool isBoss,
    bool isQuiz,
  ) {
    if (!node.isUnlocked && !node.isCompleted) {
      return Icons.lock_rounded;
    }
    if (isBoss) {
      return Icons.local_fire_department_rounded;
    }
    if (isQuiz) {
      return Icons.quiz_rounded;
    }

    final title = node.title.toLowerCase();
    final category = node.category.toLowerCase();

    if (title.contains('اکسل') ||
        title.contains('excel') ||
        title.contains('جدول') ||
        title.contains('نمودار')) {
      return Icons.table_chart_rounded;
    }
    if (title.contains('ورد') ||
        title.contains('word') ||
        title.contains('قلم') ||
        title.contains('سند')) {
      return Icons.description_rounded;
    }
    if (title.contains('ریاضی') ||
        title.contains('محاسب') ||
        category.contains('ریاضی')) {
      return Icons.functions_rounded;
    }
    if (title.contains('کد') ||
        title.contains('برنامه') ||
        category.contains('فلاتر') ||
        category.contains('دارت')) {
      return Icons.code_rounded;
    }

    return node.isCompleted
        ? Icons.check_rounded
        : Icons.play_lesson_rounded;
  }

  void _showSkillInfo(
    SkillTreeTopic node, [
    bool isBoss = false,
    bool isQuiz = false,
  ]) {
    final allTopics = ref.read(skillTreeProvider(_currentCourseId));
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final prereqTitles = node.dependencies.map((depId) {
      final found = allTopics.firstWhere(
        (t) => t.id == depId,
        orElse: () => SkillTreeTopic(id: depId, title: depId, category: ''),
      );
      return found.title;
    }).toList();

    showModalBottomSheet(
      context: context,
      backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
      ),
      builder: (sheetContext) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 44,
                    height: 4,
                    decoration: BoxDecoration(
                      color: isDark ? Colors.white24 : Colors.black12,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                // Header Bar: Title + Status Pill
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        node.title,
                        style: const TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: node.isCompleted
                            ? JahatColors.nodeCompleted.withValues(alpha: 0.15)
                            : node.isUnlocked
                                ? JahatColors.primary.withValues(alpha: 0.15)
                                : Colors.grey.withValues(alpha: 0.15),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        node.isCompleted
                            ? 'تکمیل شده'
                            : node.isUnlocked
                                ? 'در دست مطالعه'
                                : 'قفل',
                        style: TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: node.isCompleted
                              ? JahatColors.nodeCompleted
                              : node.isUnlocked
                                  ? JahatColors.primary
                                  : Colors.grey,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),

                // Category & XP Badge
                Row(
                  children: [
                    Text(
                      'دسته‌بندی: ${node.category.isNotEmpty ? node.category : 'عمومی'}',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12.5,
                        color: JahatColors.mutedForeground,
                      ),
                    ),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3.5,
                      ),
                      decoration: BoxDecoration(
                        color: JahatColors.accent.withValues(alpha: 0.18),
                        borderRadius: BorderRadius.circular(
                          JahatColors.radiusPill,
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.stars_rounded,
                            size: 14,
                            color: JahatColors.accent,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            '${node.xpReward} XP پاداش',
                            style: const TextStyle(
                              fontFamily: 'IRANYekan',
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: JahatColors.accent,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),

                if (node.description != null &&
                    node.description!.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text(
                    node.description!,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12.5,
                      color: isDark ? Colors.white70 : Colors.black87,
                      height: 1.5,
                    ),
                  ),
                ],

                // Lessons progress
                const SizedBox(height: 14),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'پیشرفت جلسات این مبحث:',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        color: JahatColors.mutedForeground,
                      ),
                    ),
                    Text(
                      '${node.completedLessons} از ${node.totalLessons} جلسه',
                      style: const TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: node.progressPercent,
                    minHeight: 6,
                    backgroundColor: isDark ? Colors.white12 : Colors.black12,
                    valueColor: AlwaysStoppedAnimation<Color>(
                      node.isCompleted
                          ? JahatColors.nodeCompleted
                          : JahatColors.primary,
                    ),
                  ),
                ),

                // Prerequisites info if locked
                if (!node.isUnlocked && prereqTitles.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: JahatColors.destructive.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: JahatColors.destructive.withValues(alpha: 0.2),
                      ),
                    ),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.lock_clock_rounded,
                          size: 18,
                          color: JahatColors.destructive,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'پیش‌نیازها: ${prereqTitles.join("، ")}',
                            style: const TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 11.5,
                              color: JahatColors.destructive,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],

                const SizedBox(height: 20),

                // Action Button: Start Lesson
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: node.isUnlocked
                        ? () {
                            Navigator.pop(sheetContext);
                            ref
                                .read(
                                  skillTreeProvider(_currentCourseId).notifier,
                                )
                                .completeTopic(node.id);
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                  'ورود به مبحث و شروع درس: ${node.title}',
                                  style: const TextStyle(
                                    fontFamily: 'IRANSans',
                                  ),
                                ),
                                duration: const Duration(seconds: 2),
                              ),
                            );
                          }
                        : null,
                    icon: Icon(
                      node.isCompleted
                          ? Icons.replay_rounded
                          : node.isUnlocked
                              ? Icons.play_arrow_rounded
                              : Icons.lock_rounded,
                    ),
                    label: Text(
                      node.isCompleted
                          ? 'مرور دوباره مبحث'
                          : node.isUnlocked
                              ? 'شروع درس و تمرین'
                              : 'پیش‌نیازها تکمیل نشده است',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(
                          JahatColors.radiusMd,
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// Renders subtle constellation stars, ambient glow auras, and a tech grid
/// in the background of the skill tree canvas.
class _SkillTreeBackgroundPainter extends CustomPainter {
  final bool isDark;
  final List<SkillTreeTopic> skills;

  _SkillTreeBackgroundPainter({required this.isDark, required this.skills});

  @override
  void paint(Canvas canvas, Size size) {
    // 1. Subtle dotted grid pattern
    final gridDotPaint = Paint()
      ..color = (isDark ? Colors.white : const Color(0xFF0F172A)).withValues(
        alpha: isDark ? 0.05 : 0.035,
      )
      ..style = PaintingStyle.fill;

    const double step = 36.0;
    for (double x = 18; x < size.width; x += step) {
      for (double y = 18; y < size.height; y += step) {
        canvas.drawCircle(Offset(x, y), 1.2, gridDotPaint);
      }
    }

    // 2. Soft ambient aura behind active and boss nodes
    for (final node in skills) {
      final isBoss = node.title.contains('غول') ||
          node.title.contains('نبرد') ||
          node.title.toLowerCase().contains('boss');

      if (node.isUnlocked || node.isCompleted || isBoss) {
        final auraColor = isBoss
            ? const Color(0xFFA855F7)
            : node.isCompleted
                ? const Color(0xFF10B981)
                : const Color(0xFF3B82F6);

        final auraPaint = Paint()
          ..shader = RadialGradient(
            colors: [
              auraColor.withValues(alpha: isDark ? 0.12 : 0.08),
              auraColor.withValues(alpha: 0.0),
            ],
          ).createShader(
            Rect.fromCircle(
              center: Offset(node.x, node.y),
              radius: isBoss ? 90.0 : 70.0,
            ),
          );

        canvas.drawCircle(
          Offset(node.x, node.y),
          isBoss ? 90.0 : 70.0,
          auraPaint,
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant _SkillTreeBackgroundPainter oldDelegate) {
    return oldDelegate.isDark != isDark || oldDelegate.skills != skills;
  }
}

/// CustomPainter that renders organic, smooth cubic Bezier S-curve branches
/// connecting prerequisite topic nodes to subsequent topic nodes.
///
/// Features a dual-layer render: a wide background track underbed, topped by
/// vibrant glowing emerald / primary energy paths for unlocked & completed paths.
class _SkillTreeBranchesPainter extends CustomPainter {
  final List<SkillTreeTopic> skills;
  final bool isDark;

  _SkillTreeBranchesPainter({required this.skills, required this.isDark});

  @override
  void paint(Canvas canvas, Size size) {
    final trackPaint = Paint()
      ..color = isDark ? const Color(0xFF1E293B) : const Color(0xFFE2E8F0)
      ..strokeWidth = 7.0
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    final completedLinePaint = Paint()
      ..color = const Color(0xFF10B981)
      ..strokeWidth = 4.0
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    final activeLinePaint = Paint()
      ..color = const Color(0xFF3B82F6)
      ..strokeWidth = 4.0
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    final lockedDashedPaint = Paint()
      ..color = isDark ? const Color(0xFF334155) : const Color(0xFFCBD5E1)
      ..strokeWidth = 3.0
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    for (final node in skills) {
      for (final depId in node.dependencies) {
        final parent = skills.firstWhere(
          (s) => s.id == depId,
          orElse: () => node,
        );
        if (parent != node) {
          final p1 = Offset(parent.x, parent.y);
          final p2 = Offset(node.x, node.y);

          final path = Path();
          path.moveTo(p1.dx, p1.dy);

          // Smooth S-curve cubic Bezier transition
          final dy = p2.dy - p1.dy;
          final control1 = Offset(p1.dx, p1.dy + dy * 0.45);
          final control2 = Offset(p2.dx, p1.dy + dy * 0.55);

          path.cubicTo(
            control1.dx,
            control1.dy,
            control2.dx,
            control2.dy,
            p2.dx,
            p2.dy,
          );

          final isCompletedLink = parent.isCompleted && node.isCompleted;
          final isActiveLink =
              parent.isCompleted && (node.isCompleted || node.isUnlocked);

          // 1. Base wider track bed
          canvas.drawPath(path, trackPaint);

          // 2. Active colored energy beam
          if (isCompletedLink) {
            canvas.drawPath(path, completedLinePaint);
          } else if (isActiveLink) {
            canvas.drawPath(path, activeLinePaint);
          } else {
            canvas.drawPath(path, lockedDashedPaint);
          }
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant _SkillTreeBranchesPainter oldDelegate) => true;
}
