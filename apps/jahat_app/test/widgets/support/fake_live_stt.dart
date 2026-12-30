import 'package:jahat/services/api.dart';
import 'package:record/record.dart';

class FakeLiveStt implements SttService {
  static const partial = 'سلام';
  static const polished = 'سلام، جهت‌یار.';

  @override
  bool hasActiveLiveSession = false;

  @override
  Future<void> startListening({
    SttOptions options = const SttOptions(),
    void Function(String)? onPartialResult,
    Object? owner,
  }) async {
    hasActiveLiveSession = true;
    onPartialResult?.call(partial);
  }

  @override
  Stream<Amplitude> watchAmplitude(Duration interval) => const Stream.empty();

  @override
  Future<SttResult> stopListening({
    Object? owner,
    bool keepRecording = false,
  }) async {
    hasActiveLiveSession = false;
    return const SttResult(text: polished, duration: Duration(seconds: 1));
  }

  @override
  Future<void> cancelListening({Object? owner}) async {
    hasActiveLiveSession = false;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
