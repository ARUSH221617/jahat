import 'package:jahat/models/report_analytics.dart';
import 'package:jahat/provider/reports_provider.dart';
import 'package:jahat/widgets/reports_trend_chart.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/template.dart';
import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

/// A page that displays the user's reports.
class ReportsPage extends ConsumerWidget {
  /// Creates a [ReportsPage].
  const ReportsPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(reportsProviderNotifier);

    return Template(
      pageTitle: 'گزارشات',
      showBackButton: true,
      child: Scaffold(
        backgroundColor: Theme.of(context).colorScheme.surface,
        body: RefreshIndicator(
          onRefresh: () =>
              ref.read(reportsProviderNotifier.notifier).refreshData(),
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              _RangeFilter(
                selectedRange: state.range,
                onChanged: (range) {
                  ref.read(reportsProviderNotifier.notifier).changeRange(range);
                },
              ),
              if (state.isLoading) ...[
                const SizedBox(height: 16),
                const LoadingState.reports(padding: EdgeInsets.zero),
              ] else ...[
                if (state.error != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 16),
                    child: Text(
                      'خطا در بارگذاری گزارشات',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: Theme.of(context).colorScheme.error,
                      ),
                    ),
                  ),
                ReportsTrendChart(
                  title: 'روند بلندمدت نمرات',
                  emptyText: 'داده‌ای برای روند نمرات وجود ندارد',
                  values: state.performanceTrend
                      .map((point) => point.averageScore)
                      .toList(),
                  dates: state.performanceTrend
                      .map((point) => point.bucketDate)
                      .toList(),
                  valueFormatter: (value) =>
                      toPersianDigits(value.toStringAsFixed(0)),
                  lineColor: Theme.of(context).colorScheme.primary,
                  fillColor: Theme.of(context).colorScheme.primaryContainer,
                ),
                const SizedBox(height: 16),
                ReportsTrendChart(
                  title: 'تاریخچه حضور و غیاب',
                  emptyText: 'داده‌ای برای حضور و غیاب ثبت نشده است',
                  values: state.attendanceTrend
                      .map((point) => point.attendanceRate)
                      .toList(),
                  dates: state.attendanceTrend
                      .map((point) => point.bucketDate)
                      .toList(),
                  valueFormatter: (value) =>
                      '${toPersianDigits(value.toStringAsFixed(0))}٪',
                  lineColor: Theme.of(context).colorScheme.tertiary,
                  fillColor: Theme.of(context).colorScheme.tertiaryContainer,
                ),
                const SizedBox(height: 16),
                ReportsTrendChart(
                  title: 'روند عملکرد آزمون‌ها',
                  emptyText: 'داده‌ای برای عملکرد آزمون‌ها وجود ندارد',
                  values: state.examTrend
                      .map((point) => point.averageScore)
                      .toList(),
                  dates: state.examTrend
                      .map((point) => point.bucketDate)
                      .toList(),
                  valueFormatter: (value) =>
                      toPersianDigits(value.toStringAsFixed(0)),
                  lineColor: Theme.of(context).colorScheme.secondary,
                  fillColor: Theme.of(context).colorScheme.secondaryContainer,
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _RangeFilter extends StatelessWidget {
  final AnalyticsRange selectedRange;
  final ValueChanged<AnalyticsRange> onChanged;

  const _RangeFilter({required this.selectedRange, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      children: AnalyticsRange.values
          .map(
            (range) => ChoiceChip(
              label: Text(
                range.label,
                style: Theme.of(context).textTheme.labelLarge
                    ?.copyWith(fontFamily: 'IRANSans'),
              ),
              selected: selectedRange == range,
              onSelected: (_) => onChanged(range),
            ),
          )
          .toList(),
    );
  }
}
