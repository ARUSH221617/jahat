import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/provider/logs/logs_provider.dart';
import 'package:jahat/services/logger/app_log_buffer.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

import 'copy_diagnostics.dart';

class DeveloperLogsPage extends ConsumerStatefulWidget {
  const DeveloperLogsPage({super.key});

  @override
  ConsumerState<DeveloperLogsPage> createState() => _DeveloperLogsPageState();
}

class _DeveloperLogsPageState extends ConsumerState<DeveloperLogsPage> {
  String _query = '';
  AppLogLevel? _level;
  AppLogSource? _source;

  Future<void> _confirmClear(AppLogBuffer logs) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('پاک کردن گزارش‌ها'),
        content: const Text('همه گزارش‌های این نشست پاک شوند؟'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('انصراف'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('پاک کردن'),
          ),
        ],
      ),
    );
    if (mounted &&
        confirmed == true &&
        ref.read(authStateProvider).hasLocalDeveloperBadge) {
      logs.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDeveloper = ref.watch(
      authStateProvider.select((auth) => auth.hasLocalDeveloperBadge),
    );
    if (!isDeveloper) return const SizedBox.shrink();

    final logs = ref.watch(logsProvider);
    return Template(
      pageTitle: 'گزارش‌های برنامه',
      showBackButton: true,
      showBottomNav: false,
      showNotificationButton: false,
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 8),
            child: ListenableBuilder(
              listenable: logs,
              builder: (context, child) {
                final entries = logs.entries;
                final results = entries
                    .where((entry) => entry.matches(_query, _level, _source))
                    .toList();

                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextField(
                      decoration: const InputDecoration(
                        labelText: 'جستجوی گزارش‌ها',
                        prefixIcon: Icon(Icons.search),
                      ),
                      onChanged: (value) =>
                          setState(() => _query = value.trim().toLowerCase()),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 12,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        DropdownButton<AppLogLevel?>(
                          value: _level,
                          onChanged: (value) => setState(() => _level = value),
                          items: [
                            const DropdownMenuItem(child: Text('همه سطوح')),
                            for (final level in AppLogLevel.values)
                              DropdownMenuItem(
                                value: level,
                                child: Text(level.name),
                              ),
                          ],
                        ),
                        DropdownButton<AppLogSource?>(
                          value: _source,
                          onChanged: (value) => setState(() => _source = value),
                          items: [
                            const DropdownMenuItem(child: Text('همه دسته‌ها')),
                            for (final source in AppLogSource.values)
                              DropdownMenuItem(
                                value: source,
                                child: Text(source.name),
                              ),
                          ],
                        ),
                        TextButton.icon(
                          onPressed: results.isEmpty
                              ? null
                              : () => copyDiagnostics(context, {
                                  'format': 'jahat-diagnostics-v1',
                                  'exportedAt': DateTime.now()
                                      .toUtc()
                                      .toIso8601String(),
                                  'entries': results
                                      .map((entry) => entry.toJson())
                                      .toList(),
                                }),
                          icon: const Icon(Icons.copy_outlined),
                          label: const Text('کپی نتایج'),
                        ),
                        TextButton.icon(
                          onPressed: entries.isEmpty
                              ? null
                              : () => _confirmClear(logs),
                          icon: const Icon(Icons.delete_outline),
                          label: const Text('پاک کردن همه'),
                        ),
                      ],
                    ),
                    const Divider(),
                    Expanded(
                      child: results.isEmpty
                          ? Center(
                              child: Text(
                                entries.isEmpty
                                    ? 'هنوز گزارشی ثبت نشده است.'
                                    : 'گزارشی با این جستجو و فیلترها پیدا نشد.',
                              ),
                            )
                          : ListView.separated(
                              itemCount: results.length,
                              separatorBuilder: (_, _) => const Divider(),
                              itemBuilder: (context, index) {
                                final entry = results[index];
                                final timestamp = entry.time
                                    .toIso8601String()
                                    .substring(0, 19)
                                    .replaceFirst('T', ' ');
                                return ListTile(
                                  title: Text(
                                    entry.message,
                                    textDirection: TextDirection.ltr,
                                  ),
                                  subtitle: Text(
                                    '$timestamp · ${entry.level.name} · ${entry.source.name}',
                                    textDirection: TextDirection.ltr,
                                  ),
                                );
                              },
                            ),
                    ),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}
