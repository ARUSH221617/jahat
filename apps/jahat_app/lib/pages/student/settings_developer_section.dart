import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/config/routes/developer_routes.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/settings_row.dart';
import 'package:material_ui/material_ui.dart';
import 'package:package_info_plus/package_info_plus.dart';

class SettingsDeveloperSection extends ConsumerStatefulWidget {
  const SettingsDeveloperSection({super.key});

  @override
  ConsumerState<SettingsDeveloperSection> createState() =>
      _SettingsDeveloperSectionState();
}

class _SettingsDeveloperSectionState
    extends ConsumerState<SettingsDeveloperSection> {
  late Future<PackageInfo> _packageInfo = PackageInfo.fromPlatform();
  int _versionTaps = 0;

  void _tapVersion() {
    final auth = ref.read(authStateProvider);
    if (!auth.isLoggedIn || auth.hasLocalDeveloperBadge) return;
    _versionTaps++;
    if (_versionTaps < 10) return;
    _versionTaps = 0;
    auth.setLocalDeveloperBadge(true);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('نشان موقت توسعه‌دهنده فعال شد.')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDeveloper = ref.watch(
      authStateProvider.select((auth) => auth.hasLocalDeveloperBadge),
    );
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Column(
      children: [
        if (isDeveloper) ...[
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: Text(
              'مدیریت',
              style: TextStyle(
                fontFamily: 'IRANYekan',
                fontSize: 13.5,
                fontWeight: FontWeight.w800,
                color: isDark
                    ? JahatColors.mutedForegroundDark
                    : JahatColors.mutedForeground,
              ),
            ),
          ),
          const SizedBox(height: 8),
          SanctuaryTactileCard(
            isDark: isDark,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            child: SettingsRow(
              icon: Icons.code_rounded,
              iconColor: JahatColors.primary,
              title: 'توسعه‌دهنده',
              subtitle: 'نشان موقت',
              isDark: isDark,
              onTap: () => context.push(developerPath),
            ),
          ),
          const SizedBox(height: 12),
        ],
        FutureBuilder<PackageInfo>(
          future: _packageInfo,
          builder: (context, snapshot) {
            if (snapshot.hasError) {
              return TextButton(
                onPressed: () => setState(() {
                  _packageInfo = PackageInfo.fromPlatform();
                }),
                child: const Text('نسخه در دسترس نیست · تلاش مجدد'),
              );
            }
            final info = snapshot.data;
            if (info == null) {
              return const JahatSkeleton(width: 112, height: 24);
            }
            final version = info.buildNumber.isEmpty
                ? info.version
                : '${info.version} (${info.buildNumber})';
            return TextButton(
              onPressed: _tapVersion,
              child: Text('نسخه برنامه \u2066$version\u2069'),
            );
          },
        ),
      ],
    );
  }
}
