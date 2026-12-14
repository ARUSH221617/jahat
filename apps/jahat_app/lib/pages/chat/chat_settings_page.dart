import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:jahat/provider/chat_settings_provider.dart';
import 'package:jahat/provider/theme_provider.dart';
import 'package:jahat/widgets/template.dart';

/// Page for configuring chat privacy, contacts synchronization,
/// notifications, and display preferences. Accessible at `/setting/chat` and `/settings/chat`.
class ChatSettingsPage extends ConsumerWidget {
  const ChatSettingsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(chatSettingsProvider);
    final notifier = ref.read(chatSettingsProvider.notifier);
    final chatState = ref.watch(chatProvider);
    final themeMode = ref.watch(themeProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Template(
      pageTitle: 'تنظیمات گفتگو',
      showBackButton: true,
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _buildSectionHeader(
                context,
                icon: Icons.shield_outlined,
                title: 'حریم خصوصی و امنیت',
              ),
              const SizedBox(height: 8),
              _buildCard(
                isDark: isDark,
                children: [
                  _buildPrivacySelectorTile(
                    context: context,
                    icon: Icons.visibility_outlined,
                    title: 'آخرین بازدید و وضعیت آنلاین',
                    subtitle: 'چه کسانی وضعیت آنلاین بودن شما را ببینند',
                    value: settings.lastSeenPrivacy,
                    onChanged: notifier.setLastSeenPrivacy,
                  ),
                  const Divider(height: 1),
                  _buildPrivacySelectorTile(
                    context: context,
                    icon: Icons.phone_android_rounded,
                    title: 'نمایش شماره موبایل',
                    subtitle: 'چه کسانی شماره تلفن شما را در گفتگو ببینند',
                    value: settings.phoneNumberPrivacy,
                    onChanged: notifier.setPhoneNumberPrivacy,
                  ),
                  const Divider(height: 1),
                  _buildPrivacySelectorTile(
                    context: context,
                    icon: Icons.lock_person_outlined,
                    title: 'دریافت پیام خصوصی',
                    subtitle: 'چه کسانی بتوانند گفتگوی خصوصی با شما آغاز کنند',
                    value: settings.directMessagePrivacy,
                    onChanged: notifier.setDirectMessagePrivacy,
                  ),
                  const Divider(height: 1),
                  _buildPrivacySelectorTile(
                    context: context,
                    icon: Icons.group_add_outlined,
                    title: 'دعوت به گروه‌ها',
                    subtitle: 'چه کسانی بتوانند شما را به گروه‌ها اضافه کنند',
                    value: settings.groupInvitePrivacy,
                    onChanged: notifier.setGroupInvitePrivacy,
                  ),
                  const Divider(height: 1),
                  SwitchListTile(
                    secondary: Icon(
                      Icons.done_all_rounded,
                      color: JahatColors.primary,
                    ),
                    title: const Text(
                      'تأییدیه خواندن پیام‌ها',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    subtitle: const Text(
                      'نمایش تیک دوم هنگام مطالعه پیام‌های دریافتی',
                      style: TextStyle(fontFamily: 'IRANSans', fontSize: 12),
                    ),
                    value: settings.readReceiptsEnabled,
                    onChanged: notifier.setReadReceiptsEnabled,
                  ),
                ],
              ),

              const SizedBox(height: 20),
              _buildSectionHeader(
                context,
                icon: Icons.contacts_outlined,
                title: 'مخاطبین و همگام‌سازی',
              ),
              const SizedBox(height: 8),
              _buildCard(
                isDark: isDark,
                children: [
                  SwitchListTile(
                    secondary: Icon(
                      Icons.sync_rounded,
                      color: JahatColors.primary,
                    ),
                    title: const Text(
                      'همگام‌سازی خودکار مخاطبین',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    subtitle: const Text(
                      'یافتن مخاطبین دفترچه تلفن که در جهت عضو هستند با شماره موبایل',
                      style: TextStyle(fontFamily: 'IRANSans', fontSize: 12),
                    ),
                    value: settings.syncContactsEnabled,
                    onChanged: notifier.setSyncContactsEnabled,
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: Icon(
                      Icons.person_search_rounded,
                      color: JahatColors.primary,
                    ),
                    title: const Text(
                      'به‌روزرسانی مخاطبین عضو در جهت',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    subtitle: Text(
                      '${chatState.contacts.length} مخاطب عضو ذخیره شده است',
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 12,
                      ),
                    ),
                    trailing: chatState.isSyncingContacts
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.refresh_rounded),
                    onTap: chatState.isSyncingContacts
                        ? null
                        : () async {
                            final synced = await ref
                                .read(chatProvider.notifier)
                                .syncContactsFromDevice(
                                  requestPermission: true,
                                );
                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    'همگام‌سازی انجام شد (${synced.length} مخاطب عضو)',
                                    style: const TextStyle(
                                      fontFamily: 'IRANSans',
                                    ),
                                  ),
                                ),
                              );
                            }
                          },
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(
                      Icons.delete_sweep_outlined,
                      color: Colors.redAccent,
                    ),
                    title: const Text(
                      'حذف مخاطبین همگام‌سازی شده',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        color: Colors.redAccent,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    subtitle: const Text(
                      'پاک کردن لیست مخاطبین ذخیره شده در برنامه',
                      style: TextStyle(fontFamily: 'IRANSans', fontSize: 12),
                    ),
                    onTap: () async {
                      await ref
                          .read(chatProvider.notifier)
                          .clearSyncedContacts();
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text(
                              'مخاطبین ذخیره شده پاک شدند',
                              style: TextStyle(fontFamily: 'IRANSans'),
                            ),
                          ),
                        );
                      }
                    },
                  ),
                ],
              ),

              const SizedBox(height: 20),
              _buildSectionHeader(
                context,
                icon: Icons.tune_rounded,
                title: 'اعلان‌ها و ظاهر گفتگو',
              ),
              const SizedBox(height: 8),
              _buildCard(
                isDark: isDark,
                children: [
                  SwitchListTile(
                    secondary: Icon(
                      Icons.notifications_active_outlined,
                      color: JahatColors.primary,
                    ),
                    title: const Text(
                      'اعلان گفتگوهای خصوصی',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    value: settings.privateChatNotifications,
                    onChanged: notifier.setPrivateChatNotifications,
                  ),
                  const Divider(height: 1),
                  SwitchListTile(
                    secondary: Icon(
                      Icons.campaign_outlined,
                      color: JahatColors.primary,
                    ),
                    title: const Text(
                      'اعلان گروه‌ها و کانال‌ها',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    value: settings.groupChatNotifications,
                    onChanged: notifier.setGroupChatNotifications,
                  ),
                  const Divider(height: 1),
                  SwitchListTile(
                    secondary: Icon(
                      Icons.keyboard_return_rounded,
                      color: JahatColors.primary,
                    ),
                    title: const Text(
                      'ارسال پیام با کلید Enter',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    value: settings.sendByEnter,
                    onChanged: notifier.setSendByEnter,
                  ),
                  const Divider(height: 1),
                  SwitchListTile(
                    secondary: Icon(
                      Icons.dark_mode_outlined,
                      color: JahatColors.primary,
                    ),
                    title: const Text(
                      'حالت تاریک',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    value: themeMode == ThemeMode.dark,
                    onChanged: (val) {
                      ref.read(themeProvider.notifier).toggleTheme(val);
                    },
                  ),
                  const Divider(height: 1),
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 12,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'اندازه متن پیام‌ها',
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            Text(
                              '${settings.messageFontSize.toInt()}',
                              style: const TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 13,
                                fontWeight: FontWeight.bold,
                                color: JahatColors.primary,
                              ),
                            ),
                          ],
                        ),
                        Slider(
                          value: settings.messageFontSize,
                          min: 12.0,
                          max: 20.0,
                          divisions: 8,
                          activeColor: JahatColors.primary,
                          onChanged: notifier.setMessageFontSize,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSectionHeader(
    BuildContext context, {
    required IconData icon,
    required String title,
  }) {
    return Row(
      children: [
        Icon(icon, size: 18, color: JahatColors.primary),
        const SizedBox(width: 8),
        Text(
          title,
          style: const TextStyle(
            fontFamily: 'IRANYekan',
            fontSize: 15,
            fontWeight: FontWeight.bold,
          ),
        ),
      ],
    );
  }

  Widget _buildCard({required bool isDark, required List<Widget> children}) {
    return Material(
      color: isDark ? JahatColors.cardDark : Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: isDark ? JahatColors.borderDark : JahatColors.border,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(children: children),
    );
  }

  Widget _buildPrivacySelectorTile({
    required BuildContext context,
    required IconData icon,
    required String title,
    required String subtitle,
    required ChatPrivacyLevel value,
    required ValueChanged<ChatPrivacyLevel> onChanged,
  }) {
    return ListTile(
      leading: Icon(icon, color: JahatColors.primary),
      title: Text(
        title,
        style: const TextStyle(
          fontFamily: 'IRANYekan',
          fontSize: 14,
          fontWeight: FontWeight.w600,
        ),
      ),
      subtitle: Text(
        subtitle,
        style: const TextStyle(fontFamily: 'IRANSans', fontSize: 11.5),
      ),
      trailing: DropdownButton<ChatPrivacyLevel>(
        value: value,
        underline: const SizedBox.shrink(),
        style: TextStyle(
          fontFamily: 'IRANSans',
          fontSize: 12.5,
          fontWeight: FontWeight.bold,
          color: JahatColors.primary,
        ),
        items: ChatPrivacyLevel.values
            .map(
              (lvl) => DropdownMenuItem(value: lvl, child: Text(lvl.labelFa)),
            )
            .toList(),
        onChanged: (selected) {
          if (selected != null) {
            onChanged(selected);
          }
        },
      ),
    );
  }
}
