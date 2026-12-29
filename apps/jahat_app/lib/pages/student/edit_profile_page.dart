import 'dart:async';
import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/avatar_service.dart';
import 'package:jahat/utils/toast.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/duo_3d_action_button.dart';
import 'package:jahat/widgets/gamification/arcade_surface.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

/// Dedicated Edit Profile page mirroring the web settings form:
/// - Avatar image
/// - Full name (`name`)
/// - Phone number (`mobile`) with two-step OTP verification when changed
class EditProfilePage extends ConsumerStatefulWidget {
  const EditProfilePage({super.key});

  @override
  ConsumerState<EditProfilePage> createState() => _EditProfilePageState();
}

class _EditProfilePageState extends ConsumerState<EditProfilePage> {
  final _nameController = TextEditingController();
  final _mobileController = TextEditingController();
  final _otpController = TextEditingController();

  bool _initialized = false;
  bool _isUploadingAvatar = false;
  bool _isSaving = false;
  bool _isSendingOtp = false;
  bool _otpSent = false;
  String? _pendingMobile;
  String? _errorMessage;

  Timer? _resendTimer;
  int _resendSeconds = 0;

  @override
  void dispose() {
    _resendTimer?.cancel();
    _nameController.dispose();
    _mobileController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  void _syncControllersIfNeeded(String name, String mobile) {
    if (!_initialized) {
      _nameController.text = name;
      _mobileController.text = mobile;
      _initialized = true;
    }
  }

  String _extractErrorMessage(Object error, String fallback) {
    if (error is DioException) {
      final data = error.response?.data;
      if (data is Map) {
        final serverError = data['error'] ?? data['message'];
        if (serverError != null && serverError.toString().trim().isNotEmpty) {
          return serverError.toString().trim();
        }
      }
    }
    final text = error.toString().replaceFirst('Exception: ', '').trim();
    return text.isNotEmpty ? text : fallback;
  }

  String _normalizeMobile(String raw) {
    const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    final buffer = StringBuffer();
    for (final ch in raw.trim().replaceAll(RegExp(r'[\s-]'), '').split('')) {
      final pIdx = persianDigits.indexOf(ch);
      if (pIdx != -1) {
        buffer.write(pIdx);
        continue;
      }
      final aIdx = arabicDigits.indexOf(ch);
      if (aIdx != -1) {
        buffer.write(aIdx);
        continue;
      }
      buffer.write(ch);
    }
    return buffer.toString();
  }

  String _normalizeDigits(String raw) => _normalizeMobile(raw);

  void _startResendCooldown() {
    _resendTimer?.cancel();
    setState(() => _resendSeconds = 60);
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_resendSeconds <= 1) {
        timer.cancel();
        setState(() => _resendSeconds = 0);
      } else {
        setState(() => _resendSeconds--);
      }
    });
  }

  Future<void> _pickAndUploadAvatar() async {
    if (_isUploadingAvatar || !mounted) return;
    final ImageSource? source = await showModalBottomSheet<ImageSource>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (BuildContext ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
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
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 44,
                      height: 4.5,
                      decoration: BoxDecoration(
                        color: isDark ? Colors.white24 : Colors.black12,
                        borderRadius: BorderRadius.circular(3),
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      'انتخاب تصویر پروفایل',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontWeight: FontWeight.w800,
                        fontSize: 16,
                      ),
                    ),
                    const SizedBox(height: 12),
                    _buildSheetOption(
                      icon: Icons.photo_library_rounded,
                      label: 'انتخاب تصویر از گالری',
                      isDark: isDark,
                      onTap: () => Navigator.of(ctx).pop(ImageSource.gallery),
                    ),
                    if (!kIsWeb) ...[
                      const SizedBox(height: 8),
                      _buildSheetOption(
                        icon: Icons.camera_alt_rounded,
                        label: 'گرفتن عکس با دوربین',
                        isDark: isDark,
                        onTap: () => Navigator.of(ctx).pop(ImageSource.camera),
                      ),
                    ],
                    const SizedBox(height: 6),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );

    if (source == null || !mounted) return;
    final picker = ImagePicker();
    try {
      final XFile? image = await picker.pickImage(
        source: source,
        imageQuality: 70,
      );
      if (image == null || !mounted) return;
      final dynamic fileData = kIsWeb ? await image.readAsBytes() : image.path;

      setState(() => _isUploadingAvatar = true);
      final apiService = ref.read(apiServiceProvider);
      final response = await apiService.uploadAvatar(fileData);
      final uploadedUrl = AvatarService().extractAvatarFromUploadResponse(
        response,
      );
      final userNotifier = ref.read(userProviderNotifier.notifier);
      if (uploadedUrl != null) {
        await userNotifier.applyUploadedAvatar(uploadedUrl);
      } else {
        await userNotifier.refreshUserData();
      }
      await DefaultCacheManager().emptyCache();
      if (!mounted) return;
      await AppNotifier.showToastFancy(
        context,
        message: 'تصویر پروفایل با موفقیت به‌روزرسانی شد',
        type: NoticeType.success,
      );
    } catch (e) {
      if (!mounted) return;
      await AppNotifier.showToastFancy(
        context,
        message: _extractErrorMessage(
          e,
          'آپلود تصویر ناموفق بود. لطفاً دوباره تلاش کنید.',
        ),
        type: NoticeType.error,
      );
    } finally {
      if (mounted) {
        setState(() => _isUploadingAvatar = false);
      }
    }
  }

  Future<void> _sendOtpForMobile(String mobile) async {
    setState(() {
      _isSendingOtp = true;
      _errorMessage = null;
    });
    try {
      final apiService = ref.read(apiServiceProvider);
      await apiService.auth.sendOtp(mobile: mobile, flow: 'register');
      if (!mounted) return;
      setState(() {
        _otpSent = true;
        _pendingMobile = mobile;
      });
      _startResendCooldown();
      await AppNotifier.showToastFancy(
        context,
        message: 'کد تایید به شماره جدید ارسال شد',
        type: NoticeType.success,
      );
    } catch (e) {
      if (!mounted) return;
      final msg = _extractErrorMessage(
        e,
        'ارسال کد تایید ناموفق بود. لطفاً دوباره تلاش کنید.',
      );
      setState(() => _errorMessage = msg);
      await AppNotifier.showToastFancy(
        context,
        message: msg,
        type: NoticeType.error,
      );
    } finally {
      if (mounted) {
        setState(() => _isSendingOtp = false);
      }
    }
  }

  Future<void> _handleSave() async {
    if (_isSaving || _isSendingOtp) return;
    final user = ref.read(userProviderNotifier).userData;
    if (user == null) return;

    final name = _nameController.text.trim();
    final mobile = _normalizeMobile(_mobileController.text);
    final currentMobile = _normalizeMobile(user.mobile);
    final mobileChanged = mobile.isNotEmpty && mobile != currentMobile;

    setState(() => _errorMessage = null);

    if (name.isEmpty) {
      setState(() => _errorMessage = 'نام و نام خانوادگی نمی‌تواند خالی باشد.');
      return;
    }

    if (mobile.isEmpty || !RegExp(r'^09\d{9}$').hasMatch(mobile)) {
      setState(
        () => _errorMessage = 'فرمت شماره موبایل نامعتبر است (مثال: 09123456789).',
      );
      return;
    }

    if (mobileChanged) {
      if (!_otpSent || _pendingMobile != mobile) {
        await _sendOtpForMobile(mobile);
        return;
      }

      final otpCode = _normalizeDigits(_otpController.text);
      if (otpCode.length < 4) {
        setState(() => _errorMessage = 'کد تایید ارسال شده را کامل وارد کنید.');
        return;
      }

      await _submitUpdate(name: name, mobile: mobile, otpCode: otpCode);
      return;
    }

    await _submitUpdate(name: name);
  }

  Future<void> _submitUpdate({
    required String name,
    String? mobile,
    String? otpCode,
  }) async {
    setState(() {
      _isSaving = true;
      _errorMessage = null;
    });
    try {
      await ref.read(userProviderNotifier.notifier).updateProfile(
            name: name,
            mobile: mobile,
            otpCode: otpCode,
          );
      if (!mounted) return;
      _resendTimer?.cancel();
      setState(() {
        _otpSent = false;
        _pendingMobile = null;
        _otpController.clear();
      });
      await AppNotifier.showToastFancy(
        context,
        message: 'اطلاعات کاربری با موفقیت به‌روزرسانی شد',
        type: NoticeType.success,
      );
      if (mounted && context.canPop()) {
        context.pop();
      }
    } catch (e) {
      if (!mounted) return;
      final msg = _extractErrorMessage(
        e,
        'خطا در به‌روزرسانی اطلاعات کاربری',
      );
      setState(() => _errorMessage = msg);
      await AppNotifier.showToastFancy(
        context,
        message: msg,
        type: NoticeType.error,
      );
    } finally {
      if (mounted) {
        setState(() => _isSaving = false);
      }
    }
  }

  Widget _buildSheetOption({
    required IconData icon,
    required String label,
    required bool isDark,
    required VoidCallback onTap,
  }) {
    return ArcadePressableCard(
      isDark: isDark,
      onTap: onTap,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              color: JahatColors.primary.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(11),
            ),
            child: Icon(icon, color: JahatColors.primary, size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              label,
              style: const TextStyle(
                fontFamily: 'IRANYekan',
                fontWeight: FontWeight.w700,
                fontSize: 14,
              ),
            ),
          ),
          Icon(
            Icons.arrow_forward_ios_rounded,
            size: 14,
            color: isDark
                ? JahatColors.mutedForegroundDark
                : JahatColors.mutedForeground,
          ),
        ],
      ),
    );
  }

  Widget _buildAvatarImage({
    required BuildContext context,
    required String? userAvatar,
    required String userName,
  }) {
    final fallback = CircleAvatar(
      radius: 48,
      backgroundColor: JahatColors.primary.withValues(alpha: 0.12),
      child: Text(
        userName.isNotEmpty ? userName[0].toUpperCase() : 'U',
        style: Theme.of(context).textTheme.displaySmall!.copyWith(
              color: JahatColors.primary,
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.w900,
            ),
      ),
    );

    if (userAvatar == null || userAvatar.trim().isEmpty) {
      return fallback;
    }

    final trimmed = userAvatar.trim();
    if (!kIsWeb &&
        (trimmed.startsWith('/') ||
            trimmed.startsWith('file://') ||
            trimmed.contains('\\')) &&
        !trimmed.startsWith('/api') &&
        !trimmed.startsWith('/images')) {
      final localPath =
          trimmed.startsWith('file://') ? trimmed.substring(7) : trimmed;
      final file = File(localPath);
      if (file.existsSync()) {
        return Image.file(
          file,
          width: 96,
          height: 96,
          fit: BoxFit.cover,
          errorBuilder: (_, _, _) => fallback,
        );
      }
    }

    final resolved =
        AvatarService().resolveCanonicalAvatarUrl(trimmed) ?? trimmed;

    return CachedNetworkImage(
      imageUrl: resolved,
      width: 96,
      height: 96,
      fit: BoxFit.cover,
      placeholder: (context, url) => const JahatSkeleton.circle(size: 96),
      errorWidget: (context, url, error) => fallback,
    );
  }

  @override
  Widget build(BuildContext context) {
    final userState = ref.watch(userProviderNotifier);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final user = userState.userData;

    if (userState.isLoading && user == null) {
      return const MoodScope(
        mood: JahatMood.study,
        child: Template(
          pageTitle: 'ویرایش پروفایل',
          showBackButton: true,
          child: LoadingState.profile(),
        ),
      );
    }

    if (user == null) {
      return MoodScope(
        mood: JahatMood.study,
        child: Template(
          pageTitle: 'ویرایش پروفایل',
          showBackButton: true,
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(
                    Icons.error_outline_rounded,
                    size: 56,
                    color: JahatColors.destructive,
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'خطا در بارگذاری اطلاعات حساب کاربری',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 18),
                  FilledButton.icon(
                    onPressed: () => unawaited(
                      ref.read(userProviderNotifier.notifier).refreshUserData(),
                    ),
                    icon: const Icon(Icons.refresh_rounded),
                    label: const Text(
                      'تلاش مجدد',
                      style: TextStyle(fontFamily: 'IRANYekan'),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    _syncControllersIfNeeded(user.name, user.mobile);
    final currentMobile = _normalizeMobile(user.mobile);
    final typedMobile = _normalizeMobile(_mobileController.text);
    final isMobileChanged = typedMobile != currentMobile;

    return MoodScope(
      mood: JahatMood.study,
      child: Template(
        pageTitle: 'ویرایش پروفایل',
        showBackButton: true,
        backgroundColor: ArcadeTokens.canvasBase(JahatMood.study, isDark),
        child: Stack(
          children: [
            Positioned.fill(
              child: JahatMoodBackdrop(mood: JahatMood.study, isDark: isDark),
            ),
            SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 680),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Avatar card
                      SanctuaryTactileCard(
                        isDark: isDark,
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          children: [
                            GestureDetector(
                              onTap: _isUploadingAvatar
                                  ? null
                                  : _pickAndUploadAvatar,
                              child: Stack(
                                alignment: Alignment.center,
                                children: [
                                  Container(
                                    width: 106,
                                    height: 106,
                                    padding: const EdgeInsets.all(4),
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: isDark
                                          ? JahatColors.cardDark
                                          : Colors.white,
                                      border: Border.all(
                                        color: JahatColors.primary,
                                        width: 3,
                                      ),
                                    ),
                                    child: ClipOval(
                                      child: _buildAvatarImage(
                                        context: context,
                                        userAvatar: user.avatar,
                                        userName: user.name,
                                      ),
                                    ),
                                  ),
                                  if (_isUploadingAvatar)
                                    Container(
                                      width: 106,
                                      height: 106,
                                      decoration: const BoxDecoration(
                                        color: Colors.black54,
                                        shape: BoxShape.circle,
                                      ),
                                      child: const Center(
                                        child: SizedBox(
                                          width: 32,
                                          height: 32,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 3,
                                            color: Colors.white,
                                          ),
                                        ),
                                      ),
                                    ),
                                  if (!_isUploadingAvatar)
                                    Positioned(
                                      bottom: 2,
                                      right: 2,
                                      child: Container(
                                        padding: const EdgeInsets.all(7),
                                        decoration: BoxDecoration(
                                          color: JahatColors.primary,
                                          shape: BoxShape.circle,
                                          border: Border.all(
                                            color: isDark
                                                ? JahatColors.cardDark
                                                : Colors.white,
                                            width: 2.5,
                                          ),
                                        ),
                                        child: const Icon(
                                          Icons.camera_alt_rounded,
                                          size: 16,
                                          color: Colors.white,
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 10),
                            Text(
                              'تصویر پروفایل (فرمت‌های رایج تصویر)',
                              style: TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 11.5,
                                color: isDark
                                    ? JahatColors.mutedForegroundDark
                                    : JahatColors.mutedForeground,
                              ),
                            ),
                            const SizedBox(height: 12),
                            SizedBox(
                              width: 200,
                              child: Duo3DActionButton(
                                label: _isUploadingAvatar
                                    ? 'در حال آپلود...'
                                    : 'تغییر تصویر',
                                icon: Icons.camera_alt_rounded,
                                isLoading: _isUploadingAvatar,
                                backgroundColor: JahatColors.primary,
                                lipColor: const Color(0xFF1E2696),
                                textColor: Colors.white,
                                fontSize: 13.5,
                                borderRadius: 14,
                                onTap: _isUploadingAvatar
                                    ? null
                                    : _pickAndUploadAvatar,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),

                      // Editable info card (matches web settings form)
                      SanctuaryTactileCard(
                        isDark: isDark,
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Text(
                              'اطلاعات حساب کاربری',
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: isDark
                                    ? JahatColors.foregroundDark
                                    : JahatColors.foreground,
                              ),
                            ),
                            const SizedBox(height: 16),

                            if (_errorMessage != null) ...[
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: JahatColors.destructive
                                      .withValues(alpha: 0.1),
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(
                                    color: JahatColors.destructive
                                        .withValues(alpha: 0.35),
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(
                                      Icons.error_outline_rounded,
                                      size: 20,
                                      color: JahatColors.destructive,
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        _errorMessage!,
                                        style: const TextStyle(
                                          fontFamily: 'IRANSans',
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w700,
                                          color: JahatColors.destructive,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 14),
                            ],

                            // Full Name
                            _fieldLabel('نام و نام خانوادگی', isDark),
                            const SizedBox(height: 6),
                            TextField(
                              controller: _nameController,
                              textInputAction: TextInputAction.next,
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontWeight: FontWeight.w700,
                                color: isDark
                                    ? JahatColors.foregroundDark
                                    : JahatColors.foreground,
                              ),
                              decoration: _inputDecoration(
                                hint: 'نام و نام خانوادگی خود را وارد کنید',
                                icon: Icons.person_outline_rounded,
                                isDark: isDark,
                              ),
                            ),
                            const SizedBox(height: 16),

                            // Phone Number (LTR isolated per repo RTL guardrails)
                            _fieldLabel('شماره موبایل', isDark),
                            const SizedBox(height: 6),
                            Directionality(
                              textDirection: TextDirection.ltr,
                              child: TextField(
                                controller: _mobileController,
                                keyboardType: TextInputType.phone,
                                inputFormatters: [
                                  FilteringTextInputFormatter.allow(
                                    RegExp(r'[0-9۰-۹٠-٩]'),
                                  ),
                                  LengthLimitingTextInputFormatter(11),
                                ],
                                onChanged: (value) {
                                  final normalized = _normalizeMobile(value);
                                  if (_otpSent &&
                                      _pendingMobile != normalized) {
                                    _resendTimer?.cancel();
                                    setState(() {
                                      _otpSent = false;
                                      _pendingMobile = null;
                                      _otpController.clear();
                                      _resendSeconds = 0;
                                    });
                                  } else {
                                    setState(() {});
                                  }
                                },
                                style: TextStyle(
                                  fontFamily: 'IRANYekan',
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 1.0,
                                  color: isDark
                                      ? JahatColors.foregroundDark
                                      : JahatColors.foreground,
                                ),
                                decoration: _inputDecoration(
                                  hint: '09123456789',
                                  icon: Icons.phone_android_rounded,
                                  isDark: isDark,
                                ),
                              ),
                            ),
                            if (isMobileChanged && !_otpSent) ...[
                              const SizedBox(height: 8),
                              Text(
                                'برای تغییر شماره موبایل، ابتدا یک کد تایید به شماره جدید ارسال می‌شود.',
                                style: TextStyle(
                                  fontFamily: 'IRANSans',
                                  fontSize: 11.5,
                                  color: isDark
                                      ? JahatColors.mutedForegroundDark
                                      : JahatColors.mutedForeground,
                                ),
                              ),
                            ],

                            // Two-step OTP field shown after OTP dispatch
                            if (_otpSent && isMobileChanged) ...[
                              const SizedBox(height: 18),
                              _fieldLabel(
                                'کد تایید ارسال‌شده به شماره جدید',
                                isDark,
                              ),
                              const SizedBox(height: 6),
                              Directionality(
                                textDirection: TextDirection.ltr,
                                child: TextField(
                                  controller: _otpController,
                                  keyboardType: TextInputType.number,
                                  textAlign: TextAlign.center,
                                  inputFormatters: [
                                    FilteringTextInputFormatter.allow(
                                      RegExp(r'[0-9۰-۹٠-٩]'),
                                    ),
                                    LengthLimitingTextInputFormatter(6),
                                  ],
                                  style: TextStyle(
                                    fontFamily: 'IRANYekan',
                                    fontSize: 18,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: 6,
                                    color: isDark
                                        ? JahatColors.foregroundDark
                                        : JahatColors.foreground,
                                  ),
                                  decoration: _inputDecoration(
                                    hint: '------',
                                    icon: Icons.lock_outline_rounded,
                                    isDark: isDark,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 8),
                              Align(
                                alignment: AlignmentDirectional.centerStart,
                                child: TextButton.icon(
                                  onPressed: (_resendSeconds > 0 ||
                                          _isSendingOtp ||
                                          _pendingMobile == null)
                                      ? null
                                      : () => _sendOtpForMobile(
                                            _pendingMobile!,
                                          ),
                                  icon: _isSendingOtp
                                      ? const SizedBox(
                                          width: 16,
                                          height: 16,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                          ),
                                        )
                                      : const Icon(
                                          Icons.refresh_rounded,
                                          size: 18,
                                        ),
                                  label: Text(
                                    _resendSeconds > 0
                                        ? 'ارسال مجدد کد ($_resendSeconds ثانیه)'
                                        : 'ارسال مجدد کد تایید',
                                    style: const TextStyle(
                                      fontFamily: 'IRANYekan',
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ),
                            ],

                            const SizedBox(height: 22),
                            Duo3DActionButton(
                              label: _isSendingOtp
                                  ? 'در حال ارسال کد تایید...'
                                  : _isSaving
                                      ? 'در حال ثبت تغییرات...'
                                      : (isMobileChanged && !_otpSent)
                                          ? 'ارسال کد تایید شماره جدید'
                                          : 'ثبت و به‌روزرسانی تغییرات',
                              icon: (isMobileChanged && !_otpSent)
                                  ? Icons.sms_outlined
                                  : Icons.check_circle_outline_rounded,
                              isLoading: _isSaving || _isSendingOtp,
                              backgroundColor: JahatColors.primary,
                              lipColor: const Color(0xFF1E2696),
                              textColor: Colors.white,
                              fontSize: 14.5,
                              borderRadius: 16,
                              onTap: (_isSaving || _isSendingOtp)
                                  ? null
                                  : _handleSave,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _fieldLabel(String text, bool isDark) {
    return Text(
      text,
      style: TextStyle(
        fontFamily: 'IRANYekan',
        fontSize: 12.5,
        fontWeight: FontWeight.w700,
        color: isDark
            ? JahatColors.mutedForegroundDark
            : JahatColors.mutedForeground,
      ),
    );
  }

  InputDecoration _inputDecoration({
    required String hint,
    required IconData icon,
    required bool isDark,
  }) {
    return InputDecoration(
      hintText: hint,
      prefixIcon: Icon(icon, color: JahatColors.primary, size: 20),
      filled: true,
      fillColor: isDark
          ? Colors.white.withValues(alpha: 0.04)
          : const Color(0xFFF8FAFC),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: ArcadeTokens.cardBorder(isDark)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: ArcadeTokens.cardBorder(isDark)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: JahatColors.primary, width: 2),
      ),
    );
  }
}
