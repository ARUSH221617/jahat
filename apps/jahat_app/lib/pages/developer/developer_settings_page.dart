import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/config/routes/developer_routes.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/widgets/gamification/arcade_surface.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/settings_row.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

class DeveloperSettingsPage extends ConsumerWidget {
  const DeveloperSettingsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!ref.watch(
      authStateProvider.select((auth) => auth.hasLocalDeveloperBadge),
    )) {
      return const SizedBox.shrink();
    }
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final divider = Divider(height: 1, color: ArcadeTokens.cardBorder(isDark));

    return MoodScope(
      mood: JahatMood.study,
      child: Template(
        pageTitle: 'توسعه‌دهنده',
        showBackButton: true,
        showBottomNav: false,
        showNotificationButton: false,
        backgroundColor: ArcadeTokens.canvasBase(JahatMood.study, isDark),
        child: Stack(
          children: [
            Positioned.fill(
              child: JahatMoodBackdrop(mood: JahatMood.study, isDark: isDark),
            ),
            SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 680),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'توسعه‌دهنده',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: 12),
                      SanctuaryTactileCard(
                        isDark: isDark,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 6,
                        ),
                        child: Column(
                          children: [
                            SettingsRow(
                              icon: Icons.receipt_long_outlined,
                              iconColor: JahatColors.primary,
                              title: 'گزارش‌های برنامه',
                              isDark: isDark,
                              onTap: () => context.push(developerLogsPath),
                            ),
                            divider,
                            SettingsRow(
                              icon: Icons.network_check_rounded,
                              iconColor: JahatColors.primary,
                              title: 'پایش درخواست‌های شبکه',
                              isDark: isDark,
                              onTap: () => context.push(developerNetworkPath),
                            ),
                            divider,
                            SettingsRow(
                              icon: Icons.sync_rounded,
                              iconColor: const Color(0xFF0D9488),
                              title: 'وضعیت شبکه و همگام‌سازی',
                              isDark: isDark,
                              onTap: () => context.push(developerStatusPath),
                            ),
                            divider,
                            SettingsRow(
                              icon: Icons.bug_report_outlined,
                              iconColor: JahatColors.bossNode,
                              title: 'گزارش‌های خرابی',
                              isDark: isDark,
                              onTap: () =>
                                  context.push(developerCrashReportsPath),
                            ),
                            divider,
                            SettingsRow(
                              icon: Icons.lock_outline,
                              iconColor: JahatColors.destructive,
                              title: 'غیرفعال کردن حالت توسعه‌دهنده',
                              isDark: isDark,
                              onTap: () {
                                final auth = ref.read(authStateProvider);
                                context.pop();
                                auth.setLocalDeveloperBadge(false);
                              },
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
}
