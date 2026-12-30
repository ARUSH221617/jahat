import 'package:dio/dio.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/services/ai/tinyasr_model_manager.dart';
import 'package:jahat/utils/toast.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/duo_3d_action_button.dart';
import 'package:jahat/widgets/gamification/arcade_surface.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/offline_banner.dart';
import 'package:material_ui/material_ui.dart';

/// Opens the compact modal bottom sheet prompting the user to download an
/// on-device TinyASR language pack or open `/settings/ai`.
Future<bool?> showTinyAsrDownloadSheet(
  BuildContext context, {
  String? suggestedLanguage,
  TinyAsrModelManager? modelManager,
}) {
  return showModalBottomSheet<bool>(
    context: context,
    backgroundColor: Colors.transparent,
    isScrollControlled: true,
    builder: (ctx) => TinyAsrDownloadSheet(
      suggestedLanguage: suggestedLanguage,
      modelManager: modelManager,
    ),
  );
}

/// Compact bottom sheet displayed when [TinyAsrModelRequiredException] is thrown.
///
/// Explains that speech recognition runs on-device without sending audio to the
/// cloud, offers inline download with determinate progress and cancel, and links
/// to `/settings/ai`.
class TinyAsrDownloadSheet extends ConsumerStatefulWidget {
  const TinyAsrDownloadSheet({
    super.key,
    this.suggestedLanguage,
    this.modelManager,
  });

  final String? suggestedLanguage;
  final TinyAsrModelManager? modelManager;

  @override
  ConsumerState<TinyAsrDownloadSheet> createState() =>
      _TinyAsrDownloadSheetState();
}

class _TinyAsrDownloadSheetState extends ConsumerState<TinyAsrDownloadSheet> {
  late final TinyAsrModelManager _manager;

  bool _isLoadingManifest = true;
  Object? _manifestError;
  bool _isOfflineFallback = false;
  TinyAsrLanguageModelInfo? _targetPack;

  bool _isDownloading = false;
  double _progress = 0.0;
  int _receivedBytes = 0;
  int _totalBytes = 0;
  String? _downloadError;
  CancelToken? _cancelToken;

  @override
  void initState() {
    super.initState();
    _manager = widget.modelManager ?? ref.read(tinyAsrModelManagerProvider);
    _loadManifest();
  }

  @override
  void dispose() {
    _cancelToken?.cancel('sheet_disposed');
    super.dispose();
  }

  Future<void> _loadManifest() async {
    setState(() {
      _isLoadingManifest = true;
      _manifestError = null;
      _downloadError = null;
    });

    try {
      await _manager.ensureInitialized();
      final result = await _manager.fetchManifest();
      final models = result.manifest.models;
      TinyAsrLanguageModelInfo? selected;
      final suggested = widget.suggestedLanguage?.trim();
      if (suggested != null && suggested.isNotEmpty) {
        selected = result.manifest.findByCode(suggested);
      }
      selected ??= result.manifest.findByCode('fa');
      selected ??= models.isNotEmpty ? models.first : null;

      if (!mounted) return;
      setState(() {
        _targetPack = selected;
        _isOfflineFallback = result.isOfflineFallback;
        _isLoadingManifest = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _manifestError = e;
        _isLoadingManifest = false;
      });
    }
  }

  Future<void> _startDownload() async {
    final pack = _targetPack;
    if (pack == null || _isDownloading) return;

    final cancelToken = CancelToken();
    setState(() {
      _isDownloading = true;
      _progress = 0.0;
      _receivedBytes = 0;
      _totalBytes = pack.sizeBytes;
      _downloadError = null;
      _cancelToken = cancelToken;
    });

    try {
      await _manager.downloadPack(
        pack,
        cancelToken: cancelToken,
        onProgress: (received, total) {
          if (!mounted) return;
          final effectiveTotal = total > 0 ? total : pack.sizeBytes;
          setState(() {
            _receivedBytes = received;
            _totalBytes = effectiveTotal;
            _progress = effectiveTotal > 0
                ? (received / effectiveTotal).clamp(0.0, 1.0)
                : 0.0;
          });
        },
      );

      if (!mounted) return;
      setState(() {
        _isDownloading = false;
        _cancelToken = null;
      });

      await AppNotifier.showToastFancy(
        context,
        message: 'بسته زبانی ${pack.nameNative} با موفقیت دانلود شد',
        type: NoticeType.success,
      );
      if (mounted) {
        Navigator.of(context).pop(true);
      }
    } on TinyAsrChecksumMismatchException {
      if (!mounted) return;
      setState(() {
        _isDownloading = false;
        _cancelToken = null;
        _downloadError =
            'بررسی صحت فایل ناموفق بود (عدم تطابق امضای امنیتی). لطفاً دوباره تلاش کنید.';
      });
    } on DioException catch (e) {
      if (!mounted) return;
      final isCancelled = CancelToken.isCancel(e);
      setState(() {
        _isDownloading = false;
        _cancelToken = null;
        _downloadError = isCancelled
            ? null
            : 'خطا در دانلود بسته زبانی. لطفاً اتصال اینترنت را بررسی کنید.';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isDownloading = false;
        _cancelToken = null;
        _downloadError =
            'خطا در دانلود بسته زبانی. لطفاً دوباره تلاش کنید.';
      });
    }
  }

  void _cancelDownload() {
    _cancelToken?.cancel('user_cancelled');
  }

  void _openSettings() {
    Navigator.of(context).pop(false);
    context.push('/settings/ai');
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final fg = isDark ? JahatColors.foregroundDark : JahatColors.foreground;
    final muted = isDark
        ? JahatColors.mutedForegroundDark
        : JahatColors.mutedForeground;

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Container(
        margin: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: isDark ? JahatColors.cardDark : JahatColors.card,
          borderRadius: BorderRadius.circular(28),
          border: Border.all(
            color: ArcadeTokens.cardBorder(isDark),
            width: 2,
          ),
          boxShadow: [
            BoxShadow(
              color: ArcadeTokens.cardLip(isDark),
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(18, 12, 18, 18),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 44,
                    height: 4.5,
                    decoration: BoxDecoration(
                      color: isDark ? Colors.white24 : Colors.black12,
                      borderRadius: BorderRadius.circular(3),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        color: JahatColors.primary.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.mic_rounded,
                        color: JahatColors.primary,
                        size: 22,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'دانلود مدل تشخیص گفتار آفلاین',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                          color: fg,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  'برای تبدیل گفتار به متن روی دستگاه، ابتدا باید بسته زبانی یک‌بار دانلود شود. '
                  'پردازش صدا کاملاً روی دستگاه انجام می‌شود و هیچ صوتی به سرور ارسال نمی‌گردد.',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 13,
                    height: 1.5,
                    color: muted,
                  ),
                ),
                if (_isOfflineFallback) ...[
                  const SizedBox(height: 12),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: OfflineBanner(onRetry: _loadManifest),
                  ),
                ],
                const SizedBox(height: 14),
                _buildBody(isDark, fg, muted),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildBody(bool isDark, Color fg, Color muted) {
    if (_isLoadingManifest) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: const [
          JahatSkeleton.rectangular(height: 76),
          SizedBox(height: 12),
          JahatSkeleton.rectangular(height: 46),
        ],
      );
    }

    if (_manifestError != null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ErrorState(
            error: _manifestError,
            onRetry: _loadManifest,
            isInline: true,
          ),
          const SizedBox(height: 12),
          TextButton(
            onPressed: _openSettings,
            child: const Text(
              'باز کردن شخصی‌سازی هوش مصنوعی',
              style: TextStyle(fontFamily: 'IRANYekan'),
            ),
          ),
        ],
      );
    }

    final pack = _targetPack;
    if (pack == null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const EmptyState(
            title: 'بسته زبانی یافت نشد',
            subtitle: 'در حال حاضر هیچ مدلی در فهرست سرور موجود نیست.',
          ),
          const SizedBox(height: 12),
          TextButton(
            onPressed: _openSettings,
            child: const Text(
              'باز کردن شخصی‌سازی هوش مصنوعی',
              style: TextStyle(fontFamily: 'IRANYekan'),
            ),
          ),
        ],
      );
    }

    final shaPrefix = pack.sha256.length >= 12
        ? '${pack.sha256.substring(0, 12)}...'
        : pack.sha256;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: isDark
                ? Colors.white.withValues(alpha: 0.05)
                : JahatColors.muted.withValues(alpha: 0.65),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: ArcadeTokens.cardBorder(isDark)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      pack.nameNative,
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                        color: fg,
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: JahatColors.primary.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Directionality(
                      textDirection: TextDirection.ltr,
                      child: Text(
                        pack.code,
                        style: const TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: JahatColors.primary,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Wrap(
                spacing: 12,
                runSpacing: 4,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      pack.nameEn,
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        color: muted,
                      ),
                    ),
                  ),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      formatBytesMiB(pack.sizeBytes),
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: fg,
                      ),
                    ),
                  ),
                  if (shaPrefix.isNotEmpty)
                    Directionality(
                      textDirection: TextDirection.ltr,
                      child: Text(
                        'SHA-256: $shaPrefix',
                        style: TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 11,
                          color: muted,
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
        if (_isDownloading) ...[
          const SizedBox(height: 14),
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(
              value: _progress > 0 ? _progress : null,
              minHeight: 8,
              backgroundColor: isDark ? Colors.white12 : Colors.black12,
              valueColor: const AlwaysStoppedAnimation<Color>(
                JahatColors.primary,
              ),
            ),
          ),
          const SizedBox(height: 6),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Directionality(
                textDirection: TextDirection.ltr,
                child: Text(
                  '${formatBytesMiB(_receivedBytes)} / ${formatBytesMiB(_totalBytes)}',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 12,
                    color: muted,
                  ),
                ),
              ),
              TextButton(
                onPressed: _cancelDownload,
                child: const Text(
                  'لغو',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    color: JahatColors.destructive,
                  ),
                ),
              ),
            ],
          ),
        ],
        if (_downloadError != null) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: JahatColors.destructive.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: JahatColors.destructive.withValues(alpha: 0.35),
              ),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.error_outline_rounded,
                  color: JahatColors.destructive,
                  size: 18,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    _downloadError!,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12,
                      color: fg,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 16),
        if (!_isDownloading)
          Duo3DActionButton(
            label: _downloadError != null ? 'تلاش مجدد' : 'دانلود بسته زبانی',
            icon: Icons.download_rounded,
            backgroundColor: JahatColors.primary,
            lipColor: const Color(0xFF1E2696),
            textColor: Colors.white,
            fontSize: 14,
            borderRadius: 14,
            onTap: _startDownload,
          ),
        const SizedBox(height: 8),
        TextButton.icon(
          onPressed: _openSettings,
          icon: const Icon(Icons.tune_rounded, size: 18),
          label: const Text(
            'شخصی‌سازی هوش مصنوعی',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    );
  }
}
