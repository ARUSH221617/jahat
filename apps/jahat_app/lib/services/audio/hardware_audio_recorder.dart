import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:record/record.dart';

/// The result payload after completing a hardware microphone voice recording.
class AudioRecordResult {
  final String localPath;
  final int durationSeconds;
  final List<double> normalizedWaveform;
  final int fileSizeBytes;

  const AudioRecordResult({
    required this.localPath,
    required this.durationSeconds,
    required this.normalizedWaveform,
    required this.fileSizeBytes,
  });
}

/// Service managing native microphone audio capture, live decibel tracking,
/// and normalization into fixed float waveforms for chat messages.
class HardwareAudioRecorder {
  final AudioRecorder _recorder;
  final List<double> _liveAmplitudes = [];
  StreamSubscription<Amplitude>? _amplitudeSubscription;
  StreamSubscription<RecordState>? _stateSubscription;
  DateTime? _recordingStartTime;
  String? _currentRecordingPath;
  bool _isRecording = false;

  final _amplitudeController = StreamController<double>.broadcast();

  HardwareAudioRecorder({AudioRecorder? customRecorder})
    : _recorder = customRecorder ?? AudioRecorder() {
    _stateSubscription = _recorder.onStateChanged().listen((_) {});
  }

  bool get isRecording => _isRecording;
  Stream<double> get onLiveAmplitude => _amplitudeController.stream;
  List<double> get liveAmplitudes => List.unmodifiable(_liveAmplitudes);

  /// Verifies OS microphone permission with permission_handler and record plugin.
  Future<bool> checkAndRequestPermission() async {
    try {
      final status = await Permission.microphone.status;
      if (status.isGranted) return true;
      if (status.isDenied) {
        final requestResult = await Permission.microphone.request();
        if (requestResult.isGranted) return true;
      }
    } catch (_) {
      // Fallback to record plugin permission check for web/desktop
    }

    try {
      return await _recorder.hasPermission();
    } catch (e) {
      debugPrint('[HardwareAudioRecorder] Permission check error: $e');
      return false;
    }
  }

  /// Begins native audio recording in AAC-LC mono format at 44.1 kHz.
  Future<String> startRecording({String? customPath}) async {
    final hasPerm = await checkAndRequestPermission();
    if (!hasPerm) {
      throw Exception('Microphone permission not granted');
    }

    if (_isRecording) {
      await cancelRecording();
    }

    _liveAmplitudes.clear();

    String path;
    if (customPath != null && customPath.isNotEmpty) {
      path = customPath;
    } else {
      final tempDir = await getTemporaryDirectory();
      path =
          '${tempDir.path}/voice_${DateTime.now().millisecondsSinceEpoch}.m4a';
    }

    _currentRecordingPath = path;
    _recordingStartTime = DateTime.now();

    const config = RecordConfig(
      encoder: AudioEncoder.aacLc,
      bitRate: 48000,
      sampleRate: 44100,
      numChannels: 1,
    );

    await _recorder.start(config, path: path);
    _isRecording = true;

    // Track real-time decibel amplitudes for visual waveforms
    await _amplitudeSubscription?.cancel();
    _amplitudeSubscription = _recorder
        .onAmplitudeChanged(const Duration(milliseconds: 60))
        .listen(
          (amp) {
            final normalized = ((amp.current + 60.0) / 60.0).clamp(0.05, 1.0);
            _liveAmplitudes.add(normalized);
            if (!_amplitudeController.isClosed) {
              _amplitudeController.add(normalized);
            }
          },
          onError: (e) {
            debugPrint('[HardwareAudioRecorder] Amplitude tracking notice: $e');
          },
          cancelOnError: true,
        );

    return path;
  }

  /// Stops recording, computes duration & file size, and returns normalized waveforms.
  Future<AudioRecordResult?> stopRecording() async {
    if (!_isRecording) return null;

    await _amplitudeSubscription?.cancel();
    _amplitudeSubscription = null;
    _isRecording = false;

    final recordedPath = await _recorder.stop();
    final effectivePath = recordedPath ?? _currentRecordingPath;
    _currentRecordingPath = null;

    if (effectivePath == null) return null;

    final file = File(effectivePath);
    if (!await file.exists()) return null;

    final durationSec = _recordingStartTime != null
        ? DateTime.now().difference(_recordingStartTime!).inSeconds
        : 1;
    final fileBytes = await file.length();

    final normalized = normalizeSamples(_liveAmplitudes, 30);

    return AudioRecordResult(
      localPath: effectivePath,
      durationSeconds: durationSec < 1 ? 1 : durationSec,
      normalizedWaveform: normalized,
      fileSizeBytes: fileBytes,
    );
  }

  /// Cancels active recording and cleans up the temporary audio file.
  Future<void> cancelRecording() async {
    await _amplitudeSubscription?.cancel();
    _amplitudeSubscription = null;
    _isRecording = false;

    try {
      final path = await _recorder.stop();
      final targetPath = path ?? _currentRecordingPath;
      if (targetPath != null) {
        final file = File(targetPath);
        if (await file.exists()) {
          await file.delete();
        }
      }
    } catch (e) {
      debugPrint('[HardwareAudioRecorder] cancel error: $e');
    } finally {
      _currentRecordingPath = null;
      _liveAmplitudes.clear();
    }
  }

  /// Normalizes a variable-length list of amplitude samples into exactly [targetCount] points.
  static List<double> normalizeSamples(
    List<double> raw, [
    int targetCount = 30,
  ]) {
    if (raw.isEmpty) {
      return List.filled(targetCount, 0.2);
    }

    if (raw.length == targetCount) {
      return raw.map((v) => v.clamp(0.05, 1.0)).toList();
    }

    final List<double> result = [];
    final step = raw.length / targetCount;
    for (int i = 0; i < targetCount; i++) {
      final index = (i * step).floor().clamp(0, raw.length - 1);
      final val = raw[index].clamp(0.05, 1.0);
      result.add(val);
    }
    return result;
  }

  /// Disposes recorder resources and streams.
  Future<void> dispose() async {
    await cancelRecording();
    await _stateSubscription?.cancel();
    _stateSubscription = null;
    await _amplitudeController.close();
    await _recorder.dispose();
  }
}
