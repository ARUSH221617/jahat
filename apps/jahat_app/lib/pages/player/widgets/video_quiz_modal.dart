import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/video/in_video_quiz.dart';

/// Shows an interactive in-video quiz modal bottom sheet.
Future<void> showVideoQuizModal({
  required BuildContext context,
  required InVideoQuiz quiz,
  required Future<InVideoQuizResult?> Function(int selectedOption)
  onAnswerSubmitted,
  required VoidCallback onPlaybackResume,
}) {
  return showModalBottomSheet(
    context: context,
    isDismissible: false,
    enableDrag: false,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (context) {
      int? selectedOption;
      bool? isCorrectResult;
      int awardedXp = 0;

      return StatefulBuilder(
        builder: (context, setModalState) {
          return Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: const [
                        Icon(
                          Icons.bolt_rounded,
                          color: JahatColors.accent,
                          size: 24,
                        ),
                        SizedBox(width: 6),
                        Text(
                          'آزمونک تمرکز داخل ویدیو',
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: JahatColors.accent.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        '+${quiz.xpReward} XP',
                        style: const TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: JahatColors.accent,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Text(
                  quiz.questionText,
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 18),

                // Option tiles
                for (int i = 0; i < quiz.options.length; i++) ...[
                  Material(
                    color: Colors.transparent,
                    child: InkWell(
                      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
                      onTap: isCorrectResult != null
                          ? null
                          : () {
                              HapticFeedback.mediumImpact();
                              setModalState(() => selectedOption = i);
                            },
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 12,
                        ),
                        decoration: BoxDecoration(
                          color: selectedOption == i
                              ? JahatColors.primary.withValues(alpha: 0.1)
                              : null,
                          borderRadius: BorderRadius.circular(
                            JahatColors.radiusMd,
                          ),
                          border: Border.all(
                            color: selectedOption == i
                                ? JahatColors.primary
                                : JahatColors.border,
                            width: 1.5,
                          ),
                        ),
                        child: Row(
                          children: [
                            Text(
                              '${i + 1}. ',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            Expanded(
                              child: Text(
                                quiz.options[i],
                                style: const TextStyle(
                                  fontFamily: 'IRANSans',
                                  fontSize: 14,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],

                // Animated feedback banner with XP
                if (isCorrectResult != null) ...[
                  const SizedBox(height: 8),
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 300),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: isCorrectResult!
                          ? JahatColors.nodeCompleted.withValues(alpha: 0.15)
                          : JahatColors.destructive.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(JahatColors.radiusMd),
                      border: Border.all(
                        color: isCorrectResult!
                            ? JahatColors.nodeCompleted
                            : JahatColors.destructive,
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          isCorrectResult!
                              ? Icons.check_circle_rounded
                              : Icons.cancel_rounded,
                          color: isCorrectResult!
                              ? JahatColors.nodeCompleted
                              : JahatColors.destructive,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            isCorrectResult!
                                ? 'آفرین! پاسخ شما کاملاً درست بود (+$awardedXp XP)'
                                : 'پاسخ نادرست بود. ویدیو را با دقت ادامه دهید.',
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 13,
                              fontWeight: FontWeight.bold,
                              color: isCorrectResult!
                                  ? JahatColors.nodeCompleted
                                  : JahatColors.destructive,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],

                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: selectedOption == null || isCorrectResult != null
                        ? null
                        : () async {
                            final result = await onAnswerSubmitted(
                              selectedOption!,
                            );
                            if (result != null) {
                              setModalState(() {
                                isCorrectResult = result.isCorrect;
                                awardedXp = result.awardedXp;
                              });
                            }

                            // Auto-resume playback after animated visual feedback
                            await Future.delayed(
                              const Duration(milliseconds: 1200),
                            );
                            if (context.mounted) {
                              Navigator.pop(context);
                              onPlaybackResume();
                            }
                          },
                    child: Text(
                      isCorrectResult == null ? 'ثبت پاسخ' : 'در حال ادامه...',
                    ),
                  ),
                ),
              ],
            ),
          );
        },
      );
    },
  );
}
