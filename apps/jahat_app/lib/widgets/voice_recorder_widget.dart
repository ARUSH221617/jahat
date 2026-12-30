import 'dart:async';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

class VoiceRecorderWidget extends StatefulWidget {
  final Function(String path)? onRecordingComplete;
  final Function(String path, int durationSeconds, List<double> waveforms)?
  onRecordingFinished;
  final VoidCallback onCancel;
  final ValueChanged<String>? onFallbackToText;
  final VoidCallback? onAdd;
  final String? attachedFileName;
  final VoidCallback? onRemoveAttachment;
  final bool enableAutoVad;

  /// When set, the caller owns the microphone and supplies live recording data.
  final VoidCallback? onStop;
  final Duration? liveDuration;
  final List<double>? liveAmplitudes;
  final String liveTranscript;

  const VoiceRecorderWidget({
    super.key,
    required this.onRecordingComplete,
    this.onRecordingFinished,
    required this.onCancel,
    this.onFallbackToText,
    this.onAdd,
    this.attachedFileName,
    this.onRemoveAttachment,
    this.enableAutoVad = true,
  }) : onStop = null,
       liveDuration = null,
       liveAmplitudes = null,
       liveTranscript = '';

  const VoiceRecorderWidget.controlled({
    super.key,
    required this.onStop,
    required this.onCancel,
    required this.liveDuration,
    required this.liveAmplitudes,
    required this.liveTranscript,
    this.onAdd,
    this.attachedFileName,
    this.onRemoveAttachment,
  }) : onRecordingComplete = null,
       onRecordingFinished = null,
       onFallbackToText = null,
       enableAutoVad = false;

  @override
  State<VoiceRecorderWidget> createState() => _VoiceRecorderWidgetState();
}

class _VoiceRecorderWidgetState extends State<VoiceRecorderWidget> {
  AudioRecorder? _recorder;
  AudioRecorder get _audioRecorder => _recorder ??= AudioRecorder();
  StreamSubscription<Amplitude>? _amplitudeSubscription;
  StreamSubscription<RecordState>? _stateSubscription;
  final List<double> _amplitudes = List.filled(32, 0.1, growable: true);

  bool isRecording = false;
  Duration duration = Duration.zero;
  Timer? _timer;

  bool _hasDetectedSpeech = false;
  int _speechTicks = 0;
  int _silenceTicks = 0;
  bool _isAutoSubmitting = false;

  @override
  void initState() {
    super.initState();
    if (widget.onStop != null) return;
    _stateSubscription = _audioRecorder.onStateChanged().listen((_) {});
    _startRecording();
  }

  void _startTimer() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (mounted) {
        setState(() {
          duration += const Duration(seconds: 1);
        });
      }
    });
  }

  void _startAmplitudeTracking() {
    _amplitudeSubscription?.cancel();
    _speechTicks = 0;
    _silenceTicks = 0;
    _hasDetectedSpeech = false;
    _isAutoSubmitting = false;

    _amplitudeSubscription = _audioRecorder
        .onAmplitudeChanged(const Duration(milliseconds: 80))
        .listen(
          (amp) {
            if (!mounted) return;
            final normalized = ((amp.current + 60) / 60).clamp(0.08, 1.0);
            setState(() {
              _amplitudes.removeAt(0);
              _amplitudes.add(normalized);
            });

            // Hands-free Voice Activity Detection (VAD)
            if (widget.enableAutoVad && isRecording && !_isAutoSubmitting) {
              if (normalized > 0.22) {
                _speechTicks++;
                _silenceTicks = 0;
                if (_speechTicks >= 6) {
                  _hasDetectedSpeech = true;
                }
              } else if (_hasDetectedSpeech) {
                if (normalized < 0.18) {
                  _silenceTicks++;
                  // ~1.6 seconds of continuous silence after user spoke
                  if (_silenceTicks >= 20 && duration.inSeconds >= 1) {
                    _isAutoSubmitting = true;
                    _stopRecording();
                  }
                } else {
                  _silenceTicks = 0;
                }
              }
            }
          },
          onError: (e) {
            debugPrint('[VoiceRecorderWidget] Amplitude tracking notice: $e');
          },
          cancelOnError: true,
        );
  }

  Future<void> _startRecording() async {
    try {
      final hasPermission = await _audioRecorder.hasPermission();
      if (!mounted) return;

      if (hasPermission) {
        duration = Duration.zero;
        final String path;
        if (kIsWeb) {
          path = 'recording_${DateTime.now().millisecondsSinceEpoch}.m4a';
        } else {
          final directory = await getTemporaryDirectory();
          path =
              '${directory.path}/recording_${DateTime.now().millisecondsSinceEpoch}.m4a';
        }

        // Brief delay ensuring OS audio endpoint has cleanly detached from prior recognizer
        await Future.delayed(const Duration(milliseconds: 120));
        if (!mounted) return;

        await _audioRecorder.start(
          const RecordConfig(
            encoder: AudioEncoder.aacLc,
            bitRate: 128000,
            sampleRate: 44100,
          ),
          path: path,
        );

        if (mounted) {
          setState(() {
            isRecording = true;
          });
          _startTimer();
          _startAmplitudeTracking();
        }
      } else {
        if (widget.onFallbackToText != null) {
          widget.onFallbackToText!(
            'دسترسی به میکروفون داده نشد؛ می‌توانید سوال خود را تایپ کنید.',
          );
        } else {
          widget.onCancel();
        }
      }
    } catch (e) {
      debugPrint('Error starting recording: $e');
      if (!mounted) return;
      if (widget.onFallbackToText != null) {
        widget.onFallbackToText!(
          'ضبط صدا در این مرورگر در دسترس نیست؛ می‌توانید پیام خود را بنویسید.',
        );
      } else {
        widget.onCancel();
      }
    }
  }

  Future<void> _stopRecording() async {
    if (widget.onStop case final stop?) {
      stop();
      return;
    }
    try {
      await _amplitudeSubscription?.cancel();
      _amplitudeSubscription = null;
      _timer?.cancel();
      _timer = null;

      final path = await _audioRecorder.stop();
      if (!mounted) return;

      setState(() {
        isRecording = false;
      });
      if (path != null) {
        if (widget.onRecordingFinished != null) {
          widget.onRecordingFinished!(
            path,
            duration.inSeconds > 0 ? duration.inSeconds : 1,
            List<double>.from(_amplitudes),
          );
        } else {
          widget.onRecordingComplete?.call(path);
        }
      } else {
        _showSnackBar('صدایی ضبط نشد.');
        widget.onCancel();
      }
    } catch (e) {
      debugPrint('Error stopping recording: $e');
      _showSnackBar('خطا در توقف ضبط صدا.');
      if (mounted) widget.onCancel();
    }
  }

  Future<void> cancelRecording() async {
    if (widget.onStop != null) {
      widget.onCancel();
      return;
    }
    await _amplitudeSubscription?.cancel();
    _amplitudeSubscription = null;
    _timer?.cancel();
    _timer = null;
    duration = Duration.zero;
    if (mounted) widget.onCancel();
    try {
      if (await _audioRecorder.isRecording()) {
        await _audioRecorder.stop();
      }
    } catch (e) {
      debugPrint('Error cancelling recording: $e');
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _timer = null;
    _amplitudeSubscription?.cancel();
    _amplitudeSubscription = null;
    _stateSubscription?.cancel();
    _stateSubscription = null;
    _recorder?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final addEnabled = widget.onAdd != null;
    final controls = Row(
      children: [
        IconButton(
          padding: EdgeInsets.zero,
          constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
          icon: Icon(
            Icons.add_rounded,
            color: addEnabled
                ? Theme.of(context).colorScheme.onSurfaceVariant
                : Theme.of(context).colorScheme.onSurfaceVariant
                      .withValues(alpha: 0.4),
          ),
          onPressed: widget.onAdd,
        ),
        if (widget.attachedFileName != null) ...[
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.primary
                  .withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: Theme.of(context).colorScheme.primary
                    .withValues(alpha: 0.3),
                width: 1,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.attach_file_rounded,
                  size: 13,
                  color: Theme.of(context).colorScheme.primary,
                ),
                const SizedBox(width: 4),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 55),
                  child: Text(
                    widget.attachedFileName!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 10,
                      fontFamily: 'IRANYekan',
                      color: Theme.of(context).colorScheme.primary,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                if (widget.onRemoveAttachment != null) ...[
                  const SizedBox(width: 4),
                  GestureDetector(
                    onTap: widget.onRemoveAttachment,
                    child: Icon(
                      Icons.close_rounded,
                      size: 12,
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 6),
        ],
        const SizedBox(width: 8),
        Text(
          _formatDuration(widget.liveDuration ?? duration),
          style: TextStyle(
            fontFamily: 'IRANYekan',
            fontSize: 11.0,
            fontWeight: FontWeight.w600,
            letterSpacing: 0.5,
            color: Theme.of(context).colorScheme.onSurface,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: SizedBox(
            height: 30,
            child: CustomPaint(
              painter: _LiveWaveformPainter(
                amplitudes: widget.liveAmplitudes ?? _amplitudes,
                color: Theme.of(context).colorScheme.primary,
              ),
            ),
          ),
        ),
        const SizedBox(width: 8),
        IconButton(
          padding: EdgeInsets.zero,
          constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
          icon: Icon(
            Icons.stop_rounded,
            size: 20,
            color: Theme.of(context).colorScheme.error,
          ),
          tooltip: 'انصراف',
          onPressed: cancelRecording,
        ),
        const SizedBox(width: 4),
        IconButton(
          padding: EdgeInsets.zero,
          constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
          icon: Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.primary,
              shape: BoxShape.circle,
            ),
            child: const Icon(Icons.mic_rounded, size: 18, color: Colors.white),
          ),
          tooltip: 'تکمیل ضبط',
          onPressed: _stopRecording,
        ),
      ],
    );
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (widget.liveTranscript.isNotEmpty)
            Text(
              widget.liveTranscript,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
            ),
          controls,
        ],
      ),
    );
  }

  String _formatDuration(Duration duration) {
    String twoDigits(int n) => n.toString().padLeft(2, '0');
    String twoDigitMinutes = twoDigits(duration.inMinutes.remainder(60));
    String twoDigitSeconds = twoDigits(duration.inSeconds.remainder(60));
    return '$twoDigitMinutes:$twoDigitSeconds';
  }

  void _showSnackBar(String message) {
    final messenger = ScaffoldMessenger.maybeOf(context);
    messenger?.clearSnackBars();
    messenger?.showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Theme.of(context).colorScheme.error,
      ),
    );
  }
}

class _LiveWaveformPainter extends CustomPainter {
  final List<double> amplitudes;
  final Color color;

  _LiveWaveformPainter({required this.amplitudes, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    if (amplitudes.isEmpty) return;

    final barCount = amplitudes.length;
    const spacing = 2.0;
    final totalSpacing = (barCount - 1) * spacing;
    final barWidth = ((size.width - totalSpacing) / barCount).clamp(2.0, 6.0);
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.fill;

    for (int i = 0; i < barCount; i++) {
      final amp = amplitudes[i].clamp(0.08, 1.0);
      final barHeight = (size.height * amp).clamp(3.0, size.height);
      final x = i * (barWidth + spacing);
      final y = (size.height - barHeight) / 2;

      final rect = RRect.fromRectAndRadius(
        Rect.fromLTWH(x, y, barWidth, barHeight),
        const Radius.circular(2.0),
      );
      canvas.drawRRect(rect, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _LiveWaveformPainter oldDelegate) => true;
}
