import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:dio/dio.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/services/ai/tinyasr_model_manager.dart';
import 'package:jahat/utils/toast.dart';
import 'package:jahat/widgets/gamification/arcade_surface.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/states/offline_banner.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

/// AI Customization page (`/settings/ai`) for managing on-device TinyASR
/// language packs and optional TinyLID automatic language detection.
class AiCustomizationPage extends ConsumerStatefulWidget {
  const AiCustomizationPage({
    super.key,
    this.modelManager,
    this.connectivityChecker,
    this.connectivityStream,
  });

  /// Injectable model manager for deterministic widget tests.
  final TinyAsrModelManager? modelManager;

  /// Injectable connectivity checker (defaults to `Connectivity().checkConnectivity`).
  final Future<List<ConnectivityResult>> Function()? connectivityChecker;

  /// Injectable connectivity change stream (defaults to `Connectivity().onConnectivityChanged`).
  final Stream<List<ConnectivityResult>>? connectivityStream;

  @override
  ConsumerState<AiCustomizationPage> createState() =>
      _AiCustomizationPageState();
}

class _DownloadProgress {
  const _DownloadProgress({
    required this.received,
    required this.total,
    required this.cancelToken,
  });

  final int received;
  final int total;
  final CancelToken cancelToken;

  double? get fraction =>
      total > 0 ? (received / total).clamp(0.0, 1.0) : null;
}

class _AiCustomizationPageState extends ConsumerState<AiCustomizationPage> {
  late final TinyAsrModelManager _manager;
  final TextEditingController _searchController = TextEditingController();

  StreamSubscription<List<ConnectivityResult>>? _connectivitySub;
  List<ConnectivityResult> _connectivityResults = const [];

  bool _isLoading = true;
  Object? _error;
  bool _isOffline = false;
  String _searchQuery = '';

  final Map<String, _DownloadProgress> _activeDownloads =
      <String, _DownloadProgress>{};
  final Map<String, String> _downloadErrors = <String, String>{};
  _DownloadProgress? _lidDownload;
  String? _lidError;

  @override
  void initState() {
    super.initState();
    _manager = widget.modelManager ?? ref.read(tinyAsrModelManagerProvider);
    _manager.state.addListener(_onManagerStateChanged);
    _initConnectivity();
    _loadData();
  }

  @override
  void dispose() {
    _manager.state.removeListener(_onManagerStateChanged);
    _connectivitySub?.cancel();
    _searchController.dispose();
    for (final dl in _activeDownloads.values) {
      dl.cancelToken.cancel('page_disposed');
    }
    _lidDownload?.cancelToken.cancel('page_disposed');
    super.dispose();
  }

  void _onManagerStateChanged() {
    if (mounted) setState(() {});
  }

  bool get _isOnCellular =>
      _connectivityResults.contains(ConnectivityResult.mobile) &&
      !_connectivityResults.contains(ConnectivityResult.wifi) &&
      !_connectivityResults.contains(ConnectivityResult.ethernet);

  Future<void> _initConnectivity() async {
    try {
      final checker =
          widget.connectivityChecker ?? Connectivity().checkConnectivity;
      final results = await checker();
      if (mounted) {
        setState(() {
          _connectivityResults = results;
          _isOffline = !results.any((r) => r != ConnectivityResult.none);
        });
      }
    } catch (_) {
      // Ignore connectivity plugin errors in headless environments.
    }

    try {
      final stream =
          widget.connectivityStream ?? Connectivity().onConnectivityChanged;
      _connectivitySub = stream.listen((results) {
        if (!mounted) return;
        setState(() {
          _connectivityResults = results;
          _isOffline = !results.any((r) => r != ConnectivityResult.none);
        });
      });
    } catch (_) {}
  }

  Future<void> _loadData({bool forceRefresh = false}) async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      await _manager.ensureInitialized();
      await _manager.reconcileWithDisk();
      final result = await _manager.fetchManifest(forceRefresh: forceRefresh);
      if (!mounted) return;
      setState(() {
        _isOffline = _isOffline || result.isOfflineFallback;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e;
        _isLoading = false;
      });
    }
  }

  bool _isPackInstalled(TinyAsrLanguageModelInfo info) {
    final installed = _manager.installedPacks[info.packId];
    if (installed != null && installed.languages.contains(info.code)) {
      return true;
    }
    return _manager.downloadedLanguageCodes.contains(info.code);
  }

  List<TinyAsrLanguageModelInfo> _filteredModels(TinyAsrManifest manifest) {
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return manifest.models;
    return manifest.models
        .where((m) {
          return m.nameNative.toLowerCase().contains(q) ||
              m.nameEn.toLowerCase().contains(q) ||
              m.code.toLowerCase().contains(q);
        })
        .toList(growable: false);
  }

  Future<void> _confirmAndDownloadPack(TinyAsrLanguageModelInfo pack) async {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final shaPrefix = pack.sha256.length >= 16
        ? '${pack.sha256.substring(0, 16)}...'
        : pack.sha256;

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) {
        final fg = isDark ? JahatColors.foregroundDark : JahatColors.foreground;
        final muted = isDark
            ? JahatColors.mutedForegroundDark
            : JahatColors.mutedForeground;
        return Directionality(
          textDirection: TextDirection.rtl,
          child: AlertDialog(
            backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
              side: BorderSide(
                color: ArcadeTokens.cardBorder(isDark),
                width: 2,
              ),
            ),
            title: Text(
              'دانلود بسته زبانی ${pack.nameNative}',
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontWeight: FontWeight.w800,
                fontSize: 16,
                color: fg,
              ),
            ),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _dialogInfoRow(
                  label: 'زبان:',
                  value: Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      '${pack.nameEn} (${pack.code})',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: fg,
                      ),
                    ),
                  ),
                  muted: muted,
                ),
                const SizedBox(height: 6),
                _dialogInfoRow(
                  label: 'حجم دانلود:',
                  value: Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      formatBytesMiB(pack.sizeBytes),
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: fg,
                      ),
                    ),
                  ),
                  muted: muted,
                ),
                if (shaPrefix.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  _dialogInfoRow(
                    label: 'امضا:',
                    value: Directionality(
                      textDirection: TextDirection.ltr,
                      child: Text(
                        'SHA-256: $shaPrefix',
                        style: TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 11.5,
                          color: muted,
                        ),
                      ),
                    ),
                    muted: muted,
                  ),
                ],
                if (_isOnCellular) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: Colors.amber.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: Colors.amber.withValues(alpha: 0.5),
                      ),
                    ),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.signal_cellular_alt_rounded,
                          color: Colors.amber,
                          size: 18,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'شما به اینترنت همراه متصل هستید. دانلود این بسته ممکن است از حجم بسته اینترنت شما مصرف کند.',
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
                const SizedBox(height: 12),
                Text(
                  'حریم خصوصی: پردازش گفتار کاملاً روی دستگاه شما انجام می‌شود و هیچ فایل صوتی به سرورهای ابری ارسال نمی‌گردد.',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 12,
                    height: 1.45,
                    color: muted,
                  ),
                ),
              ],
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(false),
                child: const Text(
                  'انصراف',
                  style: TextStyle(fontFamily: 'IRANYekan'),
                ),
              ),
              FilledButton(
                onPressed: () => Navigator.of(ctx).pop(true),
                child: const Text(
                  'تایید و دانلود',
                  style: TextStyle(fontFamily: 'IRANYekan'),
                ),
              ),
            ],
          ),
        );
      },
    );

    if (confirmed == true && mounted) {
      await _startPackDownload(pack);
    }
  }

  Future<void> _startPackDownload(TinyAsrLanguageModelInfo pack) async {
    final key = pack.code;
    final cancelToken = CancelToken();
    setState(() {
      _downloadErrors.remove(key);
      _activeDownloads[key] = _DownloadProgress(
        received: 0,
        total: pack.sizeBytes,
        cancelToken: cancelToken,
      );
    });

    try {
      await _manager.downloadPack(
        pack,
        cancelToken: cancelToken,
        onProgress: (received, total) {
          if (!mounted) return;
          setState(() {
            _activeDownloads[key] = _DownloadProgress(
              received: received,
              total: total > 0 ? total : pack.sizeBytes,
              cancelToken: cancelToken,
            );
          });
        },
      );
      if (!mounted) return;
      setState(() {
        _activeDownloads.remove(key);
      });
      await AppNotifier.showToastFancy(
        context,
        message: 'بسته زبانی ${pack.nameNative} آماده استفاده است',
        type: NoticeType.success,
      );
    } on TinyAsrChecksumMismatchException {
      if (!mounted) return;
      setState(() {
        _activeDownloads.remove(key);
        _downloadErrors[key] =
            'بررسی صحت فایل ناموفق بود (عدم تطابق امضای SHA-256). لطفاً دوباره تلاش کنید.';
      });
    } on DioException catch (e) {
      if (!mounted) return;
      final isCancelled = CancelToken.isCancel(e);
      setState(() {
        _activeDownloads.remove(key);
        if (!isCancelled) {
          _downloadErrors[key] =
              'خطا در دانلود بسته زبانی. لطفاً اتصال اینترنت را بررسی کنید.';
        }
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _activeDownloads.remove(key);
        _downloadErrors[key] =
            'خطا در دانلود بسته زبانی. لطفاً دوباره تلاش کنید.';
      });
    }
  }

  Future<void> _confirmAndDeletePack(TinyAsrLanguageModelInfo pack) async {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: BorderSide(color: ArcadeTokens.cardBorder(isDark), width: 2),
          ),
          title: Text(
            'حذف بسته زبانی ${pack.nameNative}',
            style: const TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.w800,
              fontSize: 16,
            ),
          ),
          content: const Text(
            'آیا از حذف این بسته زبانی از حافظه دستگاه اطمینان دارید؟',
            style: TextStyle(fontFamily: 'IRANSans', fontSize: 13),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text(
                'انصراف',
                style: TextStyle(fontFamily: 'IRANYekan'),
              ),
            ),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: JahatColors.destructive,
              ),
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text(
                'حذف',
                style: TextStyle(fontFamily: 'IRANYekan'),
              ),
            ),
          ],
        ),
      ),
    );

    if (confirmed == true && mounted) {
      await _manager.deleteLanguage(pack.code);
      if (!mounted) return;
      await AppNotifier.showToastFancy(
        context,
        message: 'بسته زبانی ${pack.nameNative} حذف شد',
        type: NoticeType.success,
      );
    }
  }

  Future<void> _onToggleAutoDetect(bool value) async {
    if (!value) {
      await _manager.setAutoDetectEnabled(false);
      return;
    }

    if (_manager.isLidInstalled) {
      await _manager.setAutoDetectEnabled(true);
      return;
    }

    final lidInfo = _manager.manifest?.lidModel;
    final sizeText = (lidInfo != null && lidInfo.sizeBytes > 0)
        ? formatBytesMiB(lidInfo.sizeBytes)
        : '4.0 MiB';
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) {
        final fg = isDark ? JahatColors.foregroundDark : JahatColors.foreground;
        return Directionality(
          textDirection: TextDirection.rtl,
          child: AlertDialog(
            backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
              side: BorderSide(
                color: ArcadeTokens.cardBorder(isDark),
                width: 2,
              ),
            ),
            title: Text(
              'دانلود مدل تشخیص خودکار زبان',
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontWeight: FontWeight.w800,
                fontSize: 16,
                color: fg,
              ),
            ),
            content: Wrap(
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(
                  'برای تشخیص خودکار زبان گفتار، مدل سبک TinyLID با حجم حدود ',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 13,
                    color: fg,
                  ),
                ),
                Directionality(
                  textDirection: TextDirection.ltr,
                  child: Text(
                    sizeText,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: fg,
                    ),
                  ),
                ),
                Text(
                  ' دانلود می‌شود. پردازش کاملاً روی دستگاه انجام می‌گردد.',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 13,
                    color: fg,
                  ),
                ),
              ],
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(ctx).pop(false),
                child: const Text(
                  'انصراف',
                  style: TextStyle(fontFamily: 'IRANYekan'),
                ),
              ),
              FilledButton(
                onPressed: () => Navigator.of(ctx).pop(true),
                child: const Text(
                  'تایید و دانلود',
                  style: TextStyle(fontFamily: 'IRANYekan'),
                ),
              ),
            ],
          ),
        );
      },
    );

    if (confirmed == true && mounted) {
      await _startLidDownload(lidInfo?.sizeBytes ?? 0);
    }
  }

  Future<void> _startLidDownload(int fallbackSizeBytes) async {
    final cancelToken = CancelToken();
    setState(() {
      _lidError = null;
      _lidDownload = _DownloadProgress(
        received: 0,
        total: fallbackSizeBytes,
        cancelToken: cancelToken,
      );
    });

    try {
      await _manager.downloadLidModel(
        cancelToken: cancelToken,
        onProgress: (received, total) {
          if (!mounted) return;
          setState(() {
            _lidDownload = _DownloadProgress(
              received: received,
              total: total > 0 ? total : fallbackSizeBytes,
              cancelToken: cancelToken,
            );
          });
        },
      );
      await _manager.setAutoDetectEnabled(true);
      if (!mounted) return;
      setState(() {
        _lidDownload = null;
      });
      await AppNotifier.showToastFancy(
        context,
        message: 'تشخیص خودکار زبان فعال شد',
        type: NoticeType.success,
      );
    } on TinyAsrChecksumMismatchException {
      if (!mounted) return;
      setState(() {
        _lidDownload = null;
        _lidError =
            'عدم تطابق امضای امنیتی مدل TinyLID. لطفاً دوباره تلاش کنید.';
      });
    } on DioException catch (e) {
      if (!mounted) return;
      final isCancelled = CancelToken.isCancel(e);
      setState(() {
        _lidDownload = null;
        if (!isCancelled) {
          _lidError = 'خطا در دانلود مدل تشخیص خودکار زبان.';
        }
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _lidDownload = null;
        _lidError = 'خطا در دانلود مدل تشخیص خودکار زبان.';
      });
    }
  }

  Widget _dialogInfoRow({
    required String label,
    required Widget value,
    required Color muted,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Text(
          label,
          style: TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 12.5,
            color: muted,
          ),
        ),
        const SizedBox(width: 8),
        Expanded(child: value),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final modelState = _manager.state.value;
    final manifest = modelState.manifest;

    return MoodScope(
      mood: JahatMood.study,
      child: Template(
        pageTitle: 'شخصی‌سازی هوش مصنوعی',
        showBackButton: true,
        backgroundColor: ArcadeTokens.canvasBase(JahatMood.study, isDark),
        child: Stack(
          children: [
            Positioned.fill(
              child: JahatMoodBackdrop(mood: JahatMood.study, isDark: isDark),
            ),
            if (_isLoading && manifest == null)
              const Padding(
                padding: EdgeInsets.all(16),
                child: LoadingState.list(itemCount: 5, itemHeight: 88),
              )
            else if (_error != null && manifest == null)
              ErrorState(
                error: _error,
                onRetry: () => _loadData(forceRefresh: true),
              )
            else if (manifest == null || manifest.models.isEmpty)
              EmptyState(
                title: 'هیچ مدل زبانی یافت نشد',
                subtitle: 'فهرست مدل‌های تشخیص گفتار در حال حاضر خالی است.',
                ctaLabel: 'تلاش مجدد',
                onCtaPressed: () => _loadData(forceRefresh: true),
              )
            else
              _buildContent(context, isDark, modelState, manifest),
          ],
        ),
      ),
    );
  }

  Widget _buildContent(
    BuildContext context,
    bool isDark,
    TinyAsrModelState modelState,
    TinyAsrManifest manifest,
  ) {
    final fg = isDark ? JahatColors.foregroundDark : JahatColors.foreground;
    final muted = isDark
        ? JahatColors.mutedForegroundDark
        : JahatColors.mutedForeground;
    final filtered = _filteredModels(manifest);
    final activeLang = modelState.activeLanguage;

    return RefreshIndicator(
      onRefresh: () => _loadData(forceRefresh: true),
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 680),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (_isOffline || modelState.isOfflineFallback) ...[
                  ClipRRect(
                    borderRadius: BorderRadius.circular(14),
                    child: OfflineBanner(
                      onRetry: () => _loadData(forceRefresh: true),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],

                // Summary Card
                SanctuaryTactileCard(
                  isDark: isDark,
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: JahatColors.primary.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: const Icon(
                          Icons.memory_rounded,
                          color: JahatColors.primary,
                          size: 26,
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'فضای اشغال‌شده توسط مدل‌های آفلاین',
                              style: TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 12,
                                color: muted,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Directionality(
                              textDirection: TextDirection.ltr,
                              child: Text(
                                formatBytesMiB(modelState.totalInstalledBytes),
                                style: TextStyle(
                                  fontFamily: 'IRANYekan',
                                  fontSize: 18,
                                  fontWeight: FontWeight.w900,
                                  color: fg,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (activeLang != null && activeLang.isNotEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: JahatColors.primary.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.check_circle_rounded,
                                size: 15,
                                color: JahatColors.primary,
                              ),
                              const SizedBox(width: 4),
                              Directionality(
                                textDirection: TextDirection.ltr,
                                child: Text(
                                  activeLang,
                                  style: const TextStyle(
                                    fontFamily: 'IRANSans',
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: JahatColors.primary,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),

                // TinyLID Auto-Detect Toggle Card
                SanctuaryTactileCard(
                  isDark: isDark,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: JahatColors.gems.withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: const Icon(
                              Icons.translate_rounded,
                              color: JahatColors.gems,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'تشخیص خودکار زبان (TinyLID)',
                                  style: TextStyle(
                                    fontFamily: 'IRANYekan',
                                    fontWeight: FontWeight.w800,
                                    fontSize: 14,
                                    color: fg,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Row(
                                  children: [
                                    Text(
                                      modelState.lidInstalled
                                          ? 'نصب‌شده'
                                          : 'حجم:',
                                      style: TextStyle(
                                        fontFamily: 'IRANSans',
                                        fontSize: 11.5,
                                        color: muted,
                                      ),
                                    ),
                                    const SizedBox(width: 4),
                                    Directionality(
                                      textDirection: TextDirection.ltr,
                                      child: Text(
                                        manifest.lidModel.sizeBytes > 0
                                            ? formatBytesMiB(
                                                manifest.lidModel.sizeBytes,
                                              )
                                            : '4.0 MiB',
                                        style: TextStyle(
                                          fontFamily: 'IRANSans',
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w600,
                                          color: muted,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          if (modelState.lidInstalled)
                            IconButton(
                              tooltip: 'حذف TinyLID',
                              icon: const Icon(
                                Icons.delete_outline_rounded,
                                color: JahatColors.destructive,
                                size: 20,
                              ),
                              onPressed: () async {
                                await _manager.deleteLidModel();
                                await _manager.setAutoDetectEnabled(false);
                              },
                            ),
                          Switch(
                            value: modelState.autoDetectEnabled,
                            onChanged: _lidDownload != null
                                ? null
                                : _onToggleAutoDetect,
                          ),
                        ],
                      ),
                      if (_lidDownload != null) ...[
                        const SizedBox(height: 10),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: LinearProgressIndicator(
                            value: _lidDownload!.fraction,
                            minHeight: 6,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Directionality(
                              textDirection: TextDirection.ltr,
                              child: Text(
                                '${formatBytesMiB(_lidDownload!.received)} / ${formatBytesMiB(_lidDownload!.total)}',
                                style: TextStyle(
                                  fontFamily: 'IRANSans',
                                  fontSize: 11.5,
                                  color: muted,
                                ),
                              ),
                            ),
                            TextButton(
                              onPressed: () =>
                                  _lidDownload?.cancelToken.cancel('user'),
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
                      if (_lidError != null) ...[
                        const SizedBox(height: 8),
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                _lidError!,
                                style: const TextStyle(
                                  fontFamily: 'IRANSans',
                                  fontSize: 12,
                                  color: JahatColors.destructive,
                                ),
                              ),
                            ),
                            TextButton(
                              onPressed: () => _startLidDownload(
                                manifest.lidModel.sizeBytes,
                              ),
                              child: const Text(
                                'تلاش مجدد',
                                style: TextStyle(fontFamily: 'IRANYekan'),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 18),

                // Search bar
                TextField(
                  controller: _searchController,
                  onChanged: (value) {
                    setState(() {
                      _searchQuery = value;
                    });
                  },
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 14,
                    color: fg,
                  ),
                  decoration: InputDecoration(
                    hintText: 'جستجوی زبان (نام فارسی، انگلیسی یا کد)...',
                    hintStyle: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13,
                      color: muted,
                    ),
                    prefixIcon: Icon(Icons.search_rounded, color: muted),
                    suffixIcon: _searchQuery.isNotEmpty
                        ? IconButton(
                            icon: Icon(Icons.close_rounded, color: muted),
                            onPressed: () {
                              _searchController.clear();
                              setState(() {
                                _searchQuery = '';
                              });
                            },
                          )
                        : null,
                    filled: true,
                    fillColor: isDark ? JahatColors.cardDark : JahatColors.card,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide(
                        color: ArcadeTokens.cardBorder(isDark),
                      ),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide(
                        color: ArcadeTokens.cardBorder(isDark),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 14),

                if (filtered.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 28),
                    child: EmptyState(
                      title: 'زبانی مطابق جستجو پیدا نشد',
                      subtitle: 'عبارت جستجو را تغییر دهید یا پاک کنید.',
                      ctaLabel: 'پاک کردن جستجو',
                      onCtaPressed: () {
                        _searchController.clear();
                        setState(() {
                          _searchQuery = '';
                        });
                      },
                    ),
                  )
                else
                  ListView.separated(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: filtered.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (context, index) {
                      final pack = filtered[index];
                      return _buildLanguageCard(
                        isDark: isDark,
                        fg: fg,
                        muted: muted,
                        pack: pack,
                        activeLang: activeLang,
                      );
                    },
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLanguageCard({
    required bool isDark,
    required Color fg,
    required Color muted,
    required TinyAsrLanguageModelInfo pack,
    required String? activeLang,
  }) {
    final installed = _isPackInstalled(pack);
    final isActive = installed && activeLang == pack.code;
    final download = _activeDownloads[pack.code];
    final errorMsg = _downloadErrors[pack.code];

    return SanctuaryTactileCard(
      isDark: isDark,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            pack.nameNative,
                            style: TextStyle(
                              fontFamily: 'IRANYekan',
                              fontWeight: FontWeight.w800,
                              fontSize: 15,
                              color: fg,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: JahatColors.primary.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(7),
                          ),
                          child: Directionality(
                            textDirection: TextDirection.ltr,
                            child: Text(
                              pack.code,
                              style: const TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: JahatColors.primary,
                              ),
                            ),
                          ),
                        ),
                        if (isActive) ...[
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 7,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.green.withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(7),
                            ),
                            child: const Text(
                              'فعال',
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: Colors.green,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 4),
                    Wrap(
                      spacing: 10,
                      runSpacing: 2,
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
                              fontWeight: FontWeight.w600,
                              color: fg,
                            ),
                          ),
                        ),
                        if (pack.werFleurs != null)
                          Directionality(
                            textDirection: TextDirection.ltr,
                            child: Text(
                              'WER: ${pack.werFleurs!.toStringAsFixed(1)}%',
                              style: TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 11,
                                color: muted,
                              ),
                            ),
                          ),
                        if (pack.cerFleurs != null)
                          Directionality(
                            textDirection: TextDirection.ltr,
                            child: Text(
                              'CER: ${pack.cerFleurs!.toStringAsFixed(1)}%',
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
              const SizedBox(width: 8),
              if (download == null && !installed)
                FilledButton.tonalIcon(
                  onPressed: () => _confirmAndDownloadPack(pack),
                  icon: const Icon(Icons.download_rounded, size: 18),
                  label: const Text(
                    'دانلود',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 12.5,
                    ),
                  ),
                ),
              if (download == null && installed) ...[
                if (!isActive)
                  TextButton(
                    onPressed: () => _manager.setActiveLanguage(pack.code),
                    child: const Text(
                      'فعال‌سازی',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 12,
                      ),
                    ),
                  ),
                IconButton(
                  tooltip: 'حذف',
                  icon: const Icon(
                    Icons.delete_outline_rounded,
                    color: JahatColors.destructive,
                    size: 21,
                  ),
                  onPressed: () => _confirmAndDeletePack(pack),
                ),
              ],
            ],
          ),
          if (download != null) ...[
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(
                value: download.fraction,
                minHeight: 7,
                backgroundColor: isDark ? Colors.white12 : Colors.black12,
                valueColor: const AlwaysStoppedAnimation<Color>(
                  JahatColors.primary,
                ),
              ),
            ),
            const SizedBox(height: 4),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Directionality(
                  textDirection: TextDirection.ltr,
                  child: Text(
                    '${formatBytesMiB(download.received)} / ${formatBytesMiB(download.total)}',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 11.5,
                      color: muted,
                    ),
                  ),
                ),
                TextButton(
                  onPressed: () => download.cancelToken.cancel('user'),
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
          if (errorMsg != null) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: Text(
                    errorMsg,
                    style: const TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12,
                      color: JahatColors.destructive,
                    ),
                  ),
                ),
                TextButton(
                  onPressed: () => _startPackDownload(pack),
                  child: const Text(
                    'تلاش مجدد',
                    style: TextStyle(fontFamily: 'IRANYekan'),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
