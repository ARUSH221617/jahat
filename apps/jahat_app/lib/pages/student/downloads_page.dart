import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/media/offline_media_model.dart';
import 'package:jahat/provider/offline_media_provider.dart';
import 'package:jahat/widgets/template.dart';

/// Downloads management screen for managing offline encrypted HLS lessons.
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

    return Template(
      pageTitle: 'دانلودها و پخش آفلاین',
      showBackButton: true,
      child: RefreshIndicator(
        onRefresh: () =>
            ref.read(offlineMediaProvider.notifier).refreshDownloads(),
        child: ListView(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
          children: [
            // Storage Statistics Card
            _buildStorageCard(context, offlineState, isDark),
            const SizedBox(height: 20),

            // Header Section
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'ویدیوهای دانلود شده (${offlineState.items.length})',
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontFamily: 'IRANYekan',
                    fontWeight: FontWeight.bold,
                  ),
                ),
                if (offlineState.items.isNotEmpty)
                  TextButton.icon(
                    style: TextButton.styleFrom(
                      foregroundColor: Colors.redAccent,
                    ),
                    icon: const Icon(Icons.delete_sweep_rounded, size: 18),
                    label: const Text(
                      'حذف همه',
                      style: TextStyle(fontFamily: 'IRANYekan', fontSize: 13),
                    ),
                    onPressed: () =>
                        _confirmClearAll(context, ref, offlineState.items),
                  ),
              ],
            ),
            const SizedBox(height: 12),

            // Downloads List / Empty State
            if (offlineState.isLoading)
              const Center(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 40),
                  child: CircularProgressIndicator(),
                ),
              )
            else if (offlineState.items.isEmpty)
              _buildEmptyState(context, isDark)
            else
              ...offlineState.items.map(
                (item) => _buildDownloadCard(context, ref, item, isDark),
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
    final theme = Theme.of(context);
    final formattedUsage = _formatBytes(state.totalStorageBytes);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF1E293B) : Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
        border: Border.all(
          color: isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: JahatColors.accent.withValues(alpha: 0.15),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.sd_storage_rounded,
                  color: JahatColors.accent,
                  size: 22,
                ),
              ),
              const SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'فضای اشغال‌شده توسط دروس آفلاین',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 12,
                      color: Color(0xFF94A3B8),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    formattedUsage,
                    style: theme.textTheme.titleLarge?.copyWith(
                      fontFamily: 'IRANYekan',
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Divider(height: 1),
          const SizedBox(height: 8),
          const Row(
            children: [
              Icon(Icons.shield_outlined, size: 14, color: Color(0xFF10B981)),
              SizedBox(width: 6),
              Expanded(
                child: Text(
                  'تمام ویدیوها به صورت رمزنگاری‌شده با استاندارد AES-128 ذخیره شده‌اند و فقط در اپلیکیشن جهت قابل پخش می‌باشند.',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 11,
                    color: Color(0xFF64748B),
                    height: 1.4,
                  ),
                ),
              ),
            ],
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
    final theme = Theme.of(context);
    final isExpired = item.isExpired;
    final isCompleted = item.status == OfflineMediaStatus.completed;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF1E293B) : Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Play or Download Icon Container
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: isExpired
                      ? Colors.orange.withValues(alpha: 0.15)
                      : isCompleted
                      ? const Color(0xFF10B981).withValues(alpha: 0.15)
                      : JahatColors.accent.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  isExpired
                      ? Icons.warning_amber_rounded
                      : isCompleted
                      ? Icons.play_arrow_rounded
                      : Icons.downloading_rounded,
                  color: isExpired
                      ? Colors.orange
                      : isCompleted
                      ? const Color(0xFF10B981)
                      : JahatColors.accent,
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
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontFamily: 'IRANYekan',
                        fontWeight: FontWeight.bold,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      item.courseTitle,
                      style: const TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 12,
                        color: Color(0xFF64748B),
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Text(
                          _formatBytes(item.totalBytes),
                          style: const TextStyle(
                            fontFamily: 'IRANYekan',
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
                            fontFamily: 'IRANYekan',
                            fontSize: 11,
                            color: Color(0xFF94A3B8),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              // Delete Button
              IconButton(
                icon: const Icon(Icons.delete_outline_rounded, size: 20),
                color: Colors.redAccent.withValues(alpha: 0.8),
                tooltip: 'حذف',
                onPressed: () => _confirmDeleteLesson(context, ref, item),
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Status & Expiration Badge Row
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              if (isExpired)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.redAccent.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: const Row(
                    children: [
                      Icon(
                        Icons.timer_off_outlined,
                        color: Colors.redAccent,
                        size: 14,
                      ),
                      SizedBox(width: 4),
                      Text(
                        'مجوز منقضی شده',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 11,
                          color: Colors.redAccent,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                )
              else if (isCompleted)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFF10B981).withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.check_circle_outline,
                        color: Color(0xFF10B981),
                        size: 14,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'آماده پخش (${item.remainingLicenseDays} روز اعتبار)',
                        style: const TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 11,
                          color: Color(0xFF10B981),
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                )
              else
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: JahatColors.accent.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: const Text(
                    'در حال دانلود...',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 11,
                      color: JahatColors.accent,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),

              // Action button (Play or Renew)
              if (isExpired)
                FilledButton.tonalIcon(
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.amber.withValues(alpha: 0.2),
                    foregroundColor: Colors.amber.shade800,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                  ),
                  icon: const Icon(Icons.refresh_rounded, size: 16),
                  label: const Text(
                    'تمدید مجوز',
                    style: TextStyle(fontFamily: 'IRANYekan', fontSize: 12),
                  ),
                  onPressed: () async {
                    final ok = await ref
                        .read(offlineMediaProvider.notifier)
                        .renewLicense(item.lessonId);
                    if (ok && context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text(
                            'مجوز پخش آفلاین با موفقیت تمدید شد.',
                            style: TextStyle(fontFamily: 'IRANYekan'),
                          ),
                          backgroundColor: Color(0xFF10B981),
                        ),
                      );
                    }
                  },
                )
              else if (isCompleted)
                FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: JahatColors.accent,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 8,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  icon: const Icon(Icons.play_arrow_rounded, size: 18),
                  label: const Text(
                    'مشاهده درس',
                    style: TextStyle(fontFamily: 'IRANYekan', fontSize: 12),
                  ),
                  onPressed: () {
                    context.push('/player/${item.lessonId}');
                  },
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(BuildContext context, bool isDark) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 60, horizontal: 24),
        child: Column(
          children: [
            Icon(
              Icons.file_download_off_rounded,
              size: 72,
              color: isDark ? const Color(0xFF475569) : const Color(0xFFCBD5E1),
            ),
            const SizedBox(height: 16),
            const Text(
              'هنوز هیچ ویدیویی دانلود نشده است',
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 16,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'می‌توانید در صفحه پخش هر ویدیو با لمس آیکون دانلود، درس را برای مشاهده بدون نیاز به اینترنت ذخیره نمایید.',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 13,
                color: Color(0xFF94A3B8),
                height: 1.5,
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _confirmDeleteLesson(
    BuildContext context,
    WidgetRef ref,
    OfflineMediaModel item,
  ) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text(
          'حذف ویدیو',
          style: TextStyle(
            fontFamily: 'IRANYekan',
            fontWeight: FontWeight.bold,
          ),
        ),
        content: Text(
          'آیا از حذف ویدیوی «${item.lessonTitle}» از حافظه دستگاه مطمئن هستید؟',
          style: const TextStyle(fontFamily: 'IRANYekan', fontSize: 14),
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
              backgroundColor: Colors.redAccent,
              foregroundColor: Colors.white,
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
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text(
          'حذف همه دانلودها',
          style: TextStyle(
            fontFamily: 'IRANYekan',
            fontWeight: FontWeight.bold,
          ),
        ),
        content: const Text(
          'آیا مطمئن هستید که می‌خواهید تمام ویدیوهای ذخیره‌شده را از دستگاه پاک نمایید؟',
          style: TextStyle(fontFamily: 'IRANYekan', fontSize: 14),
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
              backgroundColor: Colors.redAccent,
              foregroundColor: Colors.white,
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
