import 'dart:async' show unawaited;

import 'package:jahat/models/course.dart';
import 'package:jahat/models/learning_course_progress.dart';
import 'package:jahat/models/lesson.dart';
import 'package:jahat/models/section.dart';
import 'package:jahat/provider/learn_provider.dart';
import 'package:jahat/utils/toast.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/cached_network_image_view.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A page that displays the details of a course.
class CoursePage extends ConsumerStatefulWidget {
  /// The course to display.
  final Course course;

  /// Creates a [CoursePage].
  const CoursePage({super.key, required this.course});

  @override
  ConsumerState<CoursePage> createState() => _CoursePageState();
}

class _CoursePageState extends ConsumerState<CoursePage> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      ref.read(learnProviderNotifier).loadCourseProgress(widget.course.id);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      body: CustomScrollView(
        slivers: [_buildSliverAppBar(context), _buildCourseContent(context)],
      ),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
      floatingActionButton: _buildFloatingActionButton(context),
    );
  }

  SliverAppBar _buildSliverAppBar(BuildContext context) {
    return SliverAppBar(
      expandedHeight: 250.0,
      backgroundColor: Theme.of(context).colorScheme.primary,
      pinned: true,
      flexibleSpace: FlexibleSpaceBar(
        title: Text(
          widget.course.title,
          style: Theme.of(context).textTheme.titleLarge!
              .copyWith(color: Colors.white),
        ),
        background: CachedNetworkImageView(
          pathSegments: widget.course.imageUrl!.split('/'),
          fit: BoxFit.cover,
          color: Colors.black.withValues(alpha: 0.4),
          colorBlendMode: BlendMode.darken,
          errorWidget: Container(
            color: Theme.of(context).colorScheme.primaryContainer,
            child: Icon(
              Icons.broken_image,
              size: 64,
              color: Theme.of(context).colorScheme.onPrimaryContainer,
            ),
          ),
        ),
      ),
    );
  }

  SliverList _buildCourseContent(BuildContext context) {
    final learnState = ref.watch(learnProviderNotifier);
    final progress = learnState.courseProgress(widget.course.id);
    final isEnrolled =
        progress?.enrollmentStatus == 'active' ||
        progress?.enrollmentStatus == 'completed';
    final isProgressLoading = learnState.isCourseProgressLoading(
      widget.course.id,
    );
    final isProgressActive = progress != null
        ? progress.completedLessons > 0 || progress.completionPercent > 0
        : false;

    return SliverList(
      delegate: SliverChildListDelegate([
        Padding(
          padding: const EdgeInsets.all(20.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (isEnrolled && isProgressActive)
                _buildCourseProgressCard(context, progress, isProgressLoading),
              const SizedBox(height: 24),
              _buildCourseInfo(context),
              const SizedBox(height: 24),
              _buildSectionTitle(context, 'درباره این دوره'),
              const SizedBox(height: 8),
              Text(
                widget.course.longDescription ??
                    widget.course.description ??
                    'توضیحات در دسترس نیست',
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 24),
              // ListView.builder(
              //   shrinkWrap: true,
              //   physics: const NeverScrollableScrollPhysics(),
              //   itemCount: widget.course.lessons.length,
              //   itemBuilder: (_, index) {
              //     final lesson = widget.course.lessons[index];
              //     final status = learnState.lessonStatus(lesson.id);

              //     return LessonCard(
              //       lesson: lesson,
              //       status: status,
              //       isEnrolled: isEnrolled,
              //       onStart: () => _handleStartLesson(lesson.id),
              //       onComplete: () => _handleCompleteLesson(lesson.id),
              //     );
              //   },
              // ),
              _buildSectionTitle(context, 'مدرس دوره'),
              const SizedBox(height: 12),
              _buildInstructorCard(context),
              const SizedBox(height: 12),
              _buildSectionsCard(context),
              const SizedBox(height: 80), // Space for FAB
            ],
          ),
        ),
      ]),
    );
  }

  Widget _buildCourseInfo(BuildContext context) {
    return Wrap(
      spacing: 8.0,
      runSpacing: 8.0,
      alignment: WrapAlignment.spaceBetween,
      children: [
        _buildInfoChip(
          context,
          Icons.timer_outlined,
          widget.course.getDurationOfCourse(),
        ),
        _buildInfoChip(context, Icons.bar_chart_outlined, widget.course.level),
        _buildInfoChip(context, Icons.category_outlined, widget.course.type),
      ],
    );
  }

  Widget _buildInfoChip(BuildContext context, IconData icon, String label) {
    return Chip(
      avatar: Icon(
        icon,
        size: 18,
        color: Theme.of(context).colorScheme.primary,
      ),
      label: Text(
        label,
        style: Theme.of(context).textTheme.bodyMedium!
            .copyWith(color: Theme.of(context).colorScheme.onSurface),
      ),
      backgroundColor: Theme.of(context).colorScheme.primaryContainer,
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
    );
  }

  Widget _buildSectionTitle(BuildContext context, String title) {
    return Text(title, style: Theme.of(context).textTheme.titleLarge);
  }

  Widget _buildInstructorCard(BuildContext context) {
    return Card(
      elevation: 0,
      color: Theme.of(context).colorScheme.primaryContainer,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Row(
          children: [
            if (widget.course.instructor.avatarUrl != null &&
                widget.course.instructor.avatarUrl!.isNotEmpty)
              CachedNetworkImageView(
                pathSegments: widget.course.instructor.avatarUrl!.split('/'),
                width: 60,
                height: 60,
              ),
            // CircleAvatar(
            //   radius: 30,
            //   backgroundImage: widget.course.instructor.avatarUrl != null &&
            //           widget.course.instructor.avatarUrl!.isNotEmpty
            //       ? NetworkImage(widget.course.instructor.avatarUrl!)
            //       : null,
            //   child: (widget.course.instructor.avatarUrl == null ||
            //           widget.course.instructor.avatarUrl!.isEmpty)
            //       ? const Icon(Icons.person)
            //       : null,
            // ),
            const SizedBox(width: 16),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  widget.course.instructor.name,
                  style: Theme.of(context).textTheme.titleMedium,
                ), // titleMedium
                if (widget.course.instructor.title != null)
                  Text(
                    widget.course.instructor.title!,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ), // bodyMedium
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionsCard(BuildContext context) {
    return FutureBuilder<List<CourseSectionModel>>(
      future: ref
          .read(learnProviderNotifier)
          .fetchCourseSections(widget.course.id),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return _SectionsLoadingCard();
        }

        if (snapshot.hasError) {
          return _SectionsErrorCard(
            message: snapshot.error.toString(),
            onRetry: () => setState(() {}),
          );
        }

        final sections = snapshot.data ?? [];

        if (sections.isEmpty) {
          return const _SectionsEmptyCard();
        }

        return _SectionsCardContent(sections: sections);
      },
    );
  }

  Widget _buildFloatingActionButton(BuildContext context) {
    final provider = ref.watch(learnProviderNotifier);
    final flowState = provider.enrollFlowState(widget.course.id);
    final failure = provider.enrollFailure(widget.course.id);

    if (flowState == EnrollFlowState.failure && failure != null) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                failure.message,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 8),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  FilledButton(
                    onPressed: () async {
                      final success = await ref
                          .read(learnProviderNotifier)
                          .retryEnroll(widget.course.id);
                      if (!context.mounted) {
                        return;
                      }
                      if (success) {
                        Navigator.of(context).pop();
                        await AppNotifier.showToastFancy(
                          context,
                          message: 'پرداخت و ثبت نام با موفقیت انجام شد',
                          type: NoticeType.success,
                        );
                      }
                    },
                    child: const Text('تلاش مجدد'),
                  ),
                  const SizedBox(width: 8),
                  OutlinedButton(
                    onPressed: () {
                      ref
                          .read(learnProviderNotifier)
                          .cancelEnroll(widget.course.id);
                    },
                    child: const Text('انصراف'),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
    }

    final isBusy = provider.isEnrolling(widget.course.id);
    final label = switch (flowState) {
      EnrollFlowState.creatingOrder => 'در حال ایجاد سفارش...',
      EnrollFlowState.paying => 'در حال پردازش پرداخت...',
      EnrollFlowState.success => 'ثبت نام انجام شد',
      _ => 'شروع یادگیری',
    };

    return FloatingActionButton.extended(
      onPressed: isBusy
          ? null
          : () async {
              unawaited(HapticFeedback.lightImpact());
              final success = await ref
                  .read(learnProviderNotifier)
                  .enrollInCourse(widget.course.id);
              if (!context.mounted) {
                return;
              }
              if (success) {
                Navigator.of(context).pop();
                await AppNotifier.showToastFancy(
                  context,
                  message: 'شما با موفقیت در دوره ثبت نام کردید',
                  type: NoticeType.success,
                );
              }
            },
      label: Text(
        label,
        style: const TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w500,
          color: Colors.white,
          fontFamily: 'IRANSans',
          letterSpacing: 0.1,
        ),
      ), // labelLarge
      icon: isBusy
          ? const SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
              ),
            )
          : const Icon(
              Icons.play_arrow_rounded,
              color: Colors.white,
            ), // onPrimary
      backgroundColor: Theme.of(context).colorScheme.primary,
    );
  }

  Widget _buildCourseProgressCard(
    BuildContext context,
    LearningCourseProgress? progress,
    bool isLoading,
  ) {
    if (isLoading) {
      return Card(
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        child: Padding(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: const [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  JahatSkeleton(width: 120, height: 16),
                  JahatSkeleton.pill(width: 48, height: 20),
                ],
              ),
              SizedBox(height: 12),
              JahatSkeleton(width: double.infinity, height: 8),
            ],
          ),
        ),
      );
    }

    if (progress == null) {
      return Card(
        elevation: 0,
        color: Theme.of(context).colorScheme.surfaceContainerHighest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        child: const Padding(
          padding: EdgeInsets.all(16.0),
          child: Text('Progress data unavailable.'),
        ),
      );
    }

    final completion =
        progress.completionPercent.clamp(0, 100).toDouble() / 100.0;
    final statusText = _mapEnrollmentStatus(progress.enrollmentStatus);

    return Card(
      elevation: 0,
      color: Theme.of(context).colorScheme.primaryContainer,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Course progress',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 8),
            Text(statusText, style: Theme.of(context).textTheme.bodyMedium),
            const SizedBox(height: 8),
            Text(
              '${progress.completedLessons}/${progress.totalLessons} lessons',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: completion,
                minHeight: 6,
                backgroundColor: Theme.of(context).colorScheme.surface,
                valueColor: AlwaysStoppedAnimation<Color>(
                  Theme.of(context).colorScheme.primary,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              '${progress.completionPercent}%',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
          ],
        ),
      ),
    );
  }

  String _mapEnrollmentStatus(String status) {
    switch (status) {
      case 'active':
        return 'Active';
      case 'completed':
        return 'Completed';
      case 'not_enrolled':
      default:
        return 'Not enrolled';
    }
  }

  // ignore: unused_element
  Future<void> _handleStartLesson(int lessonId) async {
    final success = await ref
        .read(learnProviderNotifier)
        .startLesson(lessonId, courseId: widget.course.id);
    if (!mounted) {
      return;
    }
    await AppNotifier.showToastFancy(
      context,
      message: success ? 'Lesson started.' : 'Failed to start lesson.',
      type: success ? NoticeType.success : NoticeType.error,
    );
  }

  // ignore: unused_element
  Future<void> _handleCompleteLesson(int lessonId) async {
    final input = await _showCompleteLessonDialog(context);
    if (input == null) {
      return;
    }
    final success = await ref
        .read(learnProviderNotifier)
        .completeLesson(
          lessonId,
          courseId: widget.course.id,
          timeSpentSeconds: input.timeSpentSeconds,
          confidence: input.confidence,
        );
    if (!mounted) {
      return;
    }
    await AppNotifier.showToastFancy(
      context,
      message: success ? 'Lesson completed.' : 'Failed to complete lesson.',
      type: success ? NoticeType.success : NoticeType.error,
    );
  }

  Future<_LessonCompleteInput?> _showCompleteLessonDialog(
    BuildContext context,
  ) async {
    final timeController = TextEditingController();
    int? confidence;

    final result = await showDialog<_LessonCompleteInput?>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          title: const Text('Complete lesson'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: timeController,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Time spent (seconds)',
                ),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<int>(
                initialValue: confidence,
                decoration: const InputDecoration(
                  labelText: 'Confidence (1-5)',
                ),
                items: List.generate(5, (i) {
                  final value = i + 1;
                  return DropdownMenuItem(
                    value: value,
                    child: Text(value.toString()),
                  );
                }),
                onChanged: (value) {
                  confidence = value;
                },
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(null),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () {
                final timeValue = int.tryParse(timeController.text.trim());
                Navigator.of(dialogContext).pop(
                  _LessonCompleteInput(
                    timeSpentSeconds: timeValue,
                    confidence: confidence,
                  ),
                );
              },
              child: const Text('Confirm'),
            ),
          ],
        );
      },
    );

    timeController.dispose();
    return result;
  }
}

/// A card that displays information about a lesson.
class LessonCard extends StatelessWidget {
  /// The lesson to display.
  final Lesson lesson;
  final LessonProgressStatus status;
  final bool isEnrolled;
  final VoidCallback onStart;
  final VoidCallback onComplete;

  /// Creates a [LessonCard].
  const LessonCard({
    super.key,
    required this.lesson,
    required this.status,
    required this.isEnrolled,
    required this.onStart,
    required this.onComplete,
  });

  @override
  Widget build(BuildContext context) {
    final canStart = isEnrolled && status == LessonProgressStatus.notStarted;
    final canComplete = isEnrolled && status == LessonProgressStatus.inProgress;
    final isCompleted = status == LessonProgressStatus.completed;

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Theme.of(context).colorScheme.outlineVariant),
      ),
      margin: const EdgeInsets.symmetric(vertical: 6),
      child: InkWell(
        onTap: () {
          // Handle lesson tap
        },
        child: Column(
          children: [
            ListTile(
              leading: Icon(
                Icons.play_circle_fill_rounded,
                color: isCompleted
                    ? Theme.of(context).colorScheme.primary
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
              title: Text(
                lesson.title,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              trailing: Text(
                lesson.duration ?? '',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
            // You can add more details here if needed, e.g., description
            if (lesson.description != null && lesson.description!.isNotEmpty)
              Padding(
                padding: const EdgeInsets.all(16.0),
                child: Text(
                  lesson.description!,
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
              ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  if (isCompleted)
                    Text(
                      'Completed',
                      style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    )
                  else ...[
                    TextButton(
                      onPressed: canStart ? onStart : null,
                      child: const Text('Start'),
                    ),
                    const SizedBox(width: 8),
                    FilledButton(
                      onPressed: canComplete ? onComplete : null,
                      child: const Text('Complete'),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LessonCompleteInput {
  final int? timeSpentSeconds;
  final int? confidence;

  const _LessonCompleteInput({this.timeSpentSeconds, this.confidence});
}

class _SectionsCardContent extends StatelessWidget {
  final List<CourseSectionModel> sections;

  const _SectionsCardContent({required this.sections});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    final totalLessons = sections.fold<int>(
      0,
      (sum, section) => sum + section.lessons.length,
    );

    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.menu_book_rounded, color: theme.colorScheme.primary),
                const SizedBox(width: 8),
                Text(
                  'سرفصل ها',
                  style: theme.textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const Spacer(),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: theme.colorScheme.primary.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    '$totalLessons',
                    style: theme.textTheme.labelMedium?.copyWith(
                      color: theme.colorScheme.primary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            ...sections.asMap().entries.map((entry) {
              final index = entry.key;
              final section = entry.value;

              return _SectionTile(index: index + 1, section: section);
            }),
          ],
        ),
      ),
    );
  }
}

class _SectionTile extends StatelessWidget {
  final int index;
  final CourseSectionModel section;

  const _SectionTile({required this.index, required this.section});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        border: Border.all(color: theme.dividerColor.withValues(alpha: 0.2)),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Theme(
        data: theme.copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          childrenPadding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
          title: Text(
            'فصل $index: ${section.title}',
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          subtitle: Text(
            'تعداد درس: ${section.lessons.length}',
            style: theme.textTheme.bodySmall,
          ),
          children: section.lessons.isEmpty
              ? [
                  Padding(
                    padding: const EdgeInsets.all(12),
                    child: Text(
                      'هیچ درسی در این فصل موجود نمی باشد.',
                      style: theme.textTheme.bodyMedium,
                    ),
                  ),
                ]
              : section.lessons
                    .asMap()
                    .entries
                    .map(
                      (entry) => _LessonTile(
                        lessonIndex: entry.key + 1,
                        lesson: entry.value,
                      ),
                    )
                    .toList(),
        ),
      ),
    );
  }
}

class _LessonTile extends StatelessWidget {
  final int lessonIndex;
  final Lesson lesson;

  const _LessonTile({required this.lessonIndex, required this.lesson});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    final hasVideo = lesson.type == CourseLessonType.video;
    final hasThumb = (lesson.thumbnailUrl ?? '').trim().isNotEmpty;
    final duration = (lesson.duration ?? '').trim().isEmpty
        ? '—'
        : lesson.duration!;

    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest.withValues(
          alpha: 0.35,
        ),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Thumbnail / icon
          if (hasThumb || hasVideo)
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Container(
                width: double.infinity,
                height: 200,
                color: theme.colorScheme.primary.withValues(alpha: 0.08),
                child: hasThumb
                    ? Image.network(
                        lesson.thumbnailUrl!,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => Icon(
                          Icons.play_circle_fill_rounded,
                          color: theme.colorScheme.primary,
                          size: 48,
                        ),
                      )
                    : Icon(
                        hasVideo
                            ? Icons.play_circle_fill_rounded
                            : Icons.article_rounded,
                        color: theme.colorScheme.primary,
                        size: 48,
                      ),
              ),
            ),
          const SizedBox(width: 12),

          // Content
          // Expanded(
          // child:
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 10,
            children: [
              if ((lesson.title).trim().isNotEmpty)
                Text(
                  'عنوان قسمت: ${lesson.title}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.bodyMedium,
                ),
              if ((lesson.description ?? '').trim().isNotEmpty)
                Text(
                  lesson.description!,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.textTheme.bodySmall?.color?.withValues(
                      alpha: 0.8,
                    ),
                  ),
                ),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (duration.isEmpty)
                    _MetaChip(icon: Icons.schedule_rounded, label: duration),
                  _MetaChip(
                    icon: lesson.type.icon,
                    label: lesson.type.displayName,
                  ),
                  if (lesson.isCompleted)
                    const _StatusChip(label: 'Completed', color: Colors.green),
                ],
              ),
            ],
          ),
          // ),
        ],
      ),
    );
  }
}

class _MetaChip extends StatelessWidget {
  final IconData icon;
  final String label;

  const _MetaChip({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color: theme.colorScheme.primary.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: theme.colorScheme.primary),
          const SizedBox(width: 6),
          Text(
            label,
            style: theme.textTheme.labelMedium?.copyWith(
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  final String label;
  final Color color;

  const _StatusChip({required this.label, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontWeight: FontWeight.w700,
          fontSize: 12,
        ),
      ),
    );
  }
}

class _SectionsErrorCard extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;

  const _SectionsErrorCard({required this.message, required this.onRetry});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            Icon(
              Icons.error_outline_rounded,
              color: theme.colorScheme.error,
              size: 36,
            ),
            const SizedBox(height: 12),
            Text(
              'خطا در بارگذاری سرفصل ها',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              message,
              textAlign: TextAlign.center,
              style: theme.textTheme.bodySmall,
            ),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh_rounded),
              label: const Text('تلاش مجدد'),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionsEmptyCard extends StatelessWidget {
  const _SectionsEmptyCard();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      child: SizedBox(
        height: 180,
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.menu_book_outlined,
                size: 40,
                color: theme.colorScheme.primary,
              ),
              const SizedBox(height: 12),
              Text(
                'هیچ سرفصلی موجود نمی باشد.',
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SectionsLoadingCard extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          children: List.generate(
            3,
            (i) => Padding(
              padding: EdgeInsets.only(bottom: i < 2 ? 14.0 : 0.0),
              child: Row(
                children: const [
                  JahatSkeleton(
                    width: 38,
                    height: 38,
                    borderRadius: BorderRadius.all(Radius.circular(10)),
                  ),
                  SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        JahatSkeleton(width: 140, height: 14),
                        SizedBox(height: 6),
                        JahatSkeleton(width: 90, height: 10),
                      ],
                    ),
                  ),
                  JahatSkeleton.circle(size: 20),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
