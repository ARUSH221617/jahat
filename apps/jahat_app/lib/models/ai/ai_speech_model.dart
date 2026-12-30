import 'package:flutter/foundation.dart';

/// Request configuration for Text-To-Speech (TTS) synthesis.
@immutable
class TtsRequest {
  final String text;
  final String? model;
  final String? voice;
  final String language;
  final double speed;
  final double pitch;
  final String format;

  const TtsRequest({
    required this.text,
    this.model,
    this.voice,
    this.language = 'fa',
    this.speed = 1.0,
    this.pitch = 1.0,
    this.format = 'mp3',
  });

  Map<String, dynamic> toJson({
    String defaultModel = 'edge-tts/fa-IR-DilaraNeural',
  }) => {
    'input': text,
    'text': text,
    'model': model ?? defaultModel,
    if (voice != null) 'voice': voice,
    'language': language,
    'speed': speed,
    'pitch': pitch,
    'format': format,
  };

  TtsRequest copyWith({
    String? text,
    String? model,
    String? voice,
    String? language,
    double? speed,
    double? pitch,
    String? format,
  }) {
    return TtsRequest(
      text: text ?? this.text,
      model: model ?? this.model,
      voice: voice ?? this.voice,
      language: language ?? this.language,
      speed: speed ?? this.speed,
      pitch: pitch ?? this.pitch,
      format: format ?? this.format,
    );
  }
}

/// Request options for Speech-To-Text (STT) audio transcription.
@immutable
class SttOptions {
  final String? model;
  final String language;
  final String? prompt;
  final double? temperature;

  const SttOptions({
    this.model,
    this.language = 'fa',
    this.prompt,
    this.temperature,
  });

  Map<String, dynamic> toJson({
    String defaultModel = 'gemini/gemini-2.5-flash-lite',
  }) => {
    'model': model ?? defaultModel,
    'language': language,
    if (prompt != null) 'prompt': prompt,
    if (temperature != null) 'temperature': temperature,
  };
}

/// Result returned from Speech-To-Text (STT) transcription.
@immutable
class SttResult {
  final String text;
  final String? language;
  final double? confidence;
  final Duration? duration;

  /// Temporary audio retained by live recognition for local playback.
  final String? localRecordingPath;

  const SttResult({
    required this.text,
    this.language,
    this.confidence,
    this.duration,
    this.localRecordingPath,
  });

  factory SttResult.fromJson(Map<String, dynamic> json) => SttResult(
    text: json['text'] as String? ?? '',
    language: json['language'] as String?,
    confidence: (json['confidence'] as num?)?.toDouble(),
    duration: json['durationMs'] != null
        ? Duration(milliseconds: (json['durationMs'] as num).toInt())
        : null,
  );

  Map<String, dynamic> toJson() => {
    'text': text,
    if (language != null) 'language': language,
    if (confidence != null) 'confidence': confidence,
    if (duration != null) 'durationMs': duration!.inMilliseconds,
  };
}
