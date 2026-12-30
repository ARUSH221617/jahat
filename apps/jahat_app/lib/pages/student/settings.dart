import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/pages/student/settings_developer_section.dart';
import 'package:jahat/provider/theme_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/ai/tinyasr_model_manager.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/avatar_service.dart';
import 'package:jahat/services/cache_service.dart';
import 'package:jahat/services/voice/wake_word_service.dart';
import 'package:jahat/utils/toast.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/duo_3d_action_button.dart';
import 'package:jahat/widgets/gamification/arcade_surface.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/settings_row.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

class SettingsPage extends ConsumerStatefulWidget {
  const SettingsPage({super.key});

  @override
  ConsumerState<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends ConsumerState<SettingsPage> {
  bool _isUploadingAvatar = false;
  dynamic _lastAvatarFileData;

  Future<void> _selectImage(ImageSource source) async {
    final ImagePicker picker = ImagePicker();
    try {
      final XFile? image = await picker.pickImage(
        source: source,
        imageQuality: 70,
      );

      if (image != null) {
        dynamic fileData;
        if (kIsWeb) {
          fileData = await image.readAsBytes();
        } else {
          fileData = image.path;
        }

        _lastAvatarFileData = fileData;
        await _uploadAvatarFile(fileData);
      }
    } catch (e) {
      if (!mounted) return;
      await AppNotifier.showToastFancy(
        context,
        message: 'خطا در انتخاب تصویر: ${e.toString()}',
        type: NoticeType.error,
      );
    }
  }

  Future<void> _uploadAvatarFile(dynamic fileData) async {
    final userNotifier = ref.read(userProviderNotifier.notifier);
    final previousAvatar = ref.read(userProviderNotifier).userData?.avatar;

    setState(() {
      _isUploadingAvatar = true;
    });

    try {
      final apiService = ref.read(apiServiceProvider);
      final response = await apiService.uploadAvatar(fileData);
      final uploadedAvatarUrl = AvatarService().extractAvatarFromUploadResponse(
        response,
      );

      if (uploadedAvatarUrl != null) {
        await userNotifier.applyUploadedAvatar(uploadedAvatarUrl);
      } else {
        await userNotifier.refreshUserData();
      }

      await DefaultCacheManager().emptyCache();

      if (!mounted) return;
      await AppNotifier.showToastFancy(
        context,
        message: 'آواتار با موفقیت آپلود شد',
        type: NoticeType.success,
      );
    } catch (e) {
      if (previousAvatar != null && previousAvatar.isNotEmpty) {
        final currentUser = ref.read(userProviderNotifier).userData;
        if (currentUser != null) {
          userNotifier.updateUserData(
            currentUser.copyWith(avatar: previousAvatar),
          );
        }
      }

      if (!mounted) return;
      await AppNotifier.showToastFancy(
        context,
        message: 'آپلود آواتار ناموفق بود. لطفاً دوباره تلاش کنید.',
        type: NoticeType.error,
      );
      await _showAvatarRetryDialog();
    } finally {
      if (mounted) {
        setState(() {
          _isUploadingAvatar = false;
        });
      }
    }
  }

  Future<void> _showAvatarRetryDialog() async {
    if (_lastAvatarFileData == null || !mounted) {
      return;
    }

    await showDialog(
      context: context,
      builder: (context) {
        final isDark = Theme.of(context).brightness == Brightness.dark;
        return AlertDialog(
          backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: BorderSide(color: ArcadeTokens.cardBorder(isDark), width: 2),
          ),
          title: const Text(
            'خطا در آپلود آواتار',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.w800,
            ),
          ),
          content: const Text(
            'آیا می‌خواهید دوباره تلاش کنید؟',
            style: TextStyle(fontFamily: 'IRANSans'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text(
                'انصراف',
                style: TextStyle(fontFamily: 'IRANYekan'),
              ),
            ),
            FilledButton(
              onPressed: () {
                Navigator.of(context).pop();
                _uploadAvatarFile(_lastAvatarFileData);
              },
              child: const Text(
                'تلاش مجدد',
                style: TextStyle(fontFamily: 'IRANYekan'),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildAvatarImage({
    required BuildContext context,
    required String? userAvatar,
    required String userName,
    required String? userId,
  }) {
    Widget fallback = CircleAvatar(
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
      final localPath = trimmed.startsWith('file://')
          ? trimmed.substring(7)
          : trimmed;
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

  Future<void> uploadAvatar() async {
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
                    const SizedBox(height: 8),
                    _buildSheetOption(
                      icon: Icons.camera_alt_rounded,
                      label: 'گرفتن عکس با دوربین',
                      isDark: isDark,
                      onTap: () => Navigator.of(ctx).pop(ImageSource.camera),
                    ),
                    const SizedBox(height: 6),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );

    if (source != null) {
      await _selectImage(source);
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

  @override
  Widget build(BuildContext context) {
    final userState = ref.watch(userProviderNotifier);
    final themeMode = ref.watch(themeProvider);
    final wakeWordState = ref.watch(wakeWordProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final user = userState.userData;
    if (userState.isLoading && user == null) {
      return const MoodScope(
        mood: JahatMood.study,
        child: Template(
          pageTitle: 'تنظیمات',
          showBackButton: true,
          child: LoadingState.profile(),
        ),
      );
    }

    final userName = user?.name ?? 'نام کاربر';
    final userAvatar = user?.avatar;

    return MoodScope(
      mood: JahatMood.study,
      child: Template(
        pageTitle: 'تنظیمات',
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
                      // Tactile Avatar Header Card
                      SanctuaryTactileCard(
                        isDark: isDark,
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          children: [
                            GestureDetector(
                              onTap: _isUploadingAvatar ? null : uploadAvatar,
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
                                        userAvatar: userAvatar,
                                        userName: userName,
                                        userId: user?.id?.toString(),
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
                              userName,
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontSize: 17,
                                fontWeight: FontWeight.w800,
                                color: isDark
                                    ? JahatColors.foregroundDark
                                    : JahatColors.foreground,
                              ),
                            ),
                            const SizedBox(height: 4),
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
                            const SizedBox(height: 14),
                            Wrap(
                              alignment: WrapAlignment.center,
                              spacing: 10,
                              runSpacing: 10,
                              children: [
                                SizedBox(
                                  width: 170,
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
                                        : uploadAvatar,
                                  ),
                                ),
                                SizedBox(
                                  width: 170,
                                  child: Duo3DActionButton(
                                    label: 'ویرایش اطلاعات',
                                    icon: Icons.edit_rounded,
                                    backgroundColor: isDark
                                        ? const Color(0xFF334155)
                                        : const Color(0xFFE2E8F0),
                                    lipColor: isDark
                                        ? const Color(0xFF1E293B)
                                        : const Color(0xFFCBD5E1),
                                    textColor: isDark
                                        ? Colors.white
                                        : JahatColors.foreground,
                                    fontSize: 13.5,
                                    borderRadius: 14,
                                    onTap: () => context.push('/profile/edit'),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),

                      // Preferences Section Card
                      _sectionLabel('ظاهر و صدا', isDark),
                      const SizedBox(height: 8),
                      SanctuaryTactileCard(
                        isDark: isDark,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 6,
                        ),
                        child: Column(
                          children: [
                            SettingsRow(
                              icon: themeMode == ThemeMode.dark
                                  ? Icons.dark_mode_rounded
                                  : Icons.light_mode_rounded,
                              iconColor: JahatColors.bossNode,
                              title: 'حالت تاریک',
                              subtitle: 'تغییر تم ظاهری برنامه',
                              isDark: isDark,
                              trailing: Switch(
                                value: themeMode == ThemeMode.dark,
                                onChanged: (value) {
                                  HapticFeedback.lightImpact();
                                  ref
                                      .read(themeProvider.notifier)
                                      .toggleTheme(value);
                                },
                              ),
                            ),
                            if (!kIsWeb && !Platform.isWindows) ...[
                              Divider(
                                height: 1,
                                color: ArcadeTokens.cardBorder(isDark),
                              ),
                              SettingsRow(
                                icon: Icons.mic_rounded,
                                iconColor: JahatColors.primary,
                                title: 'فرمان صوتی «جهت بیدار»',
                                subtitle: 'شنیدن فرمان و بیدار شدن پت همراه در پس‌زمینه',
                                isDark: isDark,
                                trailing: Switch(
                                  value: wakeWordState.isEnabled,
                                  onChanged: (value) async {
                                    await ref
                                        .read(wakeWordProvider.notifier)
                                        .setEnabled(value);
                                  },
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),

                      // Shortcuts Section Card
                      _sectionLabel('ارتباط و ذخیره‌سازی', isDark),
                      const SizedBox(height: 8),
                      SanctuaryTactileCard(
                        isDark: isDark,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 6,
                        ),
                        child: Column(
                          children: [
                            SettingsRow(
                              icon: Icons.chat_bubble_outline_rounded,
                              iconColor: const Color(0xFF0D9488),
                              title: 'تنظیمات گفتگو',
                              subtitle: 'مدیریت حریم خصوصی، وضعیت آنلاین، مخاطبین و اعلان‌های چت',
                              isDark: isDark,
                              onTap: () => context.push('/setting/chat'),
                            ),
                            Divider(
                              height: 1,
                              color: ArcadeTokens.cardBorder(isDark),
                            ),
                            SettingsRow(
                              icon: Icons.download_for_offline_rounded,
                              iconColor: JahatColors.gems,
                              title: 'مدیریت دانلودها و پخش آفلاین',
                              subtitle: 'مشاهده ویدیوهای ذخیره‌شده و فضای مصرفی دستگاه',
                              isDark: isDark,
                              onTap: () => context.push('/downloads'),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),
                      // AI Customization Section Card
                      _sectionLabel('هوش مصنوعی', isDark),
                      const SizedBox(height: 8),
                      SanctuaryTactileCard(
                        isDark: isDark,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 6,
                        ),
                        child: SettingsRow(
                          icon: Icons.auto_awesome_rounded,
                          iconColor: JahatColors.primary,
                          title: 'شخصی‌سازی هوش مصنوعی',
                          subtitle:
                              'مدیریت بسته‌های زبانی آفلاین و تشخیص خودکار زبان گفتار',
                          isDark: isDark,
                          onTap: () => context.push('/settings/ai'),
                        ),
                      ),
                      const SizedBox(height: 22),

                      // Tactile Clear Cache Button
                      Duo3DActionButton(
                        label: 'پاک کردن حافظه پنهان',
                        icon: Icons.delete_outline_rounded,
                        backgroundColor: JahatColors.destructive,
                        lipColor: const Color(0xFF991B1B),
                        textColor: Colors.white,
                        fontSize: 14.5,
                        borderRadius: 16,
                        onTap: () {
                          DefaultCacheManager().emptyCache();
                          CacheService().clearForUser(user?.id);
                          ref
                              .read(tinyAsrModelManagerProvider)
                              .clearAllModels()
                              .catchError((_) {});
                          AppNotifier.showToastFancy(
                            context,
                            message: 'حافظه پنهان پاک شد',
                            type: NoticeType.success,
                          );
                        },
                      ),
                      const SizedBox(height: 18),
                      const SettingsDeveloperSection(),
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

  Widget _sectionLabel(String text, bool isDark) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      child: Text(
        text,
        style: TextStyle(
          fontFamily: 'IRANYekan',
          fontSize: 13.5,
          fontWeight: FontWeight.w800,
          color: isDark
              ? JahatColors.mutedForegroundDark
              : JahatColors.mutedForeground,
        ),
      ),
    );
  }
}
