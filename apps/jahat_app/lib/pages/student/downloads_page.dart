import 'dart:async' show unawaited;

import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/provider/offline_media_provider.dart';
import 'package:jahat/widgets/duo_3d_action_button.dart';
import 'package:jahat/widgets/gamification/arcade_surface.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

/// Downloads management screen for managing offline encrypted HLS lessons,
/// styled under `JahatMood.study` with tactile cards and high-contrast actions.
class DownloadsPage extends ConsumerWidget {
  const DownloadsPage({super.key});

  String _formatBytes(int bytes) {
    if (bytes <= 0) return '۰ مگابایت';
    final mb = bytes / (1024 * 1024);
    if (mb < 1000) {
      return '${mb.toStringAsFixed(1)} مگابایت';
    }
    final gb = mb / 1024;
    return '${gb.toStringAsFixed(2)} گیگابایت';
  }

  String _formatDuration(int seconds) {
    final minutes = seconds ~/ 60;
    if (minutes <= 0) return '$seconds ثانیه';
    return '$minutes دقیقه';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final offlineState = ref.watch(offlineMediaProvider);
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return MoodScope(
      mood: JahatMood.study,
      child: Template(
        pageTitle: 'دانلودها و پخش آفلاین',
        showBackButton: true,
        backgroundColor: ArcadeTokens.canvasBase(JahatMood.study, isDark),
        child: Stack(
          children: [
            Positioned.fill(
              child: JahatMoodBackdrop(mood: JahatMood.study, isDark: isDark),
            ),
            RefreshIndicator(
              onRefresh: () =>
                  ref.read(offlineMediaProvider.notifier).refreshDownloads(),
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(
                  parent: BouncingScrollPhysics(),
                ),
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
                children: [
                  _buildStorageCard(context, offlineState, isDark),
                  const SizedBox(height: 20),

                  // Header Section
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'ویدیوهای دانلود شده (${fa(offlineState.items.length)})',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 15.5,
                          fontWeight: FontWeight.w800,
                          color: isDark
                              ? JahatColors.foregroundDark
                              : JahatColors.foreground,
                        ),
                      ),
                      if (offlineState.items.isNotEmpty)
                        TextButton.icon(
                          style: TextButton.styleFrom(
                            foregroundColor: JahatColors.destructive,
                          ),
                          icon: const Icon(
                            Icons.delete_sweep_rounded,
                            size: 18,
                          ),
                          label: const Text(
                            'حذف همه',
                            style: TextStyle(
                              fontFamily: 'IRANYekan',
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          onPressed: () => _confirmClearAll(
                            context,
                            ref,
                            offlineState.items,
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 12),

                  if (offlineState.isLoading)
                    const LoadingState.list(itemCount: 4, itemHeight: 88)
                  else if (offlineState.items.isEmpty)
                    _buildEmptyState(context, isDark)
                  else
                    ...offlineState.items.map(
                      (item) => Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: _buildDownloadCard(context, ref, item, isDark),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStorageCard(
    BuildContext context,
    OfflineMediaState state,
    bool isDark,
  ) {
    final formattedUsage = _formatBytes(state.totalStorageBytes);

    return SanctuaryTactileCard(
      isDark: isDark,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: JahatColors.gems.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: JahatColors.gems.withValues(alpha: 0.38),
                    width: 1.5,
                  ),
                ),
                child: const Icon(
                  Icons.sd_storage_rounded,
                  color: JahatColors.gems,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'فضای اشغال‌شده توسط دروس آفلاین',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11.5,
                        color: isDark
                            ? JahatColors.mutedForegroundDark
                            : JahatColors.mutedForeground,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      formattedUsage,
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                        color: isDark
                            ? JahatColors.foregroundDark
                            : JahatColors.foreground,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ArcadeSunkenWell(
            isDark: isDark,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            child: const Row(
              children: [
                Icon(
                  Icons.shield_rounded,
                  size: 16,
                  color: JahatColors.nodeCompleted,
                ),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'تمام ویدیوها به صورت رمزنگاری‌شده با استاندارد AES-128 ذخیره شده‌اند و فقط در اپلیکیشن جهت قابل پخش می‌باشند.',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 11,
                      color: Color(0xFF64748B),
                      height: 1.45,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDownloadCard(
    BuildContext context,
    WidgetRef ref,
    OfflineMediaModel item,
    bool isDark,
  ) {
    final isExpired = item.isExpired;
    final isCompleted = item.status == OfflineMediaStatus.completed;
    final statusColor = isExpired
        ? JahatColors.streakFlame
        : isCompleted
        ? JahatColors.nodeCompleted
        : JahatColors.gems;

    return SanctuaryTactileCard(
      isDark: isDark,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(13),
                  border: Border.all(
                    color: statusColor.withValues(alpha: 0.35),
                    width: 1.5,
                  ),
                ),
                child: Icon(
                  isExpired
                      ? Icons.warning_amber_rounded
                      : isCompleted
                      ? Icons.play_arrow_rounded
                      : Icons.downloading_rounded,
                  color: statusColor,
                  size: 26,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.lessonTitle,
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: isDark
                            ? JahatColors.foregroundDark
                            : JahatColors.foreground,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 3),
                    Text(
                      item.courseTitle,
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        color: isDark
                            ? JahatColors.mutedForegroundDark
                            : JahatColors.mutedForeground,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 5),
                    Row(
                      children: [
                        Text(
                          _formatBytes(item.totalBytes),
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 11,
                            color: Color(0xFF94A3B8),
                          ),
                        ),
                        const SizedBox(width: 8),
                        const Text(
                          '•',
                          style: TextStyle(color: Color(0xFF94A3B8)),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          _formatDuration(item.durationSec),
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 11,
                            color: Color(0xFF94A3B8),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              IconButton(
                icon: const Icon(Icons.delete_outline_rounded, size: 20),
                color: JahatColors.destructive.withValues(alpha: 0.85),
                tooltip: 'حذف',
                onPressed: () => _confirmDeleteLesson(context, ref, item),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(JahatColors.radiusPill),
                    border: Border.all(
                      color: statusColor.withValues(alpha: 0.3),
                      width: 1,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        isExpired
                            ? Icons.timer_off_outlined
                            : isCompleted
                            ? Icons.check_circle_outline_rounded
                            : Icons.downloading_rounded,
                        color: statusColor,
                        size: 14,
                      ),
                      const SizedBox(width: 5),
                      Flexible(
                        child: Text(
                          isExpired
                              ? 'مجوز منقضی شده'
                              : isCompleted
                              ? 'آماده پخش (${fa(item.remainingLicenseDays)} روز اعتبار)'
                              : 'در حال دانلود...',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 11,
                            color: statusColor,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 10),
              if (isExpired)
                SizedBox(
                  width: 132,
                  child: Duo3DActionButton(
                    label: 'تمدید مجوز',
                    icon: Icons.refresh_rounded,
                    backgroundColor: JahatColors.streakFlame,
                    lipColor: const Color(0xFFC2410C),
                    textColor: Colors.white,
                    fontSize: 12,
                    borderRadius: 12,
                    onTap: () async {
                      final ok = await ref
                          .read(offlineMediaProvider.notifier)
                          .renewLicense(item.lessonId);
                      if (ok && context.mounted) {
                        unawaited(HapticFeedback.mediumImpact());
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            behavior: SnackBarBehavior.floating,
                            backgroundColor: JahatColors.nodeCompleted,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                            content: const Text(
                              'مجوز پخش آفلاین با موفقیت تمدید شد.',
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        );
                      }
                    },
                  ),
                )
              else if (isCompleted)
                SizedBox(
                  width: 132,
                  child: Duo3DActionButton(
                    label: 'مشاهده درس',
                    icon: Icons.play_arrow_rounded,
                    backgroundColor: JahatColors.primary,
                    lipColor: const Color(0xFF1E2696),
                    textColor: Colors.white,
                    fontSize: 12,
                    borderRadius: 12,
                    onTap: () => context.push('/player/${item.lessonId}'),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(BuildContext context, bool isDark) {
    return SanctuaryTactileCard(
      isDark: isDark,
      padding: const EdgeInsets.symmetric(vertical: 36, horizontal: 24),
      child: Column(
        children: [
          const HodhodAnimationWidget(
            pose: HodhodPose.reading,
            size: 110,
            showSpeechBubble: false,
            enableTapToTickle: true,
          ),
          const SizedBox(height: 12),
          Text(
            'هنوز هیچ ویدیویی دانلود نشده است',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontSize: 15.5,
              fontWeight: FontWeight.w800,
              color: isDark
                  ? JahatColors.foregroundDark
                  : JahatColors.foreground,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'می‌توانید در صفحه پخش هر ویدیو با لمس آیکون دانلود، درس را برای مشاهده بدون نیاز به اینترنت ذخیره نمایید.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 12.5,
              color: isDark
                  ? JahatColors.mutedForegroundDark
                  : JahatColors.mutedForeground,
              height: 1.5,
            ),
          ),
          const SizedBox(height: 18),
          SizedBox(
            width: 210,
            child: Duo3DActionButton(
              label: 'مشاهده نقشه راه',
              icon: Icons.map_rounded,
              backgroundColor: JahatColors.primary,
              lipColor: const Color(0xFF1E2696),
              textColor: Colors.white,
              fontSize: 13.5,
              borderRadius: 14,
              onTap: () => context.push('/roadmap'),
            ),
          ),
        ],
      ),
    );
  }

  void _confirmDeleteLesson(
    BuildContext context,
    WidgetRef ref,
    OfflineMediaModel item,
  ) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: ArcadeTokens.cardBorder(isDark), width: 2),
        ),
        title: const Text(
          'حذف ویدیو',
          style: TextStyle(
            fontFamily: 'IRANYekan',
            fontWeight: FontWeight.w800,
          ),
        ),
        content: Text(
          'آیا از حذف ویدیوی «${item.lessonTitle}» از حافظه دستگاه مطمئن هستید؟',
          style: const TextStyle(fontFamily: 'IRANSans', fontSize: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text(
              'انصراف',
              style: TextStyle(fontFamily: 'IRANYekan'),
            ),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: JahatColors.destructive,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            onPressed: () async {
              Navigator.of(ctx).pop();
              await ref
                  .read(offlineMediaProvider.notifier)
                  .deleteDownload(item.lessonId);
            },
            child: const Text('حذف', style: TextStyle(fontFamily: 'IRANYekan')),
          ),
        ],
      ),
    );
  }

  void _confirmClearAll(
    BuildContext context,
    WidgetRef ref,
    List<OfflineMediaModel> items,
  ) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: ArcadeTokens.cardBorder(isDark), width: 2),
        ),
        title: const Text(
          'حذف همه دانلودها',
          style: TextStyle(
            fontFamily: 'IRANYekan',
            fontWeight: FontWeight.w800,
          ),
        ),
        content: const Text(
          'آیا مطمئن هستید که می‌خواهید تمام ویدیوهای ذخیره‌شده را از دستگاه پاک نمایید؟',
          style: TextStyle(fontFamily: 'IRANSans', fontSize: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text(
              'انصراف',
              style: TextStyle(fontFamily: 'IRANYekan'),
            ),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: JahatColors.destructive,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            onPressed: () async {
              Navigator.of(ctx).pop();
              for (final item in items) {
                await ref
                    .read(offlineMediaProvider.notifier)
                    .deleteDownload(item.lessonId);
              }
            },
            child: const Text(
              'حذف همه',
              style: TextStyle(fontFamily: 'IRANYekan'),
            ),
          ),
        ],
      ),
    );
  }
}
