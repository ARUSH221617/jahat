import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/services/logger/crash_reporter.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

import 'copy_diagnostics.dart';

class CrashReportsPage extends ConsumerStatefulWidget {
  const CrashReportsPage({super.key});

  @override
  ConsumerState<CrashReportsPage> createState() => _CrashReportsPageState();
}

class _CrashReportsPageState extends ConsumerState<CrashReportsPage> {
  final _reporter = AppLogger.crashReporter;
  late Future<CrashReports> _reports = _reporter.read();

  void _reload() => setState(() => _reports = _reporter.read());

  void _setEnabled(bool enabled) {
    setState(() {
      _reports = _reporter.setEnabled(enabled).then((_) => _reporter.read());
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!ref.watch(
      authStateProvider.select((auth) => auth.hasLocalDeveloperBadge),
    )) {
      return const SizedBox.shrink();
    }
    return Template(
      pageTitle: 'گزارش‌های خرابی',
      showBackButton: true,
      showBottomNav: false,
      showNotificationButton: false,
      child: FutureBuilder<CrashReports>(
        future: _reports,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const LoadingState.list(itemCount: 3);
          }
          final reports = snapshot.data;
          if (reports == null) {
            return Center(
              child: TextButton(
                onPressed: _reload,
                child: const Text('خواندن گزارش‌ها ناموفق بود · تلاش مجدد'),
              ),
            );
          }
          return ListView(
            padding: const EdgeInsetsDirectional.all(16),
            children: [
              SwitchListTile(
                title: const Text('ثبت گزارش خرابی در دستگاه'),
                subtitle: const Text(
                  'گزارش‌ها فقط روی این دستگاه ذخیره می‌شوند. '
                  'با غیرفعال کردن، گزارش‌های ذخیره‌شده پاک می‌شوند.',
                ),
                value: reports.enabled,
                onChanged: _setEnabled,
              ),
              if (reports.enabled) ...[
                const Divider(),
                Wrap(
                  spacing: 8,
                  children: [
                    TextButton.icon(
                      onPressed: _reload,
                      icon: const Icon(Icons.refresh),
                      label: const Text('بازخوانی'),
                    ),
                    TextButton.icon(
                      onPressed: reports.entries.isEmpty
                          ? null
                          : () => copyDiagnostics(context, {
                              'format': 'jahat-crash-reports-v1',
                              'entries': reports.entries,
                            }),
                      icon: const Icon(Icons.copy_outlined),
                      label: const Text('کپی گزارش‌ها'),
                    ),
                  ],
                ),
                if (reports.entries.isEmpty)
                  const ListTile(title: Text('هنوز خرابی ثبت نشده است.')),
                for (final report in reports.entries)
                  ListTile(
                    title: Text(
                      '${report['source']} · ${report['errorType']}',
                      textDirection: TextDirection.ltr,
                    ),
                    subtitle: Text(
                      '${report['time']}\n'
                      '${report['version'] ?? '—'} (${report['build'] ?? '—'})',
                      textDirection: TextDirection.ltr,
                    ),
                  ),
              ],
            ],
          );
        },
      ),
    );
  }
}
