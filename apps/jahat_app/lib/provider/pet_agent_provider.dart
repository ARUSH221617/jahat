import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:record/record.dart';

import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/models/agent_event.dart';
import 'package:jahat/models/roadmap/pet_voice_message.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/services/voice/wake_word_service.dart';

enum VoiceBarState { idle, recording, streaming, conversation }

/// Provider to declare if the global persistent Pet Agent overlay is mounted at the app root.
/// Defaults to false in isolated widget tests, overridden to true in main.dart.
final hasGlobalPetAgentProvider = Provider<bool>((ref) => false);

/// Whether the Pet Agent stage is currently revealed on the bottom navigation
/// pet dock long-press. In the normal app flow the pet agent is hidden and only
/// appears while the user holds the pet icon in the bottom navigation bar.
class PetAgentRevealedNotifier extends Notifier<bool> {
  @override
  bool build() => false;

  @override
  set state(bool value) => super.state = value;
}

final petAgentRevealedProvider =
    NotifierProvider<PetAgentRevealedNotifier, bool>(
      PetAgentRevealedNotifier.new,
    );

/// Immutable state for the global Pet Agent.
class PetAgentState {
  final VoiceBarState voiceBarState;
  final List<PetVoiceMessage> messages;
  final String? voiceSessionId;
  final bool isExpanded;
  final bool isTtsPlaying;
  final String? currentlyPlayingMessageId;
  final String? attachedFilePath;
  final String? attachedFileName;

  // Background recording state
  final bool isRecording;
  final Duration recordingDuration;
  final List<double> amplitudes;
  final bool isAutoSubmitting;
  final String partialTranscript;
  final bool isFinalizingTranscript;

  // Dynamic context
  final String? courseId;
  final String? lessonId;
  final String? lessonTitle;

  // Compact dock & web/mic fallback UI state
  final bool isMinimized;
  final String? voiceFallbackNotice;

  /// Non-null when on-device STT threw [TinyAsrModelRequiredException].
  final String? pendingModelDownloadLang;

  const PetAgentState({
    this.voiceBarState = VoiceBarState.idle,
    this.messages = const [],
    this.voiceSessionId,
    this.isExpanded = false,
    this.isTtsPlaying = false,
    this.currentlyPlayingMessageId,
    this.attachedFilePath,
    this.attachedFileName,
    this.isRecording = false,
    this.recordingDuration = Duration.zero,
    this.amplitudes = const [],
    this.isAutoSubmitting = false,
    this.partialTranscript = '',
    this.isFinalizingTranscript = false,
    this.courseId,
    this.lessonId,
    this.lessonTitle,
    this.isMinimized = false,
    this.voiceFallbackNotice,
    this.pendingModelDownloadLang,
  });

  bool get isVoiceActive => voiceBarState != VoiceBarState.idle;
  bool get isStreaming => voiceBarState == VoiceBarState.streaming;

  PetVoiceMessage? get lastAssistantMessage {
    for (int i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role == 'assistant') {
        return messages[i];
      }
    }
    return null;
  }

  PetAgentState copyWith({
    VoiceBarState? voiceBarState,
    List<PetVoiceMessage>? messages,
    String? voiceSessionId,
    bool clearSessionId = false,
    bool? isExpanded,
    bool? isTtsPlaying,
    String? currentlyPlayingMessageId,
    bool clearPlayingMessageId = false,
    String? attachedFilePath,
    bool clearAttachedFilePath = false,
    String? attachedFileName,
    bool clearAttachedFileName = false,
    bool? isRecording,
    Duration? recordingDuration,
    List<double>? amplitudes,
    bool? isAutoSubmitting,
    String? partialTranscript,
    bool? isFinalizingTranscript,
    String? courseId,
    bool clearCourseId = false,
    String? lessonId,
    bool clearLessonId = false,
    String? lessonTitle,
    bool clearLessonTitle = false,
    bool? isMinimized,
    String? voiceFallbackNotice,
    bool clearVoiceFallbackNotice = false,
    String? pendingModelDownloadLang,
    bool clearPendingModelDownload = false,
  }) {
    return PetAgentState(
      voiceBarState: voiceBarState ?? this.voiceBarState,
      messages: messages ?? this.messages,
      voiceSessionId: clearSessionId
          ? null
          : (voiceSessionId ?? this.voiceSessionId),
      isExpanded: isExpanded ?? this.isExpanded,
      isTtsPlaying: isTtsPlaying ?? this.isTtsPlaying,
      currentlyPlayingMessageId: clearPlayingMessageId
          ? null
          : (currentlyPlayingMessageId ?? this.currentlyPlayingMessageId),
      attachedFilePath: clearAttachedFilePath
          ? null
          : (attachedFilePath ?? this.attachedFilePath),
      attachedFileName: clearAttachedFileName
          ? null
          : (attachedFileName ?? this.attachedFileName),
      isRecording: isRecording ?? this.isRecording,
      recordingDuration: recordingDuration ?? this.recordingDuration,
      amplitudes: amplitudes ?? this.amplitudes,
      isAutoSubmitting: isAutoSubmitting ?? this.isAutoSubmitting,
      partialTranscript: partialTranscript ?? this.partialTranscript,
      isFinalizingTranscript:
          isFinalizingTranscript ?? this.isFinalizingTranscript,
      courseId: clearCourseId ? null : (courseId ?? this.courseId),
      lessonId: clearLessonId ? null : (lessonId ?? this.lessonId),
      lessonTitle: clearLessonTitle ? null : (lessonTitle ?? this.lessonTitle),
      isMinimized: isMinimized ?? this.isMinimized,
      voiceFallbackNotice: clearVoiceFallbackNotice
          ? null
          : (voiceFallbackNotice ?? this.voiceFallbackNotice),
      pendingModelDownloadLang: clearPendingModelDownload
          ? null
          : (pendingModelDownloadLang ?? this.pendingModelDownloadLang),
    );
  }
}

/// Global provider for the Pet Agent state and operations.
final petAgentProvider = NotifierProvider<PetAgentNotifier, PetAgentState>(
  PetAgentNotifier.new,
);

/// Unified singleton controller managing the persistent conversation and background voice recorder.
class PetAgentNotifier extends AppNotifier<PetAgentState> {
  SttService? _stt;
  int _recordingGeneration = 0;
  Future<void>? _recordingStartup;
  StreamSubscription<Amplitude>? _amplitudeSubscription;
  Timer? _recordingTimer;
  CancelToken? _aiCancelToken;
  bool _isAiStopped = false;

  bool _hasDetectedSpeech = false;
  int _speechTicks = 0;
  int _silenceTicks = 0;

  @override
  PetAgentState build() {
    ref.onDispose(() {
      _cleanupRecorderResources();
      _aiCancelToken?.cancel('Provider disposed');
      _aiCancelToken = null;
      _recordingGeneration++;
      unawaited(_stt?.cancelListening(owner: this));
    });

    return PetAgentState(amplitudes: List.filled(32, 0.1, growable: true));
  }

  void _cleanupRecorderResources() {
    _recordingTimer?.cancel();
    _recordingTimer = null;
    _amplitudeSubscription?.cancel();
    _amplitudeSubscription = null;
  }

  /// Sets or updates the active learning context without wiping existing conversation turns.
  void setContext({
    String? courseId,
    String? lessonId,
    String? lessonTitle,
    bool clearLesson = false,
  }) {
    final shouldClearLesson =
        clearLesson || (lessonId == null && lessonTitle == null);
    state = state.copyWith(
      courseId: courseId,
      lessonId: lessonId,
      clearLessonId: shouldClearLesson,
      lessonTitle: lessonTitle,
      clearLessonTitle: shouldClearLesson,
    );
  }

  /// Opens the interactive conversation sheet without immediately starting mic recording.
  void openConversationSheet() {
    unawaited(HapticFeedback.mediumImpact());
    state = state.copyWith(
      voiceBarState: VoiceBarState.conversation,
      isExpanded: true,
      isMinimized: false,
      clearVoiceFallbackNotice: true,
    );
  }

  void setMinimized(bool minimized) {
    state = state.copyWith(isMinimized: minimized);
  }

  void toggleMinimized() {
    state = state.copyWith(isMinimized: !state.isMinimized);
  }

  void clearVoiceFallbackNotice() {
    if (state.voiceFallbackNotice != null) {
      state = state.copyWith(clearVoiceFallbackNotice: true);
    }
  }

  /// Falls back cleanly to text conversation when microphone/recorder is unavailable.
  void fallbackToTextConversation([String? notice]) {
    _cleanupRecorderResources();
    state = state.copyWith(
      voiceBarState: VoiceBarState.conversation,
      isRecording: false,
      isExpanded: true,
      isMinimized: false,
      partialTranscript: '',
      isFinalizingTranscript: false,
      voiceFallbackNotice: notice ?? 'دسترسی به میکروفون در این محیط فعال نیست؛ می‌توانید سوال خود را تایپ کنید.',
    );
    _resumeWakeWord();
  }

  /// Tapping the pet mascot opens the interactive conversation sheet (text + quick chips + mic).
  void onPetVoiceTap() {
    unawaited(HapticFeedback.mediumImpact());

    if (state.isMinimized) {
      state = state.copyWith(isMinimized: false);
    }

    if (state.isTtsPlaying) {
      stopTts();
    }

    if (state.voiceBarState == VoiceBarState.recording) {
      cancelVoiceRecording();
      return;
    }

    if (state.voiceBarState == VoiceBarState.conversation) {
      state = state.copyWith(isExpanded: !state.isExpanded);
      return;
    }

    openConversationSheet();
  }

  /// Explicitly starts a voice recording turn (used by wake word & sheet mic button).
  void startVoiceChat() {
    unawaited(HapticFeedback.mediumImpact());
    if (state.isTtsPlaying) {
      stopTts();
      startNextVoiceTurn();
      return;
    }
    if (state.voiceBarState == VoiceBarState.recording) {
      cancelVoiceRecording();
      return;
    }
    startRecording();
  }

  void startNextVoiceTurn() {
    unawaited(HapticFeedback.selectionClick());
    stopTts();
    startRecording();
  }

  /// Starts the persistent background audio recorder.
  Future<void> startRecording() async {
    if (state.isRecording || state.isStreaming) return;
    final generation = ++_recordingGeneration;
    final stt = ref.read(sttServiceProvider);
    _stt = stt;

    _cleanupRecorderResources();
    _speechTicks = 0;
    _silenceTicks = 0;
    _hasDetectedSpeech = false;

    state = state.copyWith(
      voiceBarState: VoiceBarState.recording,
      isRecording: true,
      isExpanded: state.messages.isEmpty ? false : state.isExpanded,
      recordingDuration: Duration.zero,
      isAutoSubmitting: false,
      isMinimized: false,
      clearVoiceFallbackNotice: true,
      clearPendingModelDownload: true,
      partialTranscript: '',
      isFinalizingTranscript: false,
      isTtsPlaying: false,
      clearPlayingMessageId: true,
      amplitudes: List.filled(32, 0.1, growable: true),
    );

    final promptGreeting = state.lessonTitle != null
        ? 'سلام رفیق! درباره درس «${state.lessonTitle}» سوال داری؟ بگو گوش می‌دم!'
        : 'دارم گوش می‌دم رفیق... بگو!';

    try {
      ref
          .read(mascotControllerProvider.notifier)
          .react(MascotState.thinking, speechText: promptGreeting);
    } catch (_) {}

    try {
      final startup = _startMicrophone(stt, generation);
      _recordingStartup = startup;
      await startup;
      if (_recordingGeneration != generation || !state.isRecording) return;

      // Start duration timer
      _recordingTimer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (state.isRecording) {
          state = state.copyWith(
            recordingDuration:
                state.recordingDuration + const Duration(seconds: 1),
          );
        }
      });

      // Start amplitude tracking and Hands-free VAD
      _amplitudeSubscription = stt
          .watchAmplitude(const Duration(milliseconds: 80))
          .listen(
            (amp) {
              final normalized = ((amp.current + 60) / 60).clamp(0.08, 1.0);
              final updatedAmps = List<double>.from(state.amplitudes);
              if (updatedAmps.isNotEmpty) updatedAmps.removeAt(0);
              updatedAmps.add(normalized);

              state = state.copyWith(amplitudes: updatedAmps);

              // Hands-free Voice Activity Detection (VAD)
              if (state.isRecording && !state.isAutoSubmitting) {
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
                    if (_silenceTicks >= 20 &&
                        state.recordingDuration.inSeconds >= 1) {
                      state = state.copyWith(isAutoSubmitting: true);
                      stopRecordingAndSend();
                    }
                  } else {
                    _silenceTicks = 0;
                  }
                }
              }
            },
            onError: (e) {
              debugPrint('[PetAgentNotifier] Amplitude tracking notice: $e');
            },
            cancelOnError: true,
          );
    } on TinyAsrModelRequiredException catch (e) {
      if (_recordingGeneration != generation || !state.isRecording) return;
      _requestModelDownload(e.suggestedLanguage);
    } catch (e) {
      if (_recordingGeneration != generation || !state.isRecording) return;
      debugPrint('[PetAgentNotifier] Failed to start background recording: $e');
      fallbackToTextConversation(
        'ضبط صدا در این دستگاه در دسترس نیست؛ می‌توانید پیام خود را تایپ کنید.',
      );
    }
  }

  Future<void> _startMicrophone(SttService stt, int generation) async {
    try {
      await ref
          .read(wakeWordProvider.notifier)
          .pauseListening(reason: 'pet_recording_started');
    } catch (_) {}
    if (_recordingGeneration != generation) return;
    await stt.startListening(
      owner: this,
      onPartialResult: (text) {
        if (_recordingGeneration == generation && state.isRecording) {
          state = state.copyWith(partialTranscript: text.trim());
        }
      },
    );
  }

  /// Finalizes speech recognition and sends its transcript to the AI stream.
  Future<void> stopRecordingAndSend() async {
    if (!state.isRecording || state.isStreaming) return;
    final generation = _recordingGeneration;
    _cleanupRecorderResources();

    var durationSec = state.recordingDuration.inSeconds;
    final waves = List<double>.of(state.amplitudes);

    state = state.copyWith(
      isRecording: false,
      voiceBarState: VoiceBarState.streaming,
      isTtsPlaying: false,
      clearPlayingMessageId: true,
      isFinalizingTranscript: true,
    );

    try {
      ref
          .read(mascotControllerProvider.notifier)
          .react(MascotState.thinking, speechText: 'در حال فکر کردن...');
    } catch (_) {}

    String? audioPath;
    String userTranscribedText;
    try {
      await _recordingStartup;
      if (_recordingGeneration != generation) return;
      final result = await _stt?.stopListening(
        owner: this,
        keepRecording: true,
      );
      audioPath = result?.localRecordingPath;
      if (_recordingGeneration != generation) {
        if (audioPath != null) {
          try {
            await File(audioPath).delete();
          } on FileSystemException catch (_) {}
        }
        return;
      }
      userTranscribedText = result?.text.trim() ?? '';
      durationSec = result?.duration?.inSeconds ?? durationSec;
      if (durationSec < 1) durationSec = 1;
      if (userTranscribedText.isEmpty) {
        fallbackToTextConversation(
          'گفتاری تشخیص داده نشد؛ دوباره تلاش کنید یا سوال خود را بنویسید.',
        );
        return;
      }
    } on TinyAsrModelRequiredException catch (e) {
      if (_recordingGeneration != generation) return;
      _requestModelDownload(e.suggestedLanguage);
      return;
    } catch (e) {
      if (_recordingGeneration != generation) return;
      debugPrint('[PetAgentNotifier] STT transcription notice: $e');
      fallbackToTextConversation(
        'تبدیل گفتار به متن انجام نشد؛ دوباره تلاش کنید یا سوال خود را بنویسید.',
      );
      return;
    }

    final userMsgId = 'user_${DateTime.now().millisecondsSinceEpoch}';
    final userTurn = PetVoiceMessage(
      id: userMsgId,
      role: 'user',
      text: userTranscribedText,
      audioPath: audioPath,
      durationSeconds: durationSec,
      waveforms: waves,
      attachedImagePath: state.attachedFilePath,
      attachedFileName: state.attachedFileName,
      timestamp: DateTime.now(),
    );

    final asstMsgId = 'asst_${DateTime.now().millisecondsSinceEpoch}';
    final asstTurn = PetVoiceMessage(
      id: asstMsgId,
      role: 'assistant',
      text: '',
      timestamp: DateTime.now(),
      isStreaming: true,
    );

    final updatedMessages = List<PetVoiceMessage>.from(state.messages)
      ..add(userTurn)
      ..add(asstTurn);

    state = state.copyWith(
      messages: updatedMessages,
      partialTranscript: '',
      isFinalizingTranscript: false,
    );

    await _executeAiTurn(
      userTurn: userTurn,
      assistantMsgId: asstMsgId,
      audioPath: audioPath,
      durationSeconds: durationSec,
      waveforms: waves,
    );
  }

  void _requestModelDownload(String language) {
    _cleanupRecorderResources();
    state = state.copyWith(
      isRecording: false,
      voiceBarState: VoiceBarState.conversation,
      partialTranscript: '',
      isFinalizingTranscript: false,
      pendingModelDownloadLang: language,
    );
    _resumeWakeWord();
  }

  void _resumeWakeWord() {
    if (_stt?.hasActiveLiveSession ?? false) return;
    try {
      ref.read(wakeWordProvider.notifier).resumeListening();
    } catch (_) {}
  }

  /// Clears any pending TinyASR model download prompt language code.
  void clearPendingModelDownload() {
    state = state.copyWith(clearPendingModelDownload: true);
  }

  /// Cancels recording and resumes listening or returns to conversation.
  Future<void> cancelVoiceRecording() async {
    final generation = ++_recordingGeneration;
    _cleanupRecorderResources();

    if (state.messages.isNotEmpty) {
      state = state.copyWith(
        voiceBarState: VoiceBarState.conversation,
        isRecording: false,
        clearAttachedFilePath: true,
        clearAttachedFileName: true,
        partialTranscript: '',
        isFinalizingTranscript: false,
      );
    } else {
      state = state.copyWith(
        voiceBarState: VoiceBarState.idle,
        isRecording: false,
        isExpanded: false,
        clearAttachedFilePath: true,
        clearAttachedFileName: true,
        partialTranscript: '',
        isFinalizingTranscript: false,
      );
      try {
        ref.read(mascotControllerProvider.notifier).resetToIdle();
      } catch (_) {}
    }

    await _stt?.cancelListening(owner: this);
    if (_recordingGeneration == generation) _resumeWakeWord();
  }

  /// Immediately stops an active AI streaming request.
  void stopAiRequest() {
    if (!state.isStreaming && _aiCancelToken == null) return;
    unawaited(HapticFeedback.lightImpact());
    _recordingGeneration++;
    unawaited(
      _stt?.cancelListening(owner: this).then((_) => _resumeWakeWord()),
    );
    _isAiStopped = true;
    _aiCancelToken?.cancel('User stopped AI response');
    _aiCancelToken = null;
    stopTts();

    // Mark current streaming assistant message as finished
    final list = List<PetVoiceMessage>.from(state.messages);
    final idx = list.indexWhere((m) => m.role == 'assistant' && m.isStreaming);
    if (idx != -1) {
      final currentText = list[idx].text;
      list[idx] = list[idx].copyWith(
        text: currentText.isNotEmpty ? currentText : 'پاسخ متوقف شد.',
        isStreaming: false,
      );
    }

    state = state.copyWith(
      voiceBarState: VoiceBarState.conversation,
      messages: list,
      partialTranscript: '',
      isFinalizingTranscript: false,
      isTtsPlaying: false,
      clearPlayingMessageId: true,
    );

    try {
      ref.read(mascotControllerProvider.notifier).resetToIdle();
    } catch (_) {}

    try {
      ref.read(wakeWordProvider.notifier).resumeListening();
    } catch (_) {}
  }

  /// Resets the conversation session. If [startRecording] is true, starts a fresh recording.
  /// Otherwise, resets state to idle and completely hides the voice area (returning to Hodhod idle).
  void resetConversation({bool startRecording = false}) {
    unawaited(HapticFeedback.mediumImpact());
    stopTts();
    stopAiRequest();
    final generation = ++_recordingGeneration;
    _cleanupRecorderResources();
    final cancellation = _stt?.cancelListening(owner: this);

    state = state.copyWith(
      messages: const [],
      clearSessionId: true,
      clearAttachedFilePath: true,
      clearAttachedFileName: true,
      isExpanded: false,
      voiceBarState: VoiceBarState.idle,
      isRecording: false,
      partialTranscript: '',
      isFinalizingTranscript: false,
    );

    if (startRecording) {
      try {
        ref
            .read(mascotControllerProvider.notifier)
            .react(
              MascotState.happy,
              speechText: 'گفتگوی جدید شروع شد! بگو، گوش می‌دم.',
            );
      } catch (_) {}

      unawaited(this.startRecording());
    } else {
      try {
        ref.read(mascotControllerProvider.notifier).resetToIdle();
      } catch (_) {}

      if (cancellation == null) {
        _resumeWakeWord();
      } else {
        unawaited(
          cancellation.then((_) {
            if (_recordingGeneration == generation) _resumeWakeWord();
          }),
        );
      }
    }
  }

  /// Resets the conversation session and closes/hides the voice area.
  void closeAndResetVoiceArea() => resetConversation(startRecording: false);

  /// Sends a quick prompt chip (e.g. "یک مثال بزن").
  Future<void> sendQuickPrompt(String promptText) async {
    if (promptText.trim().isEmpty || state.isRecording || state.isStreaming) {
      return;
    }
    unawaited(HapticFeedback.selectionClick());
    stopTts();

    state = state.copyWith(
      voiceBarState: VoiceBarState.streaming,
      isTtsPlaying: false,
      clearPlayingMessageId: true,
    );

    try {
      ref
          .read(mascotControllerProvider.notifier)
          .react(MascotState.thinking, speechText: 'در حال بررسی...');
    } catch (_) {}

    final userMsgId = 'user_${DateTime.now().millisecondsSinceEpoch}';
    final userTurn = PetVoiceMessage(
      id: userMsgId,
      role: 'user',
      text: promptText.trim(),
      timestamp: DateTime.now(),
    );

    final asstMsgId = 'asst_${DateTime.now().millisecondsSinceEpoch}';
    final asstTurn = PetVoiceMessage(
      id: asstMsgId,
      role: 'assistant',
      text: '',
      timestamp: DateTime.now(),
      isStreaming: true,
    );

    final updated = List<PetVoiceMessage>.from(state.messages)
      ..add(userTurn)
      ..add(asstTurn);

    state = state.copyWith(messages: updated);

    await _executeAiTurn(userTurn: userTurn, assistantMsgId: asstMsgId);
  }

  /// Core streaming execution sending multi-turn messages to backend LLM.
  Future<void> _executeAiTurn({
    required PetVoiceMessage userTurn,
    required String assistantMsgId,
    String? audioPath,
    int durationSeconds = 3,
    List<double>? waveforms,
  }) async {
    final lessonContext = state.lessonTitle != null
        ? "The student is currently on lesson '${state.lessonTitle}' (ID: ${state.lessonId ?? ''}). "
        : (state.lessonId != null
              ? "The student is currently studying lesson ID '${state.lessonId}'. "
              : '');

    final systemPrompt =
        '''
    You are "Jahatyar" — a virtual pet agent inside our learning app.
    You are the student's loyal, cute, smart, and energetic pet companion, and also a mini teacher and friend.
    Your mission is to help the student follow their learning path/roadmap: explain concepts simply, answer questions, give hints, suggest the next step, and keep them motivated.
    $lessonContext
    You are in a continuous conversation with the student. Maintain memory of what was previously discussed in this session.
    You must always speak in Persian (Farsi), regardless of the language the student uses. Your tone must be natural, friendly, and fluent Persian.
    Always be warm, playful, encouraging, and never judgmental.
    Celebrate effort and small wins. If the student is confused, simplify. If they are stuck, guide them with hints instead of giving the answer away.
    Use the student's learning path context when available: current lesson, progress, goals, and next task.
    Keep every reply concise and friendly — 1 to 3 simple Persian sentences — because your messages can be played as audio.
    Do not give long boring lectures. Do not do the student's homework for them. Guide, teach, and encourage.
    Stay in character as a lovable pet companion who is proud of the student and excited to learn together.
    ''';

    String accumulatedText = '';
    _isAiStopped = false;
    _aiCancelToken = CancelToken();

    try {
      final apiService = ref.read(apiServiceProvider);

      int? fileSizeBytes;
      Future<String>? audioUpload;
      if (audioPath != null && !kIsWeb) {
        try {
          final audioFile = File(audioPath);
          if (audioFile.existsSync()) {
            fileSizeBytes = audioFile.lengthSync();
            audioUpload = apiService.uploadVoiceFile(audioPath);
          }
        } catch (err) {
          debugPrint('[PetAgentNotifier] uploadVoiceFile error: $err');
        }
      }

      String? attachedImageBase64;
      if (userTurn.attachedImagePath != null && !kIsWeb) {
        try {
          final imgFile = File(userTurn.attachedImagePath!);
          if (imgFile.existsSync()) {
            final bytes = imgFile.readAsBytesSync();
            attachedImageBase64 = base64Encode(bytes);
          }
        } catch (_) {}
      }

      // Build multi-turn messages array for LLM context
      final messages = <Map<String, dynamic>>[
        {'role': 'system', 'content': systemPrompt},
      ];

      // Add historical turns before the current user turn
      for (final msg in state.messages) {
        if (msg.id == userTurn.id || msg.id == assistantMsgId) continue;
        if (msg.text.trim().isNotEmpty) {
          messages.add({'role': msg.role, 'content': msg.text.trim()});
        }
      }

      // Prepare current user turn content
      final userParts = <Map<String, dynamic>>[];
      if (attachedImageBase64 != null) {
        userParts.add({
          'type': 'image_url',
          'image_url': {'url': 'data:image/jpeg;base64,$attachedImageBase64'},
        });
      }
      userParts.add({'type': 'text', 'text': userTurn.text});

      messages.add({'role': 'user', 'content': userParts});

      final tools = [
        {
          'name': 'generate_and_play_tts',
          'description': 'تولید و پخش صدای گفتاری (TTS) برای پاسخ صوتی پت',
          'parameters': {
            'type': 'object',
            'properties': {
              'text': {'type': 'string', 'description': 'متن کوتاه پاسخ'},
            },
            'required': ['text'],
          },
        },
      ];

      final eventStream = apiService.sendAiTextStream(
        messages,
        model: 'ag/gemini-3.8-flash-medium',
        sessionId: state.voiceSessionId,
        systemPrompt: systemPrompt,
        tools: tools,
        cancelToken: _aiCancelToken,
      );

      bool receivedDelta = false;

      await for (final event in eventStream) {
        if (_isAiStopped) break;
        switch (event.type) {
          case AgentEventType.chunk:
            final delta =
                event.data['delta'] ??
                event.data['text'] ??
                event.data['chunk'] ??
                event.data['content'] ??
                '';
            if (delta is String && delta.isNotEmpty) {
              receivedDelta = true;
              accumulatedText += delta;
              _updateAssistantMessage(assistantMsgId, accumulatedText);
              try {
                ref
                    .read(mascotControllerProvider.notifier)
                    .react(MascotState.happy, speechText: accumulatedText);
              } catch (_) {}
            }
            break;
          case AgentEventType.done:
            final finalText =
                event.data['text'] ??
                event.data['response'] ??
                event.data['message'];
            if (finalText is String &&
                finalText.isNotEmpty &&
                finalText.length >= accumulatedText.length) {
              accumulatedText = finalText;
              _updateAssistantMessage(
                assistantMsgId,
                accumulatedText,
                isStreaming: false,
              );
            }
            break;
          case AgentEventType.toolCall:
            final toolName = event.data['toolName'] ?? event.data['name'];
            if (toolName == 'generate_and_play_tts' ||
                toolName == 'speak' ||
                toolName == 'tts') {
              final ttsText =
                  event.data['text'] ?? event.data['input'] ?? accumulatedText;
              if (ttsText is String && ttsText.isNotEmpty) {
                await speakText(ttsText, messageId: assistantMsgId);
              }
            }
            break;
          case AgentEventType.error:
            if (_isAiStopped) break;
            throw Exception(event.data['error'] ?? 'خطا در برقراری ارتباط');
          default:
            break;
        }
      }

      if (_isAiStopped) return;

      if (!receivedDelta && accumulatedText.trim().isEmpty) {
        throw Exception('پاسخی از هوش مصنوعی دریافت نشد');
      }

      // Ensure persistent session ID is registered
      if (state.voiceSessionId == null) {
        try {
          final sessionTitle = state.lessonTitle != null
              ? 'گفتگوی صوتی درس: ${state.lessonTitle}'
              : 'گفتگوی صوتی با جهت‌یار';
          final res = await apiService.createAiChat(
            title: sessionTitle,
            metadata: {
              'mode': 'voice',
              'source': 'pet_agent',
              if (state.courseId != null) 'courseId': state.courseId,
              if (state.lessonId != null) 'lessonId': state.lessonId,
            },
          );
          final sid = res['chat']?['id'] as String?;
          if (sid != null) {
            state = state.copyWith(voiceSessionId: sid);
          }
        } catch (_) {}
      }

      // Persist turn in chat database
      if (state.voiceSessionId case final sessionId?) {
        unawaited(
          (audioUpload ?? Future.value('')).then(
            (uploadedAudioUrl) => apiService
                .saveAiChatTurn(
                  sessionId: sessionId,
                  userMessage: userTurn.text,
                  assistantMessage: accumulatedText,
                  mode: 'voice',
                  mediaUrl: uploadedAudioUrl.isNotEmpty
                      ? uploadedAudioUrl
                      : null,
                  audioDurationSec: durationSeconds,
                  waveformSamples: waveforms,
                  fileSizeBytes: fileSizeBytes,
                )
                .catchError((_) => <String, dynamic>{}),
          ),
        );
      }

      // Transition to conversation state
      _updateAssistantMessage(
        assistantMsgId,
        accumulatedText,
        isStreaming: false,
      );
      state = state.copyWith(voiceBarState: VoiceBarState.conversation);

      try {
        ref.read(wakeWordProvider.notifier).resumeListening();
      } catch (_) {}

      // Play audio TTS if not already spoken by toolCall
      if (!state.isTtsPlaying && accumulatedText.trim().isNotEmpty) {
        try {
          ref
              .read(mascotControllerProvider.notifier)
              .react(MascotState.happy, speechText: accumulatedText);
        } catch (_) {}
        await speakText(accumulatedText.trim(), messageId: assistantMsgId);
      }
    } catch (e) {
      if (_isAiStopped) return;
      final errorMsg = e.toString().replaceFirst('Exception: ', '');
      _updateAssistantMessage(
        assistantMsgId,
        'متاسفانه نتونستم پاسخ بدم: $errorMsg',
        isStreaming: false,
      );
      state = state.copyWith(voiceBarState: VoiceBarState.conversation);
      try {
        ref.read(wakeWordProvider.notifier).resumeListening();
      } catch (_) {}
    } finally {
      _aiCancelToken = null;
    }
  }

  void _updateAssistantMessage(String msgId, String text, {bool? isStreaming}) {
    final list = List<PetVoiceMessage>.from(state.messages);
    final idx = list.indexWhere((m) => m.id == msgId);
    if (idx != -1) {
      list[idx] = list[idx].copyWith(
        text: text,
        isStreaming: isStreaming ?? list[idx].isStreaming,
      );
      state = state.copyWith(messages: list);
    }
  }

  /// Synthesizes and plays text via TTS.
  Future<void> speakText(String text, {String? messageId}) async {
    if (text.trim().isEmpty) return;
    state = state.copyWith(
      isTtsPlaying: true,
      currentlyPlayingMessageId: messageId,
    );
    try {
      ref.read(wakeWordProvider.notifier).setTtsActive(true);
    } catch (_) {}

    try {
      final ttsService = ref.read(ttsServiceProvider);
      await ttsService.speak(text);
    } catch (_) {
      try {
        final apiService = ref.read(apiServiceProvider);
        await apiService.generateAiAudio(text: text);
      } catch (_) {}
    } finally {
      state = state.copyWith(isTtsPlaying: false, clearPlayingMessageId: true);
      try {
        ref.read(wakeWordProvider.notifier).setTtsActive(false);
      } catch (_) {}
    }
  }

  /// Stops TTS speech synthesis playback.
  void stopTts() {
    try {
      final ttsService = ref.read(ttsServiceProvider);
      ttsService.stop();
    } catch (_) {}
    state = state.copyWith(isTtsPlaying: false, clearPlayingMessageId: true);
    try {
      ref.read(wakeWordProvider.notifier).setTtsActive(false);
    } catch (_) {}
  }

  void setExpanded(bool expanded) {
    state = state.copyWith(isExpanded: expanded);
  }

  void toggleExpanded() {
    state = state.copyWith(isExpanded: !state.isExpanded);
  }

  void setAttachment(String? path, String? name) {
    state = state.copyWith(attachedFilePath: path, attachedFileName: name);
  }

  void removeAttachment() {
    state = state.copyWith(
      clearAttachedFilePath: true,
      clearAttachedFileName: true,
    );
  }

  Future<void> attachFromPicker(ImageSource source) async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: source,
        maxWidth: 1024,
        maxHeight: 1024,
        imageQuality: 85,
      );
      if (picked != null) {
        setAttachment(picked.path, picked.name);
      }
    } catch (err) {
      debugPrint('[PetAgentNotifier] Error picking image: $err');
    }
  }
}
