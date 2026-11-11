/// Represents a message turn in a multi-turn conversation with the Roadmap Pet Agent.
class PetVoiceMessage {
  final String id;
  final String role; // 'user' | 'assistant'
  final String text;
  final String? audioPath;
  final String? audioUrl;
  final int? durationSeconds;
  final List<double>? waveforms;
  final String? attachedImagePath;
  final String? attachedFileName;
  final DateTime timestamp;
  final bool isStreaming;

  const PetVoiceMessage({
    required this.id,
    required this.role,
    required this.text,
    this.audioPath,
    this.audioUrl,
    this.durationSeconds,
    this.waveforms,
    this.attachedImagePath,
    this.attachedFileName,
    required this.timestamp,
    this.isStreaming = false,
  });

  bool get isUser => role == 'user';
  bool get isAssistant => role == 'assistant';

  PetVoiceMessage copyWith({
    String? id,
    String? role,
    String? text,
    String? audioPath,
    String? audioUrl,
    int? durationSeconds,
    List<double>? waveforms,
    String? attachedImagePath,
    String? attachedFileName,
    DateTime? timestamp,
    bool? isStreaming,
  }) {
    return PetVoiceMessage(
      id: id ?? this.id,
      role: role ?? this.role,
      text: text ?? this.text,
      audioPath: audioPath ?? this.audioPath,
      audioUrl: audioUrl ?? this.audioUrl,
      durationSeconds: durationSeconds ?? this.durationSeconds,
      waveforms: waveforms ?? this.waveforms,
      attachedImagePath: attachedImagePath ?? this.attachedImagePath,
      attachedFileName: attachedFileName ?? this.attachedFileName,
      timestamp: timestamp ?? this.timestamp,
      isStreaming: isStreaming ?? this.isStreaming,
    );
  }
}
