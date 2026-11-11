import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/services/api/core_api_client.dart';
import 'package:jahat/services/api/media_api.dart';
import 'package:jahat/services/audio/hardware_audio_recorder.dart';
import 'package:jahat/services/audio/voice_message_uploader.dart';

class FakeMediaApi extends MediaApi {
  FakeMediaApi()
    : super(CoreApiClient(customCoreDio: Dio(), customAiDio: Dio()));
}

void main() {
  group('HardwareAudioRecorder - Normalization & Result Tests', () {
    test('normalizeSamples with empty list returns 30 default samples', () {
      final samples = HardwareAudioRecorder.normalizeSamples([]);
      expect(samples.length, equals(30));
      for (final s in samples) {
        expect(s, equals(0.2));
      }
    });

    test(
      'normalizeSamples with exactly 30 samples clamps between 0.05 and 1.0',
      () {
        final input = List.generate(30, (i) => i * 0.05); // 0.0 to 1.45
        final normalized = HardwareAudioRecorder.normalizeSamples(input, 30);
        expect(normalized.length, equals(30));
        for (final s in normalized) {
          expect(s, greaterThanOrEqualTo(0.05));
          expect(s, lessThanOrEqualTo(1.0));
        }
      },
    );

    test(
      'normalizeSamples downsamples longer array to exactly target count',
      () {
        final input = List.generate(120, (i) => 0.5 + (i % 5) * 0.1);
        final normalized = HardwareAudioRecorder.normalizeSamples(input, 30);
        expect(normalized.length, equals(30));
        expect(normalized.every((s) => s >= 0.05 && s <= 1.0), isTrue);
      },
    );

    test(
      'normalizeSamples upsamples shorter array to exactly target count',
      () {
        final input = [0.1, 0.4, 0.8, 0.3];
        final normalized = HardwareAudioRecorder.normalizeSamples(input, 30);
        expect(normalized.length, equals(30));
        expect(normalized.first, equals(0.1));
        expect(normalized.every((s) => s >= 0.05 && s <= 1.0), isTrue);
      },
    );

    test('AudioRecordResult constructor stores accurate values', () {
      const result = AudioRecordResult(
        localPath: '/tmp/test.m4a',
        durationSeconds: 14,
        normalizedWaveform: [0.1, 0.2, 0.3],
        fileSizeBytes: 2048,
      );

      expect(result.localPath, equals('/tmp/test.m4a'));
      expect(result.durationSeconds, equals(14));
      expect(result.normalizedWaveform.length, equals(3));
      expect(result.fileSizeBytes, equals(2048));
    });

    test(
      'VoiceMessageUploader throws FileNotFoundException when file missing',
      () async {
        final uploader = VoiceMessageUploader(FakeMediaApi());
        const fakeResult = AudioRecordResult(
          localPath: '/non/existent/path/voice_123.m4a',
          durationSeconds: 5,
          normalizedWaveform: [],
          fileSizeBytes: 0,
        );

        expect(
          () => uploader.uploadVoiceMessage(
            recording: fakeResult,
            roomId: 'room_abc',
            currentUserId: 'user_1',
            currentUserName: 'Tester',
          ),
          throwsA(isA<FileNotFoundException>()),
        );
      },
    );
  });
}
