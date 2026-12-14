import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/video/video_chapter.dart';

/// Horizontal scrolling chapter pills for quick scrubbing in interactive player.
class VideoChapterScrubber extends StatelessWidget {
  final List<VideoChapter> chapters;
  final VideoChapter? currentChapter;
  final int currentSeconds;
  final ValueChanged<VideoChapter> onChapterTap;
  final String Function(int seconds) formatTime;

  const VideoChapterScrubber({
    super.key,
    required this.chapters,
    required this.currentChapter,
    required this.currentSeconds,
    required this.onChapterTap,
    required this.formatTime,
  });

  @override
  Widget build(BuildContext context) {
    if (chapters.isEmpty) return const SizedBox.shrink();

    return Container(
      height: 48,
      color: const Color(0xFF1E293B),
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        scrollDirection: Axis.horizontal,
        itemCount: chapters.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (context, index) {
          final chapter = chapters[index];
          final isCurrent =
              currentChapter?.id == chapter.id ||
              (currentSeconds >= chapter.startSeconds &&
                  currentSeconds <= chapter.endSeconds);
          final isCompleted = currentSeconds > chapter.endSeconds;

          return InkWell(
            borderRadius: BorderRadius.circular(JahatColors.radiusPill),
            onTap: () => onChapterTap(chapter),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              decoration: BoxDecoration(
                color: isCurrent
                    ? JahatColors.primary
                    : (isCompleted
                          ? JahatColors.primary.withValues(alpha: 0.2)
                          : Colors.white10),
                borderRadius: BorderRadius.circular(JahatColors.radiusPill),
                border: Border.all(
                  color: isCurrent ? JahatColors.accent : Colors.transparent,
                  width: 1.2,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    isCompleted
                        ? Icons.check_circle_rounded
                        : (isCurrent
                              ? Icons.play_arrow_rounded
                              : Icons.circle_outlined),
                    size: 14,
                    color: isCurrent ? Colors.white : Colors.white70,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    chapter.title,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12,
                      fontWeight: isCurrent ? FontWeight.bold : FontWeight.w500,
                      color: isCurrent ? Colors.white : Colors.white70,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      formatTime(chapter.startSeconds),
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 10,
                        color: isCurrent ? Colors.white70 : Colors.white38,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Vertical full list view of video chapters with progress indicator.
class VideoChaptersListView extends StatelessWidget {
  final List<VideoChapter> chapters;
  final int currentSeconds;
  final bool isDark;
  final ValueChanged<VideoChapter> onChapterTap;
  final String Function(int seconds) formatTime;

  const VideoChaptersListView({
    super.key,
    required this.chapters,
    required this.currentSeconds,
    required this.isDark,
    required this.onChapterTap,
    required this.formatTime,
  });

  @override
  Widget build(BuildContext context) {
    if (chapters.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                Icons.video_library_outlined,
                size: 48,
                color: isDark ? Colors.white38 : Colors.black38,
              ),
              const SizedBox(height: 12),
              Text(
                'سرفصلی برای این ویدیو ثبت نشده است.',
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 13,
                  color: isDark
                      ? JahatColors.mutedForegroundDark
                      : JahatColors.mutedForeground,
                ),
              ),
            ],
          ),
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      itemCount: chapters.length,
      separatorBuilder: (_, _) => const SizedBox(height: 8),
      itemBuilder: (context, index) {
        final chapter = chapters[index];
        final isActive =
            currentSeconds >= chapter.startSeconds &&
            currentSeconds <= chapter.endSeconds;

        return Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(JahatColors.radiusMd),
            onTap: () => onChapterTap(chapter),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: isActive
                    ? JahatColors.primary.withValues(alpha: 0.1)
                    : (isDark ? JahatColors.cardDark : JahatColors.card),
                borderRadius: BorderRadius.circular(JahatColors.radiusMd),
                border: Border.all(
                  color: isActive
                      ? JahatColors.primary
                      : (isDark ? JahatColors.borderDark : JahatColors.border),
                  width: isActive ? 1.5 : 1.0,
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: isActive
                          ? JahatColors.primary
                          : (isDark ? Colors.white10 : Colors.black12),
                      shape: BoxShape.circle,
                    ),
                    child: Center(
                      child: Text(
                        '${index + 1}',
                        style: TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          color: isActive ? Colors.white : null,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                chapter.title,
                                style: TextStyle(
                                  fontFamily: 'IRANSans',
                                  fontSize: 14,
                                  fontWeight: isActive
                                      ? FontWeight.bold
                                      : FontWeight.w500,
                                  color: isActive ? JahatColors.primary : null,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            if (!chapter.allowSkip) ...[
                              const SizedBox(width: 6),
                              const Icon(
                                Icons.lock_rounded,
                                size: 14,
                                color: JahatColors.accent,
                              ),
                            ],
                          ],
                        ),
                        if (chapter.description != null) ...[
                          const SizedBox(height: 2),
                          Text(
                            chapter.description!,
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 12,
                              color: isDark
                                  ? JahatColors.mutedForegroundDark
                                  : JahatColors.mutedForeground,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      formatTime(chapter.startSeconds),
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        color: isActive
                            ? JahatColors.primary
                            : JahatColors.mutedForeground,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
