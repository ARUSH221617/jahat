import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';

/// Interactive Telegram-style voice message waveform bar visualizer.
class TelegramWaveformWidget extends StatelessWidget {
  final List<double>? samples;
  final double progress; // 0.0 to 1.0
  final bool isPlaying;
  final bool isFromMe;
  final VoidCallback onPlayPause;
  final ValueChanged<double>? onSeek;
  final String duration;

  const TelegramWaveformWidget({
    super.key,
    this.samples,
    this.progress = 0.0,
    required this.isPlaying,
    required this.isFromMe,
    required this.onPlayPause,
    this.onSeek,
    required this.duration,
  });

  static const List<double> defaultSamples = [
    0.2,
    0.4,
    0.7,
    0.5,
    0.9,
    0.6,
    0.3,
    0.8,
    1.0,
    0.7,
    0.4,
    0.6,
    0.8,
    0.5,
    0.3,
    0.7,
    0.9,
    0.6,
    0.4,
    0.8,
    0.5,
    0.3,
    0.6,
    0.4,
    0.2,
  ];

  @override
  Widget build(BuildContext context) {
    final effectiveSamples = (samples != null && samples!.isNotEmpty)
        ? samples!
        : defaultSamples;

    final playedColor = isFromMe ? Colors.white : JahatColors.primary;
    final unplayedColor = isFromMe
        ? Colors.white.withValues(alpha: 0.4)
        : JahatColors.primary.withValues(alpha: 0.3);

    return Container(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          // Play / Pause round button
          GestureDetector(
            onTap: onPlayPause,
            child: Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: isFromMe
                    ? Colors.white.withValues(alpha: 0.22)
                    : JahatColors.primary.withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: Icon(
                isPlaying ? Icons.pause_rounded : Icons.play_arrow_rounded,
                color: isFromMe ? Colors.white : JahatColors.primary,
                size: 24,
              ),
            ),
          ),
          const SizedBox(width: 10),

          // Waveform bars + duration row
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onHorizontalDragUpdate: (details) {
                    if (onSeek != null && context.size != null) {
                      final box = context.findRenderObject() as RenderBox?;
                      if (box != null) {
                        final localPos = box.globalToLocal(
                          details.globalPosition,
                        );
                        final newProgress = (localPos.dx / box.size.width)
                            .clamp(0.0, 1.0);
                        onSeek!(newProgress);
                      }
                    }
                  },
                  onTapUp: (details) {
                    if (onSeek != null && context.size != null) {
                      final box = context.findRenderObject() as RenderBox?;
                      if (box != null) {
                        final localPos = box.globalToLocal(
                          details.globalPosition,
                        );
                        final newProgress = (localPos.dx / box.size.width)
                            .clamp(0.0, 1.0);
                        onSeek!(newProgress);
                      }
                    }
                  },
                  child: SizedBox(
                    height: 28,
                    child: CustomPaint(
                      painter: _WaveformPainter(
                        samples: effectiveSamples,
                        progress: progress,
                        playedColor: playedColor,
                        unplayedColor: unplayedColor,
                      ),
                      size: const Size(double.infinity, 28),
                    ),
                  ),
                ),
                const SizedBox(height: 3),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      duration,
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 10.5,
                        color: isFromMe
                            ? Colors.white.withValues(alpha: 0.85)
                            : JahatColors.mutedForeground,
                      ),
                    ),
                    Icon(
                      Icons.graphic_eq_rounded,
                      size: 13,
                      color: isFromMe
                          ? Colors.white.withValues(alpha: 0.7)
                          : JahatColors.mutedForeground,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _WaveformPainter extends CustomPainter {
  final List<double> samples;
  final double progress;
  final Color playedColor;
  final Color unplayedColor;

  _WaveformPainter({
    required this.samples,
    required this.progress,
    required this.playedColor,
    required this.unplayedColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (samples.isEmpty) return;

    final barCount = samples.length;
    final totalWidth = size.width;
    const spacing = 2.0;
    final barWidth = ((totalWidth - (barCount - 1) * spacing) / barCount).clamp(
      2.0,
      4.5,
    );
    final maxHeight = size.height;
    const minHeight = 4.0;

    final playedPaint = Paint()
      ..color = playedColor
      ..style = PaintingStyle.fill;

    final unplayedPaint = Paint()
      ..color = unplayedColor
      ..style = PaintingStyle.fill;

    for (int i = 0; i < barCount; i++) {
      final sample = samples[i].clamp(0.05, 1.0);
      final barHeight = minHeight + (maxHeight - minHeight) * sample;
      final x = i * (barWidth + spacing);
      final y = (maxHeight - barHeight) / 2;

      final isPlayed = (x / totalWidth) <= progress;
      final paint = isPlayed ? playedPaint : unplayedPaint;

      final rect = RRect.fromRectAndRadius(
        Rect.fromLTWH(x, y, barWidth, barHeight),
        const Radius.circular(2.0),
      );
      canvas.drawRRect(rect, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _WaveformPainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.samples != samples ||
        oldDelegate.playedColor != playedColor;
  }
}
