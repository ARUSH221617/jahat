import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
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

/// Modal bottom sheet to ask a question with a timestamp pinned to the current playback time (iOS styled).
Future<void> showAskQuestionModal({
  required BuildContext context,
  required int currentSeconds,
  required Future<void> Function(String content, int timestamp) onSubmit,
  required String Function(int seconds) formatTime,
}) {
  final textController = TextEditingController();
  final isDark = Theme.of(context).brightness == Brightness.dark;

  return showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: Colors.black.withValues(alpha: 0.5),
    elevation: 0,
    builder: (modalContext) {
      return SafeArea(
        child: Directionality(
          textDirection: TextDirection.rtl,
          child: Container(
            decoration: BoxDecoration(
              color: isDark ? const Color(0xFF1E293B) : Colors.white,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(28),
              ),
              border: Border(
                top: BorderSide(
                  color: isDark
                      ? Colors.white.withValues(alpha: 0.1)
                      : Colors.black.withValues(alpha: 0.08),
                  width: 1,
                ),
              ),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.3),
                  blurRadius: 24,
                  offset: const Offset(0, -4),
                ),
              ],
            ),
            padding: EdgeInsets.only(
              left: 20,
              right: 20,
              bottom: MediaQuery.of(modalContext).viewInsets.bottom + 24,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // iOS Grabber / Drag handle
                Center(
                  child: Container(
                    width: 36,
                    height: 5,
                    margin: const EdgeInsets.only(top: 10, bottom: 14),
                    decoration: BoxDecoration(
                      color: isDark ? Colors.white24 : Colors.black26,
                      borderRadius: BorderRadius.circular(2.5),
                    ),
                  ),
                ),
                // iOS Header
                Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: JahatColors.primary.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.help_outline_rounded,
                        color: JahatColors.primary,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'طرح پرسش در این لحظه',
                            style: TextStyle(
                              fontFamily: 'IRANYekan',
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                              color: isDark
                                  ? Colors.white
                                  : const Color(0xFF0F172A),
                            ),
                          ),
                          const SizedBox(height: 2),
                          Row(
                            children: [
                              Text(
                                'ثبت پرسش در دقیقه ',
                                style: TextStyle(
                                  fontFamily: 'IRANSans',
                                  fontSize: 12,
                                  color: isDark
                                      ? const Color(0xFF94A3B8)
                                      : const Color(0xFF64748B),
                                ),
                              ),
                              Directionality(
                                textDirection: TextDirection.ltr,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 6,
                                    vertical: 1.5,
                                  ),
                                  decoration: BoxDecoration(
                                    color: JahatColors.primary.withValues(
                                      alpha: 0.15,
                                    ),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    formatTime(currentSeconds),
                                    style: const TextStyle(
                                      fontFamily: 'IRANSans',
                                      fontSize: 11,
                                      fontWeight: FontWeight.bold,
                                      color: JahatColors.primary,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    Container(
                      width: 30,
                      height: 30,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: isDark
                            ? Colors.white.withValues(alpha: 0.08)
                            : Colors.black.withValues(alpha: 0.05),
                      ),
                      child: IconButton(
                        padding: EdgeInsets.zero,
                        icon: Icon(
                          Icons.close_rounded,
                          size: 18,
                          color: isDark ? Colors.white70 : Colors.black54,
                        ),
                        onPressed: () => Navigator.of(modalContext).pop(),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                // iOS Textarea Input (fills entire box seamlessly)
                TextField(
                  controller: textController,
                  maxLines: 4,
                  autofocus: true,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 14,
                    color: isDark ? Colors.white : const Color(0xFF0F172A),
                  ),
                  decoration: InputDecoration(
                    hintText:
                        'سؤال یا ابهام خود در این لحظه از درس را بنویسید...',
                    hintStyle: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13,
                      color: isDark
                          ? const Color(0xFF64748B)
                          : const Color(0xFF94A3B8),
                    ),
                    filled: true,
                    fillColor: isDark
                        ? const Color(0xFF0F172A)
                        : const Color(0xFFF8FAFC),
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 14,
                    ),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(18),
                      borderSide: BorderSide(
                        color: isDark
                            ? Colors.white.withValues(alpha: 0.08)
                            : Colors.black.withValues(alpha: 0.06),
                      ),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(18),
                      borderSide: BorderSide(
                        color: isDark
                            ? Colors.white.withValues(alpha: 0.08)
                            : Colors.black.withValues(alpha: 0.06),
                      ),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(18),
                      borderSide: const BorderSide(
                        color: JahatColors.primary,
                        width: 1.5,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                // iOS Action Button
                SizedBox(
                  height: 48,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: JahatColors.primary,
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    onPressed: () async {
                      final text = textController.text.trim();
                      if (text.isNotEmpty) {
                        await HapticFeedback.lightImpact();
                        await onSubmit(text, currentSeconds);
                        if (modalContext.mounted) {
                          Navigator.of(modalContext).pop();
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('پرسش شما با برچسب زمانی ثبت شد.'),
                            ),
                          );
                        }
                      }
                    },
                    icon: const Icon(Icons.send_rounded, size: 18),
                    label: const Text(
                      'ارسال به استاد و پشتیبان',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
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
