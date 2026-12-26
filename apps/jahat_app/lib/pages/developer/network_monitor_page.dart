import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/services/dio/network_monitor.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';

enum _Filter {
  all('همه'),
  pending('در حال ارسال'),
  completed('موفق'),
  failed('ناموفق');

  const _Filter(this.label);
  final String label;

  bool matches(NetworkEntry entry) => switch (this) {
    _Filter.all => true,
    _Filter.pending => entry.pending,
    _Filter.completed => !entry.pending && !entry.failed,
    _Filter.failed => entry.failed,
  };
}

class NetworkMonitorPage extends ConsumerStatefulWidget {
  const NetworkMonitorPage({super.key});

  @override
  ConsumerState<NetworkMonitorPage> createState() => _NetworkMonitorPageState();
}

class _NetworkMonitorPageState extends ConsumerState<NetworkMonitorPage> {
  String query = '';
  _Filter filter = _Filter.all;
  NetworkEntry? selected;

  @override
  Widget build(BuildContext context) {
    final allowed = ref.watch(
      authStateProvider.select((auth) => auth.hasLocalDeveloperBadge),
    );
    if (!allowed) return const SizedBox.shrink();
    final monitor = NetworkMonitor.instance;
    return Template(
      pageTitle: 'پایش درخواست‌های شبکه',
      showBackButton: true,
      showBottomNav: false,
      showNotificationButton: false,
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 900),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: ListenableBuilder(
              listenable: monitor,
              builder: (context, child) {
                final entries = monitor.entries;
                final visible = entries
                    .where(
                      (e) =>
                          filter.matches(e) &&
                          '${e.method} ${e.url} ${e.status ?? ''} ${e.error ?? ''}'
                              .toLowerCase()
                              .contains(query),
                    )
                    .toList();
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            decoration: const InputDecoration(
                              hintText: 'جستجوی آدرس، متد یا کد وضعیت',
                              prefixIcon: Icon(Icons.search),
                              isDense: true,
                            ),
                            onChanged: (text) => setState(
                              () => query = text.trim().toLowerCase(),
                            ),
                          ),
                        ),
                        IconButton(
                          tooltip: monitor.recording ? 'توقف ثبت' : 'ادامه ثبت',
                          icon: Icon(
                            monitor.recording
                                ? Icons.pause_circle_outline
                                : Icons.play_circle_outline,
                          ),
                          onPressed: monitor.togglePause,
                        ),
                        IconButton(
                          tooltip: 'پاک کردن همه',
                          icon: const Icon(Icons.delete_outline),
                          onPressed: entries.isEmpty
                              ? null
                              : () {
                                  selected = null;
                                  monitor.clear();
                                },
                        ),
                      ],
                    ),
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: [
                          for (final item in _Filter.values)
                            Padding(
                              padding: const EdgeInsetsDirectional.only(end: 6),
                              child: ChoiceChip(
                                label: Text(item.label),
                                selected: filter == item,
                                onSelected: (_) =>
                                    setState(() => filter = item),
                              ),
                            ),
                        ],
                      ),
                    ),
                    Text(
                      '${monitor.recording ? "ثبت زنده" : "ثبت متوقف است"}  ·  ${visible.length} از ${entries.length} درخواست',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                    const Divider(),
                    Expanded(
                      child: visible.isEmpty
                          ? Center(
                              child: Text(
                                entries.isEmpty
                                    ? 'هنوز درخواستی ثبت نشده است.'
                                    : 'درخواستی پیدا نشد.',
                              ),
                            )
                          : ListView.separated(
                              keyboardDismissBehavior:
                                  ScrollViewKeyboardDismissBehavior.onDrag,
                              itemCount: visible.length,
                              separatorBuilder: (_, _) =>
                                  const Divider(height: 1),
                              itemBuilder: (context, index) {
                                final entry = visible[index];
                                return _RequestRow(
                                  entry: entry,
                                  expanded: selected == entry,
                                  onTap: () => setState(
                                    () => selected = selected == entry
                                        ? null
                                        : entry,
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

class _RequestRow extends StatelessWidget {
  const _RequestRow({
    required this.entry,
    required this.expanded,
    required this.onTap,
  });
  final NetworkEntry entry;
  final bool expanded;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final color = entry.failed
        ? colors.error
        : entry.pending
        ? colors.secondary
        : colors.primary;
    final time = entry.started.toIso8601String().substring(11, 23);
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 10),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Wrap(
                          spacing: 10,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text(
                              entry.method,
                              style: theme.textTheme.labelLarge,
                            ),
                            Text(
                              entry.pending
                                  ? 'Pending'
                                  : '${entry.status ?? entry.error ?? "—"}',
                              style: theme.textTheme.labelLarge?.copyWith(
                                color: color,
                              ),
                            ),
                            if (!entry.pending)
                              Text(
                                '${entry.milliseconds} ms',
                                style: theme.textTheme.bodySmall,
                              ),
                            if (entry.contentLength != null)
                              Text(
                                '${entry.contentLength} B',
                                style: theme.textTheme.bodySmall,
                              ),
                            Text(time, style: theme.textTheme.bodySmall),
                          ],
                        ),
                        Text(
                          entry.url,
                          maxLines: expanded ? null : 1,
                          overflow: expanded ? null : TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                  Icon(expanded ? Icons.expand_less : Icons.expand_more),
                ],
              ),
            ),
          ),
          if (expanded) ...[
            if (entry.error != null)
              Text(entry.error!, style: TextStyle(color: colors.error)),
            for (final section in {
              'Request headers': entry.requestHeaders,
              'Payload': entry.payload,
              'Response headers': entry.responseHeaders,
              'Response': entry.responseBody,
            }.entries)
              if (section.value.isNotEmpty)
                Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: colors.surfaceContainerLow,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        section.key,
                        style: theme.textTheme.labelLarge?.copyWith(
                          color: colors.primary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      SelectableText(
                        section.value,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
          ],
        ],
      ),
    );
  }
}
