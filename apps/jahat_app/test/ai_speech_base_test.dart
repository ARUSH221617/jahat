import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/services/api.dart';

void main() {
  group('AI Speech Base Structure Unit Tests', () {
    test('AiSpeechConfig defaults match 9Router specifications', () {
      const config = AiSpeechConfig();

      expect(config.ttsProvider, equals('9router'));
      expect(config.defaultTtsModel, equals('edge-tts/fa-IR-DilaraNeural'));
      expect(
        config.ttsApiUrl,
        equals('http://localhost:20128/v1/audio/speech'),
      );

      expect(config.sttProvider, equals('9router'));
      expect(config.defaultSttModel, equals('gemini/gemini-2.5-flash-lite'));
      expect(
        config.sttApiUrl,
        equals('http://localhost:20128/v1/audio/transcriptions'),
      );
    });

    test('AiSpeechConfig supports custom OpenAI compatible endpoints', () {
      const openAiConfig = AiSpeechConfig(
        ttsProvider: 'openai',
        ttsApiUrl: 'https://api.openai.com/v1/audio/speech',
        ttsApiKey: 'sk-test-key',
        defaultTtsModel: 'tts-1',
        sttProvider: 'openai',
        sttApiUrl: 'https://api.openai.com/v1/audio/transcriptions',
        sttApiKey: 'sk-test-key',
        defaultSttModel: 'whisper-1',
      );

      expect(openAiConfig.ttsProvider, equals('openai'));
      expect(openAiConfig.defaultTtsModel, equals('tts-1'));
      expect(openAiConfig.sttProvider, equals('openai'));
      expect(openAiConfig.defaultSttModel, equals('whisper-1'));
    });

    test('TtsRequest serializes to JSON with 9router default model', () {
      const defaultReq = TtsRequest(text: 'سلام دنیا');
      expect(defaultReq.toJson(), {
        'input': 'سلام دنیا',
        'text': 'سلام دنیا',
        'model': 'edge-tts/fa-IR-DilaraNeural',
        'language': 'fa',
        'speed': 1.0,
        'pitch': 1.0,
        'format': 'mp3',
      });

      final customReq = defaultReq.copyWith(
        model: 'openai/tts-1',
        voice: 'alloy',
        speed: 1.2,
      );
      expect(customReq.toJson(), {
        'input': 'سلام دنیا',
        'text': 'سلام دنیا',
        'model': 'openai/tts-1',
        'voice': 'alloy',
        'language': 'fa',
        'speed': 1.2,
        'pitch': 1.0,
        'format': 'mp3',
      });
    });

    test('SttOptions serializes with gemini/gemini-2.5-flash-lite default', () {
      const opts = SttOptions(language: 'fa', prompt: 'ریاضی دهم');
      expect(opts.toJson(), {
        'model': 'gemini/gemini-2.5-flash-lite',
        'language': 'fa',
        'prompt': 'ریاضی دهم',
      });

      final result = SttResult.fromJson({
        'text': 'مبحث لگاریتم',
        'language': 'fa',
        'confidence': 0.98,
        'durationMs': 2400,
      });

      expect(result.text, equals('مبحث لگاریتم'));
      expect(result.language, equals('fa'));
      expect(result.confidence, equals(0.98));
      expect(result.duration, equals(const Duration(milliseconds: 2400)));
    });

    test('AiApi synthesizeSpeech invokes /ai/v1/audio/tts endpoint', () async {
      RequestOptions? recordedOptions;
      final aiDio = Dio(BaseOptions(baseUrl: ApiEndpoints.aiBaseUrl));
      aiDio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            recordedOptions = options;
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: [0, 1, 2, 3],
              ),
            );
          },
        ),
      );

      final client = CoreApiClient(customAiDio: aiDio);
      final aiApi = AiApi(client);

      final bytes = await aiApi.synthesizeSpeech(
        const TtsRequest(text: 'آزمون پایان فصل'),
      );

      expect(recordedOptions?.method, equals('POST'));
      expect(recordedOptions?.path, equals(ApiEndpoints.aiTts));
      expect(bytes, equals([0, 1, 2, 3]));
    });

    test(
      'Riverpod ttsServiceProvider and sttServiceProvider resolve properly',
      () {
        final container = ProviderContainer();
        addTearDown(container.dispose);

        final ttsService = container.read(ttsServiceProvider);
        final sttService = container.read(sttServiceProvider);
        final speechConfig = container.read(aiSpeechConfigProvider);

        expect(ttsService, isA<TtsService>());
        expect(sttService, isA<SttService>());
        expect(
          speechConfig.defaultTtsModel,
          equals('edge-tts/fa-IR-DilaraNeural'),
        );
        expect(
          speechConfig.defaultSttModel,
          equals('gemini/gemini-2.5-flash-lite'),
        );
        expect(ttsService.state.value, equals(TtsPlaybackState.idle));
        expect(sttService.state.value, equals(SttRecognitionState.idle));
      },
    );
  });
}
