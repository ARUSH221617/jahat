import 'package:jahat/models/report_analytics.dart';
import 'package:jahat/widgets/surface_card.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';

class ReportsTrendChart extends StatelessWidget {
  final String title;
  final String emptyText;
  final List<double> values;
  final List<DateTime> dates;
  final String Function(double value) valueFormatter;
  final Color lineColor;
  final Color fillColor;

  const ReportsTrendChart({
    super.key,
    required this.title,
    required this.emptyText,
    required this.values,
    required this.dates,
    required this.valueFormatter,
    required this.lineColor,
    required this.fillColor,
  });

  @override
  Widget build(BuildContext context) {
    if (values.isEmpty) {
      return SurfaceCard(
        child: _SectionHeader(
          title: title,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 28),
            child: Center(
              child: Text(
                emptyText,
                style: Theme.of(context).textTheme.bodyMedium,
                textDirection: TextDirection.rtl,
              ),
            ),
          ),
        ),
      );
    }

    final spots = values
        .asMap()
        .entries
        .map((entry) => FlSpot(entry.key.toDouble(), entry.value))
        .toList();
    final labelStep = _calculateLabelStep(values.length);

    return SurfaceCard(
      child: _SectionHeader(
        title: title,
        child: SizedBox(
          height: 190,
          child: LineChart(
            LineChartData(
              gridData: FlGridData(
                show: true,
                drawVerticalLine: false,
                getDrawingHorizontalLine: (value) => FlLine(
                  color: Theme.of(context).colorScheme.outlineVariant,
                  strokeWidth: 1,
                  dashArray: [5, 5],
                ),
              ),
              lineTouchData: LineTouchData(enabled: false),
              titlesData: FlTitlesData(
                leftTitles: const AxisTitles(
                  sideTitles: SideTitles(showTitles: false),
                ),
                topTitles: const AxisTitles(
                  sideTitles: SideTitles(showTitles: false),
                ),
                rightTitles: AxisTitles(
                  sideTitles: SideTitles(
                    showTitles: true,
                    reservedSize: 42,
                    interval: 20,
                    getTitlesWidget: (value, meta) => Text(
                      valueFormatter(value),
                      style: Theme.of(context).textTheme.labelSmall,
                      textDirection: TextDirection.rtl,
                    ),
                  ),
                ),
                bottomTitles: AxisTitles(
                  sideTitles: SideTitles(
                    showTitles: true,
                    reservedSize: 30,
                    getTitlesWidget: (value, meta) {
                      final idx = value.toInt();
                      if (value != idx.toDouble() ||
                          idx < 0 ||
                          idx >= dates.length ||
                          idx % labelStep != 0) {
                        return const SizedBox.shrink();
                      }

                      return SideTitleWidget(
                        axisSide: meta.axisSide,
                        space: 8,
                        child: Text(
                          formatJalaliBucketLabel(dates[idx]),
                          style: Theme.of(context).textTheme.labelSmall,
                          textDirection: TextDirection.rtl,
                        ),
                      );
                    },
                  ),
                ),
              ),
              borderData: FlBorderData(show: false),
              lineBarsData: [
                LineChartBarData(
                  spots: spots,
                  isCurved: true,
                  curveSmoothness: 0.35,
                  barWidth: 2,
                  color: lineColor,
                  dotData: FlDotData(
                    show: true,
                    getDotPainter: (spot, percent, barData, index) =>
                        FlDotCirclePainter(
                      radius: 3,
                      color: Theme.of(context).colorScheme.surface,
                      strokeWidth: 1.5,
                      strokeColor: lineColor,
                    ),
                  ),
                  belowBarData: BarAreaData(
                    show: true,
                    color: fillColor.withValues(alpha: 0.28),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  int _calculateLabelStep(int length) {
    if (length <= 6) {
      return 1;
    }
    if (length <= 12) {
      return 2;
    }
    if (length <= 20) {
      return 3;
    }
    return 4;
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  final Widget child;

  const _SectionHeader({required this.title, required this.child});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: Theme.of(context)
              .textTheme
              .titleMedium!
              .copyWith(fontFamily: 'IRANYekan'),
        ),
        const SizedBox(height: 16),
        child,
      ],
    );
  }
}
