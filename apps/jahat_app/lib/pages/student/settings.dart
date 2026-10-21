import 'dart:io';

import 'package:jahat/provider/theme_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/avatar_service.dart';
import 'package:jahat/services/cache_service.dart';
import 'package:jahat/services/voice/wake_word_service.dart';
import 'package:jahat/utils/toast.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';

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
          // On web, read file as bytes since file path might not be accessible
          fileData = await image.readAsBytes();
        } else {
          // On mobile, pass the file path
          fileData = image.path;
        }

        _lastAvatarFileData = fileData;
        await _uploadAvatarFile(fileData);
      }
    } catch (e) {
      if (!mounted) return;
      // Handle permission or other errors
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
        return AlertDialog(
          title: const Text('خطا در آپلود آواتار'),
          content: const Text('آیا می‌خواهید دوباره تلاش کنید؟'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('انصراف'),
            ),
            FilledButton(
              onPressed: () {
                Navigator.of(context).pop();
                _uploadAvatarFile(_lastAvatarFileData);
              },
              child: const Text('تلاش مجدد'),
            ),
          ],
        );
      },
    );
  }

  ImageProvider? _getAvatarImageProvider(String? avatar) {
    if (avatar == null || avatar.trim().isEmpty) return null;
    final trimmed = avatar.trim();
    if (!kIsWeb &&
        (trimmed.startsWith('/') || trimmed.contains('\\')) &&
        !trimmed.startsWith('/api')) {
      final file = File(trimmed);
      if (file.existsSync()) {
        return FileImage(file);
      }
    }
    final resolved =
        AvatarService().resolveCanonicalAvatarUrl(trimmed) ?? trimmed;
    return NetworkImage(resolved);
  }

  Future<void> uploadAvatar() async {
    final ImageSource? source = await showModalBottomSheet<ImageSource>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (BuildContext ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
        return Material(
          color: isDark ? const Color(0xFF1E293B) : Colors.white,
          borderRadius: BorderRadius.circular(24),
          clipBehavior: Clip.antiAlias,
          child: Container(
            margin: const EdgeInsets.all(16),
            child: SafeArea(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const SizedBox(height: 8),
                  Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: isDark ? Colors.white24 : Colors.black12,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'انتخاب تصویر پروفایل',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontWeight: FontWeight.bold,
                      fontSize: 16,
                    ),
                  ),
                  const SizedBox(height: 8),
                  ListTile(
                    leading: Icon(
                      Icons.photo_library_rounded,
                      color: Theme.of(ctx).colorScheme.primary,
                    ),
                    title: const Text(
                      'انتخاب تصویر از گالری',
                      style: TextStyle(fontFamily: 'IRANYekan'),
                    ),
                    onTap: () => Navigator.of(ctx).pop(ImageSource.gallery),
                  ),
                  ListTile(
                    leading: Icon(
                      Icons.camera_alt_rounded,
                      color: Theme.of(ctx).colorScheme.primary,
                    ),
                    title: const Text(
                      'گرفتن عکس با دوربین',
                      style: TextStyle(fontFamily: 'IRANYekan'),
                    ),
                    onTap: () => Navigator.of(ctx).pop(ImageSource.camera),
                  ),
                  const SizedBox(height: 8),
                ],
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

  @override
  Widget build(BuildContext context) {
    final userState = ref.watch(userProviderNotifier);
    final themeMode = ref.watch(themeProvider);
    final wakeWordState = ref.watch(wakeWordProvider);

    final user = userState.userData;
    if (userState.isLoading && user == null) {
      return const Template(
        pageTitle: 'تنظیمات',
        showBackButton: true,
        child: LoadingState.profile(),
      );
    }

    final userName = user?.name ?? 'نام کاربر';
    final userAvatar = user?.avatar;
    final imageProvider = _getAvatarImageProvider(userAvatar);

    return Template(
      pageTitle: 'تنظیمات',
      showBackButton: true,
      child: SingleChildScrollView(
        child: Center(
          child: Column(
            children: [
              const SizedBox(height: 16),
              GestureDetector(
                onTap: _isUploadingAvatar ? null : uploadAvatar,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    Container(
                      width: 106,
                      height: 106,
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: Theme.of(context).colorScheme.primary,
                          width: 2.5,
                        ),
                      ),
                      child: ClipOval(
                        child: imageProvider != null
                            ? Image(
                                image: imageProvider,
                                width: 100,
                                height: 100,
                                fit: BoxFit.cover,
                                errorBuilder: (_, _, _) => CircleAvatar(
                                  radius: 50,
                                  backgroundColor: Theme.of(context)
                                      .colorScheme
                                      .primary
                                      .withAlpha(26),
                                  child: Text(
                                    userName.isNotEmpty
                                        ? userName[0].toUpperCase()
                                        : 'U',
                                    style: Theme.of(context)
                                        .textTheme
                                        .displaySmall!
                                        .copyWith(
                                          color: Theme.of(context)
                                              .colorScheme
                                              .primary,
                                          fontWeight: FontWeight.bold,
                                        ),
                                  ),
                                ),
                              )
                            : CircleAvatar(
                                radius: 50,
                                backgroundColor: Theme.of(context)
                                    .colorScheme
                                    .primary
                                    .withAlpha(26),
                                child: Text(
                                  userName.isNotEmpty
                                      ? userName[0].toUpperCase()
                                      : 'U',
                                  style: Theme.of(context)
                                      .textTheme
                                      .displaySmall!
                                      .copyWith(
                                        color: Theme.of(context)
                                            .colorScheme
                                            .primary,
                                        fontWeight: FontWeight.bold,
                                      ),
                                ),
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
                          padding: const EdgeInsets.all(6),
                          decoration: BoxDecoration(
                            color: Theme.of(context).colorScheme.primary,
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: Theme.of(context).scaffoldBackgroundColor,
                              width: 2,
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
              const SizedBox(height: 8),
              Text(
                'تصویر پروفایل (فرمت‌های رایج تصویر)',
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontSize: 12,
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: 12),
              FilledButton.icon(
                onPressed: _isUploadingAvatar ? null : uploadAvatar,
                icon: _isUploadingAvatar
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Icon(Icons.camera_alt_rounded, size: 18),
                label: Text(
                  _isUploadingAvatar ? 'در حال آپلود...' : 'تغییر تصویر',
                  style: const TextStyle(fontFamily: 'IRANYekan'),
                ),
                style: FilledButton.styleFrom(
                  backgroundColor: Theme.of(context).colorScheme.primary,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 20,
                    vertical: 10,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              const Divider(),
              const SizedBox(height: 16),
              ListTile(
                title: const Text('حالت تاریک'),
                trailing: Switch(
                  value: themeMode == ThemeMode.dark,
                  onChanged: (value) {
                    ref.read(themeProvider.notifier).toggleTheme(value);
                  },
                ),
              ),
              if (!kIsWeb && !Platform.isWindows) ...[
                const Divider(),
                ListTile(
                  leading: Icon(
                    Icons.mic_rounded,
                    color: Theme.of(context).colorScheme.primary,
                  ),
                  title: const Text(
                    'فرمان صوتی «جهت بیدار»',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  subtitle: const Text(
                    'شنیدن فرمان و بیدار شدن پت همراه در پس‌زمینه',
                    style: TextStyle(fontFamily: 'IRANYekan', fontSize: 12),
                  ),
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
              const Divider(),
              ListTile(
                leading: Icon(
                  Icons.chat_bubble_outline_rounded,
                  color: Theme.of(context).colorScheme.primary,
                ),
                title: const Text(
                  'تنظیمات گفتگو',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontWeight: FontWeight.bold,
                  ),
                ),
                subtitle: const Text(
                  'مدیریت حریم خصوصی، وضعیت آنلاین، مخاطبین و اعلان‌های چت',
                  style: TextStyle(fontFamily: 'IRANYekan', fontSize: 12),
                ),
                trailing: const Icon(Icons.arrow_forward_ios_rounded, size: 16),
                onTap: () => context.push('/setting/chat'),
              ),
              const Divider(),
              ListTile(
                leading: Icon(
                  Icons.download_for_offline_rounded,
                  color: Theme.of(context).colorScheme.primary,
                ),
                title: const Text(
                  'مدیریت دانلودها و پخش آفلاین',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontWeight: FontWeight.bold,
                  ),
                ),
                subtitle: const Text(
                  'مشاهده ویدیوهای ذخیره‌شده و فضای مصرفی دستگاه',
                  style: TextStyle(fontFamily: 'IRANYekan', fontSize: 12),
                ),
                trailing: const Icon(Icons.arrow_forward_ios_rounded, size: 16),
                onTap: () => context.push('/downloads'),
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: () {
                  DefaultCacheManager().emptyCache();
                  CacheService().clearForUser(user?.id);
                  AppNotifier.showToastFancy(
                    context,
                    message: 'حافظه پنهان پاک شد',
                    type: NoticeType.success,
                  );
                },
                icon: const Icon(Icons.delete_outline),
                label: const Text('پاک کردن حافظه پنهان'),
                style: FilledButton.styleFrom(
                  backgroundColor: Theme.of(context).colorScheme.error,
                ),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }
}
