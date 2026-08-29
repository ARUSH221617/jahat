import 'dart:async';
import 'package:flutter/material.dart';
import 'package:audio_waveforms/audio_waveforms.dart';
import 'package:path_provider/path_provider.dart';

class VoiceRecorderWidget extends StatefulWidget {
  final Function(String path) onRecordingComplete;
  final VoidCallback onCancel;
  final VoidCallback? onAdd;

  const VoiceRecorderWidget({
    super.key,
    required this.onRecordingComplete,
    required this.onCancel,
    this.onAdd,
  });

  @override
  State<VoiceRecorderWidget> createState() => _VoiceRecorderWidgetState();
}

class _VoiceRecorderWidgetState extends State<VoiceRecorderWidget> {
  late final RecorderController recorderController;
  bool isRecording = false;
  Duration duration = Duration.zero;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _initialiseControllers();
    // Auto start recording when widget is shown
    _startRecording();
  }

  void _initialiseControllers() {
    recorderController = RecorderController();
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

  Future<void> _startRecording() async {
    try {
      final hasPermission = await recorderController.checkPermission();
      if (!mounted) return;

      if (hasPermission) {
        duration = Duration.zero;
        final directory = await getTemporaryDirectory();
        final path =
            '${directory.path}/recording_${DateTime.now().millisecondsSinceEpoch}.m4a';

        await recorderController.record(
          path: path,
          recorderSettings: const RecorderSettings(
            androidEncoderSettings: AndroidEncoderSettings(
              androidEncoder: AndroidEncoder.aacLc,
            ),
            iosEncoderSettings: IosEncoderSetting(
              iosEncoder: IosEncoder.kAudioFormatMPEG4AAC,
            ),
            sampleRate: 44100,
          ),
        );

        if (mounted) {
          setState(() {
            isRecording = true;
          });
          _startTimer();
        }
      } else {
        _showSnackBar('Microphone permission denied.');
        widget.onCancel();
      }
    } catch (e) {
      debugPrint("Error starting recording: $e");
      _showSnackBar('Failed to start recording.');
      if (mounted) widget.onCancel();
    }
  }

  Future<void> _stopRecording() async {
    try {
      final path = await recorderController.stop();
      if (!mounted) return;

      _timer?.cancel();
      setState(() {
        isRecording = false;
      });
      if (path != null) {
        widget.onRecordingComplete(path);
      } else {
        // Fallback or error
        _showSnackBar('No audio captured.');
        widget.onCancel();
      }
    } catch (e) {
      debugPrint("Error stopping recording: $e");
      _showSnackBar('Failed to stop recording.');
      if (mounted) widget.onCancel();
    }
  }

  Future<void> _cancelRecording() async {
    try {
      await recorderController.stop(); // Stop but don't use path
    } catch (e) {
      debugPrint("Error cancelling recording: $e");
    } finally {
      _timer?.cancel();
      duration = Duration.zero;
      if (mounted) widget.onCancel();
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    recorderController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final addEnabled = widget.onAdd != null;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Row(
        children: [
          IconButton(
            icon: Icon(
              Icons.add_rounded,
              color: addEnabled
                  ? Theme.of(context).colorScheme.onSurfaceVariant
                  : Theme.of(context)
                      .colorScheme
                      .onSurfaceVariant
                      .withValues(alpha: 0.4),
            ),
            onPressed: widget.onAdd,
          ),
          const SizedBox(width: 8),
          Text(
            _formatDuration(duration),
            style: TextStyle(
              color: Theme.of(context).colorScheme.onSurface,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: AudioWaveforms(
              enableGesture: false,
              size: Size(double.infinity, 30),
              recorderController: recorderController,
              waveStyle: WaveStyle(
                waveColor: Theme.of(context).colorScheme.primary,
                extendWaveform: true,
                showMiddleLine: false,
              ),
            ),
          ),
          const SizedBox(width: 8),
          IconButton(
            icon: Icon(
              Icons.close_rounded,
              color: Theme.of(context).colorScheme.error,
            ),
            onPressed: _cancelRecording,
          ),
          IconButton(
            icon: Icon(
              Icons.check_rounded,
              color: Theme.of(context).colorScheme.primary,
            ),
            onPressed: _stopRecording,
          ),
        ],
      ),
    );
  }

  String _formatDuration(Duration duration) {
    String twoDigits(int n) => n.toString().padLeft(2, "0");
    String twoDigitMinutes = twoDigits(duration.inMinutes.remainder(60));
    String twoDigitSeconds = twoDigits(duration.inSeconds.remainder(60));
    return "$twoDigitMinutes:$twoDigitSeconds";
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
