import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/video/timestamp_comment.dart';

/// Tab view displaying timestamped questions and answers for a video lesson.
class VideoCommentsTab extends StatelessWidget {
  final List<TimestampComment> comments;
  final bool isDark;
  final VoidCallback onAskQuestion;
  final VoidCallback? onOpenPetAgent;
  final ValueChanged<int> onJumpToTimestamp;
  final String Function(int seconds) formatTime;

  const VideoCommentsTab({
    super.key,
    required this.comments,
    required this.isDark,
    required this.onAskQuestion,
    this.onOpenPetAgent,
    required this.onJumpToTimestamp,
    required this.formatTime,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        // Question Action Banner (optimized for mobile screens without overflow)
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          color: JahatColors.primary.withValues(alpha: 0.05),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'پرسش‌های درس (${comments.length})',
                style: const TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                ),
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (onOpenPetAgent != null) ...[
                    OutlinedButton.icon(
                      onPressed: onOpenPetAgent,
                      icon: const Icon(Icons.pets_rounded, size: 15),
                      label: const Text('جهت‌یار'),
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        textStyle: const TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 11,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                  ],
                  ElevatedButton.icon(
                    onPressed: onAskQuestion,
                    icon: const Icon(Icons.add_comment_rounded, size: 15),
                    label: const Text('ثبت پرسش'),
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      textStyle: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),

        // Comments list
        Expanded(
          child: comments.isEmpty
              ? Center(
                  child: Text(
                    'هنوز پرسشی برای این درس ثبت نشده است.',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13,
                      color: isDark
                          ? JahatColors.mutedForegroundDark
                          : JahatColors.mutedForeground,
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                  itemCount: comments.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, index) {
                    final c = comments[index];
                    return Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: isDark ? JahatColors.cardDark : JahatColors.card,
                        borderRadius: BorderRadius.circular(
                          JahatColors.radiusMd,
                        ),
                        border: Border.all(
                          color: isDark
                              ? JahatColors.borderDark
                              : JahatColors.border,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                c.userName,
                                style: const TextStyle(
                                  fontFamily: 'IRANSans',
                                  fontSize: 13,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              // Timestamp badge - tapping seeks video
                              InkWell(
                                borderRadius: BorderRadius.circular(
                                  JahatColors.radiusSm,
                                ),
                                onTap: () =>
                                    onJumpToTimestamp(c.timestampSeconds),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                    vertical: 3,
                                  ),
                                  decoration: BoxDecoration(
                                    color: JahatColors.primary.withValues(
                                      alpha: 0.12,
                                    ),
                                    borderRadius: BorderRadius.circular(
                                      JahatColors.radiusSm,
                                    ),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(
                                        Icons.play_circle_fill_rounded,
                                        size: 13,
                                        color: JahatColors.primary,
                                      ),
                                      const SizedBox(width: 4),
                                      Directionality(
                                        textDirection: TextDirection.ltr,
                                        child: Text(
                                          c.formattedTimestamp,
                                          style: const TextStyle(
                                            fontFamily: 'IRANSans',
                                            fontSize: 11,
                                            fontWeight: FontWeight.bold,
                                            color: JahatColors.primary,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            c.content,
                            style: const TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 13,
                              height: 1.4,
                            ),
                          ),
                          if (c.replyText != null) ...[
                            const SizedBox(height: 8),
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: JahatColors.nodeCompleted.withValues(
                                  alpha: 0.08,
                                ),
                                borderRadius: BorderRadius.circular(
                                  JahatColors.radiusSm,
                                ),
                                border: Border.all(
                                  color: JahatColors.nodeCompleted.withValues(
                                    alpha: 0.3,
                                  ),
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      const Icon(
                                        Icons.verified_rounded,
                                        size: 14,
                                        color: JahatColors.nodeCompleted,
                                      ),
                                      const SizedBox(width: 4),
                                      Text(
                                        'پاسخ استاد${c.repliedByName != null ? ' (${c.repliedByName})' : ''}',
                                        style: const TextStyle(
                                          fontFamily: 'IRANSans',
                                          fontSize: 11,
                                          fontWeight: FontWeight.bold,
                                          color: JahatColors.nodeCompleted,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    c.replyText!,
                                    style: const TextStyle(
                                      fontFamily: 'IRANSans',
                                      fontSize: 12,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

/// Modal bottom sheet to ask a question with a timestamp pinned to the current playback time.
Future<void> showAskQuestionModal({
  required BuildContext context,
  required int currentSeconds,
  required Future<void> Function(String content, int timestamp) onSubmit,
  required String Function(int seconds) formatTime,
}) {
  final textController = TextEditingController();

  return showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (context) {
      return Padding(
        padding: EdgeInsets.only(
          left: 24,
          right: 24,
          top: 24,
          bottom: MediaQuery.of(context).viewInsets.bottom + 24,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.push_pin_rounded, color: JahatColors.primary),
                const SizedBox(width: 8),
                Text(
                  'پرسش در دقیقه ${formatTime(currentSeconds)}',
                  style: const TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            TextField(
              controller: textController,
              maxLines: 4,
              decoration: const InputDecoration(
                hintText: 'سؤال یا ابهام خود در این لحظه از درس را بنویسید...',
              ),
            ),
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: () async {
                  final text = textController.text.trim();
                  if (text.isNotEmpty) {
                    await onSubmit(text, currentSeconds);
                    if (context.mounted) {
                      Navigator.pop(context);
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('پرسش شما با برچسب زمانی ثبت شد.'),
                        ),
                      );
                    }
                  }
                },
                icon: const Icon(Icons.send_rounded),
                label: const Text('ارسال به استاد و پشتیبان'),
              ),
            ),
          ],
        ),
      );
    },
  );
}
