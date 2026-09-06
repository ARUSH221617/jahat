import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/widgets/template.dart';

class SkillNode {
  final String id;
  final String title;
  final String category;
  final bool isUnlocked;
  final bool isCompleted;
  final List<String> dependencies;
  final Offset position;

  const SkillNode({
    required this.id,
    required this.title,
    required this.category,
    this.isUnlocked = false,
    this.isCompleted = false,
    this.dependencies = const [],
    required this.position,
  });
}

/// Interactive Skill Tree Page with zoom and pan support.
class SkillTreePage extends StatefulWidget {
  const SkillTreePage({super.key});

  @override
  State<SkillTreePage> createState() => _SkillTreePageState();
}

class _SkillTreePageState extends State<SkillTreePage> {
  final TransformationController _transformController =
      TransformationController();

  final List<SkillNode> _skills = const [
    SkillNode(
      id: 's1',
      title: 'مجموعه‌ها و الگوها',
      category: 'ریاضی پایه',
      isUnlocked: true,
      isCompleted: true,
      position: Offset(180, 80),
    ),
    SkillNode(
      id: 's2',
      title: 'اتحادهای جبری',
      category: 'جبر',
      isUnlocked: true,
      isCompleted: true,
      dependencies: ['s1'],
      position: Offset(100, 220),
    ),
    SkillNode(
      id: 's3',
      title: 'توان و ریشه‌گیری',
      category: 'محاسبات',
      isUnlocked: true,
      isCompleted: true,
      dependencies: ['s1'],
      position: Offset(260, 220),
    ),
    SkillNode(
      id: 's4',
      title: 'معادلات درجه دوم',
      category: 'جبر پیشرفته',
      isUnlocked: true,
      isCompleted: false,
      dependencies: ['s2'],
      position: Offset(100, 380),
    ),
    SkillNode(
      id: 's5',
      title: 'مثلثات و دایره مثلثاتی',
      category: 'مثلثات',
      isUnlocked: false,
      isCompleted: false,
      dependencies: ['s3'],
      position: Offset(260, 380),
    ),
    SkillNode(
      id: 's6',
      title: 'توابع نمایی و لگاریتمی',
      category: 'توابع',
      isUnlocked: false,
      isCompleted: false,
      dependencies: ['s4', 's5'],
      position: Offset(180, 520),
    ),
  ];

  @override
  void dispose() {
    _transformController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Template(
      pageTitle: 'درخت مهارت‌ها',
      showBackButton: false,
      child: Scaffold(
        backgroundColor:
            isDark ? JahatColors.backgroundDark : JahatColors.background,
        body: Stack(
          children: [
            // Interactive Zoom & Pan Canvas
            InteractiveViewer(
              transformationController: _transformController,
              boundaryMargin: const EdgeInsets.all(200),
              minScale: 0.6,
              maxScale: 2.2,
              child: SizedBox(
                width: 400,
                height: 650,
                child: CustomPaint(
                  painter: _SkillTreeBranchesPainter(
                    skills: _skills,
                    isDark: isDark,
                  ),
                  child: Stack(
                    children: _skills
                        .map((node) => _buildSkillNode(node, isDark))
                        .toList(),
                  ),
                ),
              ),
            ),

            // Floating Controls / Legend
            Positioned(
              top: 16,
              right: 16,
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: isDark ? JahatColors.cardDark : JahatColors.card,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isDark ? JahatColors.borderDark : JahatColors.border,
                  ),
                  boxShadow: const [
                    BoxShadow(color: Colors.black12, blurRadius: 4),
                  ],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.touch_app_outlined,
                        size: 16, color: JahatColors.primary),
                    const SizedBox(width: 6),
                    Text(
                      'امکان زوم و جابه‌جایی صفحه',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11,
                        color: isDark ? Colors.white70 : Colors.black87,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSkillNode(SkillNode node, bool isDark) {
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
      left: node.position.dx - 45,
      top: node.position.dy - 35,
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
                    color: bg.withValues(alpha: 0.3),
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
              constraints: const BoxConstraints(maxWidth: 90),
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

  void _showSkillInfo(SkillNode node) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    node.title,
                    style: const TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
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
              Text(
                'دسته‌بندی: ${node.category}',
                style: const TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 13,
                  color: JahatColors.mutedForeground,
                ),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed:
                      node.isUnlocked ? () => Navigator.pop(context) : null,
                  child: Text(node.isUnlocked
                      ? 'ورود به مبحث'
                      : 'پیش‌نیازها تکمیل نشده است'),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _SkillTreeBranchesPainter extends CustomPainter {
  final List<SkillNode> skills;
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
        final parent =
            skills.firstWhere((s) => s.id == depId, orElse: () => node);
        if (parent != node) {
          final isCompletedLink =
              parent.isCompleted && (node.isCompleted || node.isUnlocked);
          canvas.drawLine(
            Offset(parent.position.dx, parent.position.dy + 20),
            Offset(node.position.dx, node.position.dy - 20),
            isCompletedLink ? activeLinePaint : linePaint,
          );
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant _SkillTreeBranchesPainter oldDelegate) => false;
}
