import 'package:flutter_hooks/flutter_hooks.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/provider/connectivity_provider.dart';
import 'package:jahat/provider/logs/logs_provider.dart';
import 'package:jahat/provider/sync_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/logger/app_log_buffer.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

final _serverHealthProvider = FutureProvider.autoDispose<bool>((ref) {
  return ref
      .watch(apiServiceProvider)
      .health
      .checkReady()
      .timeout(const Duration(seconds: 8));
});

class NetworkSyncPage extends HookConsumerWidget {
  const NetworkSyncPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDeveloper = ref.watch(
      authStateProvider.select((auth) => auth.hasLocalDeveloperBadge),
    );
    useEffect(() {
      if (isDeveloper) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (context.mounted &&
              ref.read(authStateProvider).hasLocalDeveloperBadge) {
            ref.read(syncProvider.notifier).refreshPendingCount();
          }
        });
      }
      return null;
    }, [isDeveloper]);
    if (!isDeveloper) return const SizedBox.shrink();
    final online = ref.watch(connectivityProvider);
    final sync = ref.watch(syncProvider);
    final health = online ? ref.watch(_serverHealthProvider) : null;
    final logs = ref.watch(logsProvider);
    final lastSuccess = sync.lastSyncTime;
    final lastSuccessLabel = lastSuccess == null
        ? 'هنوز در این نشست انجام نشده است.'
        : '${MaterialLocalizations.of(context).formatCompactDate(lastSuccess)}'
              ' · ${TimeOfDay.fromDateTime(lastSuccess).format(context)}';
    return Template(
      pageTitle: 'وضعیت شبکه و همگام‌سازی',
      showBackButton: true,
      showBottomNav: false,
      showNotificationButton: false,
      child: ListView(
        padding: const EdgeInsetsDirectional.all(16),
        children: [
          ListTile(
            title: const Text('اتصال دستگاه'),
            subtitle: Text(online ? 'شبکه در دسترس است' : 'آفلاین'),
          ),
          ListTile(
            title: const Text('دسترسی به سرور'),
            subtitle:
                health?.when(
                  data: (ready) => Text(ready ? 'آماده' : 'سرور در دسترس نیست'),
                  error: (_, _) => const Text('بررسی دسترسی ناموفق بود'),
                  loading: () => const Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: JahatSkeleton(width: 112, height: 16),
                  ),
                ) ??
                const Text('پس از اتصال بررسی می‌شود'),
          ),
          ListTile(
            title: const Text('آخرین همگام‌سازی موفق'),
            subtitle: Text(lastSuccessLabel),
          ),
          ListTile(
            title: const Text('موارد در انتظار همگام‌سازی'),
            subtitle: Text('${sync.pendingCount}'),
          ),
          if (sync.isSyncing)
            const ListTile(title: Text('همگام‌سازی در حال انجام است.')),
          if (sync.error != null)
            const ListTile(
              title: Text('آخرین تلاش برای همگام‌سازی ناموفق بود.'),
            ),
          Wrap(
            spacing: 8,
            children: [
              TextButton.icon(
                onPressed: () {
                  if (online) ref.invalidate(_serverHealthProvider);
                  ref.read(syncProvider.notifier).refreshPendingCount();
                },
                icon: const Icon(Icons.refresh),
                label: const Text('بازخوانی وضعیت'),
              ),
              FilledButton.icon(
                onPressed: !online || sync.isSyncing
                    ? null
                    : () => ref.read(syncProvider.notifier).triggerSync(),
                icon: const Icon(Icons.sync),
                label: const Text('همگام‌سازی اکنون'),
              ),
            ],
          ),
          const Divider(),
          const ListTile(title: Text('خطاهای اخیر شبکه و همگام‌سازی')),
          ListenableBuilder(
            listenable: logs,
            builder: (context, child) {
              final failures = logs.entries
                  .where((entry) {
                    return (entry.source == AppLogSource.network ||
                            entry.source == AppLogSource.sync) &&
                        entry.level != AppLogLevel.info;
                  })
                  .take(5)
                  .toList();
              if (failures.isEmpty) {
                return const ListTile(title: Text('خطایی ثبت نشده است.'));
              }
              return Column(
                children: [
                  for (final entry in failures)
                    ListTile(
                      title: Text(
                        entry.message,
                        textDirection: TextDirection.ltr,
                      ),
                      subtitle: Text(
                        TimeOfDay.fromDateTime(entry.time).format(context),
                      ),
                    ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}
