import 'dart:math' as math;

import 'package:flutter/material.dart';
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
class SkillTreePage extends ConsumerStatefulWidget {
  final String? courseId;

  const SkillTreePage({super.key, this.courseId});

  @override
  ConsumerState<SkillTreePage> createState() => _SkillTreePageState();
}

class _SkillTreePageState extends ConsumerState<SkillTreePage> {
  final TransformationController _transformController =
      TransformationController();
  late String _currentCourseId;
  List<Map<String, String>> _availableCourses = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    final activeCourse = ref.read(activeCourseIdProvider);
    _currentCourseId =
        widget.courseId ??
        (activeCourse != null && activeCourse.isNotEmpty
            ? activeCourse
            : '');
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
      if (mounted) setState(() => _isLoading = false);
    }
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
        });
        try {
          await ref.read(skillTreeProvider(next).notifier).fetchSkillTree(next);
        } finally {
          if (mounted) setState(() => _isLoading = false);
        }
      }
    });

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final topics = _currentCourseId.isNotEmpty
        ? ref.watch(skillTreeProvider(_currentCourseId))
        : const <SkillTreeTopic>[];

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
                  size: 48,
                  color: JahatColors.mutedForeground,
                ),
                const SizedBox(height: 12),
                Text(
                  'درختی برای این دوره ثبت نشده است',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 14,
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
              child: Row(
                children: [
                  Expanded(child: _buildCourseDropdown(isDark)),
                  const SizedBox(width: 8),
                  _buildZoomHintPill(isDark),
                ],
              ),
            ),
        ],
      );
    } else {
      bodyContent = Stack(
        children: [
          InteractiveViewer(
            transformationController: _transformController,
            boundaryMargin: const EdgeInsets.all(200),
            minScale: 0.6,
            maxScale: 2.2,
            child: SizedBox(
              width: math.max(
                400.0,
                topics.fold<double>(
                  0.0,
                  (maxVal, n) => math.max(maxVal, n.x + 100),
                ),
              ),
              height: math.max(
                680.0,
                topics.fold<double>(
                  0.0,
                  (maxVal, n) => math.max(maxVal, n.y + 120),
                ),
              ),
              child: CustomPaint(
                painter: _SkillTreeBranchesPainter(
                  skills: topics,
                  isDark: isDark,
                ),
                child: Stack(
                  children: topics
                      .map((node) => _buildSkillNode(node, isDark))
                      .toList(),
                ),
              ),
            ),
          ),

          // Floating Controls / Legend & Course Selector
          Positioned(
            top: 10,
            right: 12,
            left: 12,
            child: Row(
              children: [
                if (_availableCourses.isNotEmpty) ...[
                  Expanded(child: _buildCourseDropdown(isDark)),
                  const SizedBox(width: 8),
                ],
                _buildZoomHintPill(isDark),
              ],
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

  Widget _buildCourseDropdown(bool isDark) {
    final currentCourse = _availableCourses
        .where((c) => c['id'] == _currentCourseId)
        .firstOrNull;
    final currentTitle = currentCourse?['title'] ?? 'انتخاب دوره';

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
        onSelected: (newId) async {
          if (newId != _currentCourseId) {
            setState(() {
              _currentCourseId = newId;
              _isLoading = true;
            });
            ref.read(activeCourseIdProvider.notifier).setCourseId(newId);
            try {
              await ref
                  .read(skillTreeProvider(newId).notifier)
                  .fetchSkillTree(newId);
            } finally {
              if (mounted) setState(() => _isLoading = false);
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
                  currentTitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 11.5,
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
      ),
    );
  }

  Widget _buildZoomHintPill(bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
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
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.touch_app_outlined,
            size: 16,
            color: JahatColors.primary,
          ),
          const SizedBox(width: 4),
          Text(
            'زوم و جابه‌جایی',
            style: TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: isDark ? Colors.white70 : Colors.black87,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSkillNode(SkillTreeTopic node, bool isDark) {
    Color bg;
    Color border;

    if (node.isCompleted) {
      bg = JahatColors.nodeCompleted;
      border = const Color(0xFF059669);
    } else if (node.isUnlocked) {
      bg = JahatColors.primary;
      border = const Color(0xFF1E268A);
    } else {
      bg = isDark ? const Color(0xFF1E293B) : const Color(0xFF94A3B8);
      border = isDark ? const Color(0xFF334155) : const Color(0xFF64748B);
    }

    return Positioned(
      left: node.x - 45,
      top: node.y - 35,
      child: GestureDetector(
        onTap: () => _showSkillInfo(node),
        child: Column(
          children: [
            Container(
              width: 68,
              height: 68,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: bg,
                border: Border.all(color: border, width: 3),
                boxShadow: [
                  BoxShadow(
                    color: bg.withValues(alpha: 0.35),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Center(
                child: Icon(
                  node.isCompleted
                      ? Icons.check_rounded
                      : node.isUnlocked
                      ? Icons.auto_awesome_rounded
                      : Icons.lock_outline_rounded,
                  color: Colors.white,
                  size: 28,
                ),
              ),
            ),
            const SizedBox(height: 6),
            Container(
              constraints: const BoxConstraints(maxWidth: 95),
              child: Text(
                node.title,
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: isDark ? Colors.white : JahatColors.foreground,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showSkillInfo(SkillTreeTopic node) {
    final allTopics = ref.read(skillTreeProvider(_currentCourseId));
    final isDark = Theme.of(context).brightness == Brightness.dark;

    // Prerequisite topic titles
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
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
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
                // Header Bar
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
                const SizedBox(height: 8),

                // Category & XP Badge
                Row(
                  children: [
                    Text(
                      'دسته‌بندی: ${node.category}',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 13,
                        color: JahatColors.mutedForeground,
                      ),
                    ),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: JahatColors.accent.withValues(alpha: 0.2),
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

class _SkillTreeBranchesPainter extends CustomPainter {
  final List<SkillTreeTopic> skills;
  final bool isDark;

  _SkillTreeBranchesPainter({required this.skills, required this.isDark});

  @override
  void paint(Canvas canvas, Size size) {
    final linePaint = Paint()
      ..color = isDark ? const Color(0xFF334155) : const Color(0xFFCBD5E1)
      ..strokeWidth = 3.5
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    final activeLinePaint = Paint()
      ..color = JahatColors.nodeCompleted
      ..strokeWidth = 3.5
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    for (final node in skills) {
      for (final depId in node.dependencies) {
        final parent = skills.firstWhere(
          (s) => s.id == depId,
          orElse: () => node,
        );
        if (parent != node) {
          final isCompletedLink =
              parent.isCompleted && (node.isCompleted || node.isUnlocked);
          canvas.drawLine(
            Offset(parent.x, parent.y + 20),
            Offset(node.x, node.y - 20),
            isCompletedLink ? activeLinePaint : linePaint,
          );
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant _SkillTreeBranchesPainter oldDelegate) => true;
}
