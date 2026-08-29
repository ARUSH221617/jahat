import 'dart:io';

import 'package:jahat/provider/theme_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/avatar_service.dart';
import 'package:jahat/services/cache_service.dart';
import 'package:jahat/utils/toast.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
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
      AppNotifier.showToastFancy(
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
      final uploadedAvatarUrl =
          AvatarService().extractAvatarFromUploadResponse(response);

      if (uploadedAvatarUrl != null) {
        await userNotifier.applyUploadedAvatar(uploadedAvatarUrl);
      } else {
        await userNotifier.refreshUserData();
      }

      await DefaultCacheManager().emptyCache();

      if (!mounted) return;
      AppNotifier.showToastFancy(
        context,
        message: 'آواتار با موفقیت آپلود شد',
        type: NoticeType.success,
      );
    } catch (e) {
      if (previousAvatar != null && previousAvatar.isNotEmpty) {
        final currentUser = ref.read(userProviderNotifier).userData;
        if (currentUser != null) {
          userNotifier
              .updateUserData(currentUser.copyWith(avatar: previousAvatar));
        }
      }

      if (!mounted) return;
      AppNotifier.showToastFancy(
        context,
        message: 'آپلود آواتار ناموفق بود. لطفاً دوباره تلاش کنید.',
        type: NoticeType.error,
      );
      _showAvatarRetryDialog();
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

  Future<void> uploadAvatar() async {
    // For web, we'll show both options in a dialog
    if (kIsWeb) {
      await showDialog(
        context: context,
        builder: (BuildContext context) {
          return AlertDialog(
            title: const Text('انتخاب تصویر آواتار'),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ListTile(
                  leading: const Icon(Icons.image_outlined),
                  title: const Text('انتخاب از گالری'),
                  onTap: () {
                    Navigator.of(context).pop();
                    _selectImage(ImageSource.gallery);
                  },
                ),
                ListTile(
                  leading: const Icon(Icons.camera_alt_outlined),
                  title: const Text('گرفتن عکس جدید'),
                  onTap: () {
                    Navigator.of(context).pop();
                    _selectImage(ImageSource.camera);
                  },
                ),
              ],
            ),
          );
        },
      );
    } else {
      // For mobile, we'll use the image picker's built-in dialog
      await _selectImage(ImageSource.gallery);
    }
  }

  @override
  Widget build(BuildContext context) {
    final userState = ref.watch(userProviderNotifier);
    final themeMode = ref.watch(themeProvider);

    final user = userState.userData;
    final userName = user?.name ?? 'نام کاربر';
    final userAvatar = user?.avatar;

    return Template(
      pageTitle: 'تنظیمات',
      showBackButton: true,
      child: Center(
        child: Column(
          children: [
            const SizedBox(height: 16),
            GestureDetector(
              onTap: _isUploadingAvatar ? null : uploadAvatar,
              child: Container(
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: Theme.of(context).colorScheme.primary,
                    width: 2,
                  ),
                ),
                child: userAvatar != null && userAvatar.isNotEmpty
                    ? CircleAvatar(
                        radius: 50,
                        backgroundImage: userAvatar.startsWith('/')
                            ? FileImage(File(userAvatar))
                            : NetworkImage(userAvatar),
                      )
                    : CircleAvatar(
                        radius: 50,
                        backgroundColor: Theme.of(
                          context,
                        ).colorScheme.primary.withAlpha(26),
                        child: Text(
                          userName.isNotEmpty ? userName[0].toUpperCase() : 'U',
                          style: Theme.of(context)
                              .textTheme
                              .displaySmall!
                              .copyWith(
                                color: Theme.of(context).colorScheme.primary,
                                fontWeight: FontWeight.bold,
                              ),
                        ),
                      ),
              ),
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _isUploadingAvatar ? null : uploadAvatar,
              icon: const Icon(Icons.camera_alt_outlined),
              label:
                  Text(_isUploadingAvatar ? 'در حال آپلود...' : 'تغییر آواتار'),
              style: FilledButton.styleFrom(
                backgroundColor: Theme.of(context).colorScheme.primary,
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
          ],
        ),
      ),
    );
  }
}
