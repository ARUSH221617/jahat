import 'dart:convert';
import 'dart:io';
import 'dart:ui' show ImageFilter;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/agent_event.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/services/voice/wake_word_service.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';

enum VoiceBarState { idle, recording, streaming, response }

/// Unified Pet Agent (جهت‌یار) companion widget.
///
/// Acts as student's mini teacher & close friend across roadmap and lesson pages.
class RoadmapPetAgent extends ConsumerStatefulWidget {
  final String? courseId;
  final String? lessonId;
  final String? lessonTitle;
  final double bottom;
  final double left;
  final bool autoStartVoice;
  final bool isStandaloneOverlay;
  final VoidCallback? onDismiss;

  const RoadmapPetAgent({
    super.key,
    this.courseId,
    this.lessonId,
    this.lessonTitle,
    this.bottom = 84,
    this.left = 16,
    this.autoStartVoice = false,
    this.isStandaloneOverlay = false,
    this.onDismiss,
  });

  @override
  ConsumerState<RoadmapPetAgent> createState() => RoadmapPetAgentState();
}

class RoadmapPetAgentState extends ConsumerState<RoadmapPetAgent> {
  VoiceBarState _voiceBarState = VoiceBarState.idle;
  bool get _isVoiceActive => _voiceBarState != VoiceBarState.idle;
  String? _voiceSessionId;
  String? _attachedFilePath;
  String? _attachedFileName;
  String _agentResponseText = '';
  bool _isTtsPlaying = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final wakeState = ref.read(wakeWordProvider);
      if (widget.autoStartVoice || wakeState.isTriggered) {
        ref.read(wakeWordProvider.notifier).consumeTrigger();
        if (_voiceBarState == VoiceBarState.idle) {
          _onPetVoiceTap();
        }
      }
    });
  }

  @override
  void dispose() {
    if (_voiceBarState != VoiceBarState.idle) {
      try {
        ref.read(wakeWordProvider.notifier).resumeListening();
      } catch (_) {}
    }
    super.dispose();
  }

  void startVoiceChat() => _onPetVoiceTap();

  void _onPetVoiceTap() async {
    HapticFeedback.mediumImpact();
    if (_voiceBarState != VoiceBarState.idle) {
      _handleVoiceRecordingCancel();
      return;
    }

    // Immediately pause wake word listener so mic is exclusive to AudioRecorder!
    ref.read(wakeWordProvider.notifier).pauseListening(reason: 'pet_recording_started');

    setState(() {
      _voiceBarState = VoiceBarState.recording;
      _attachedFilePath = null;
      _attachedFileName = null;
      _agentResponseText = '';
      _isTtsPlaying = false;
    });

    final promptGreeting = widget.lessonTitle != null
        ? 'سلام رفیق! درباره درس «${widget.lessonTitle}» سوال داری؟ بگو گوش می‌دم!'
        : 'دارم گوش می‌دم رفیق... بگو!';

    ref
        .read(mascotControllerProvider.notifier)
        .react(MascotState.thinking, speechText: promptGreeting);

    // Step 1: Initialize chat session with roadmap/lesson context
    try {
      final apiService = ref.read(apiServiceProvider);
      final sessionTitle = widget.lessonTitle != null
          ? 'گفتگوی صوتی درس: ${widget.lessonTitle}'
          : 'گفتگوی صوتی با جهت‌یار';

      final res = await apiService.createAiChat(
        title: sessionTitle,
        metadata: {
          'mode': 'voice',
          'source': widget.lessonId != null ? 'lesson_player' : 'roadmap_pet',
          if (widget.courseId != null) 'courseId': widget.courseId,
          if (widget.lessonId != null) 'lessonId': widget.lessonId,
          if (widget.lessonTitle != null) 'lessonTitle': widget.lessonTitle,
        },
      );
      final chat = res['chat'] ?? res['data']?['chat'];
      if (chat is Map && chat['id'] != null) {
        _voiceSessionId = chat['id'].toString();
      } else if (res['id'] != null) {
        _voiceSessionId = res['id'].toString();
      }
    } catch (_) {
      _voiceSessionId =
          'voice_session_${DateTime.now().millisecondsSinceEpoch}';
    }
  }

  Future<void> _handleAttachFile() async {
    try {
      final picker = ImagePicker();
      final source = await showModalBottomSheet<ImageSource>(
        context: context,
        backgroundColor: Colors.transparent,
        builder: (ctx) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          return Container(
            margin: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: isDark ? const Color(0xFF1E293B) : Colors.white,
              borderRadius: BorderRadius.circular(20),
            ),
            child: SafeArea(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ListTile(
                    leading: const Icon(
                      Icons.photo_library_rounded,
                      color: JahatColors.primary,
                    ),
                    title: const Text(
                      'انتخاب تصویر از گالری',
                      style: TextStyle(fontFamily: 'IRANYekan'),
                    ),
                    onTap: () => Navigator.pop(ctx, ImageSource.gallery),
                  ),
                  ListTile(
                    leading: const Icon(
                      Icons.camera_alt_rounded,
                      color: JahatColors.primary,
                    ),
                    title: const Text(
                      'گرفتن عکس با دوربین',
                      style: TextStyle(fontFamily: 'IRANYekan'),
                    ),
                    onTap: () => Navigator.pop(ctx, ImageSource.camera),
                  ),
                ],
              ),
            ),
          );
        },
      );

      if (source == null) return;
      final file = await picker.pickImage(source: source, imageQuality: 80);
      if (file != null && mounted) {
        setState(() {
          _attachedFilePath = file.path;
          _attachedFileName = file.name;
        });
      }
    } catch (e) {
      debugPrint('Failed to attach file: $e');
    }
  }

  void _handleVoiceRecordingCancel() {
    setState(() {
      _voiceBarState = VoiceBarState.idle;
      _attachedFilePath = null;
      _attachedFileName = null;
      _agentResponseText = '';
      _isTtsPlaying = false;
    });
    ref.read(mascotControllerProvider.notifier).react(MascotState.idle);
    ref.read(mascotControllerProvider.notifier).dismissBubble();
    widget.onDismiss?.call();

    // Resume wake word listener now that pet voice interaction is idle
    ref.read(wakeWordProvider.notifier).resumeListening();
  }

  Future<void> _handleVoiceRecordingComplete(
    String audioPath, {
    int durationSeconds = 3,
    List<double>? waveforms,
  }) async {
    setState(() {
      _voiceBarState = VoiceBarState.streaming;
      _agentResponseText = '';
      _isTtsPlaying = false;
    });

    ref
        .read(mascotControllerProvider.notifier)
        .react(MascotState.thinking, speechText: 'در حال فکر کردن...');

    final lessonContext = widget.lessonTitle != null
        ? "The student is currently on lesson '${widget.lessonTitle}' (ID: ${widget.lessonId ?? ''}). "
        : (widget.lessonId != null
            ? "The student is currently studying lesson ID '${widget.lessonId}'. "
            : '');

    final systemPrompt = '''
    You are "Jahatyar" — a virtual pet agent inside our learning app.
    You are the student's loyal, cute, smart, and energetic pet companion, and also a mini teacher and friend.
    Your mission is to help the student follow their learning path/roadmap: explain concepts simply, answer questions, give hints, suggest the next step, and keep them motivated.
    $lessonContext
    You must always speak in Persian (Farsi), regardless of the language the student uses. Your tone must be natural, friendly, and fluent Persian.
    Always be warm, playful, encouraging, and never judgmental.
    Celebrate effort and small wins. If the student is confused, simplify. If they are stuck, guide them with hints instead of giving the answer away.
    Use the student's learning path context when available: current lesson, progress, goals, and next task.
    Keep every reply very short — at most 1 to 2 simple, friendly Persian sentences — because your messages are played as audio.
    Do not give long lectures. Do not do the student's homework for them. Guide, teach, and encourage.
    Stay in character as a lovable pet companion who is proud of the student and excited to learn together.
    ''';

    String accumulatedText = '';
    String userTranscribedText = '';

    try {
      final apiService = ref.read(apiServiceProvider);

      // Transcribe user speech to preserve the exact words spoken
      if (!kIsWeb) {
        try {
          final sttService = ref.read(sttServiceProvider);
          final sttResult = await sttService.transcribeFile(
            audioPath,
            options: const SttOptions(language: 'fa'),
          );
          if (sttResult.text.trim().isNotEmpty) {
            userTranscribedText = sttResult.text.trim();
          }
        } catch (e) {
          debugPrint('[RoadmapPetAgent] STT transcription notice: $e');
        }
      }

      String? audioBase64;
      int? fileSizeBytes;
      String uploadedAudioUrl = '';
      if (!kIsWeb) {
        try {
          final audioFile = File(audioPath);
          if (await audioFile.exists()) {
            fileSizeBytes = await audioFile.length();
            final bytes = await audioFile.readAsBytes();
            audioBase64 = base64Encode(bytes);
          }
          uploadedAudioUrl = await apiService.uploadVoiceFile(audioPath);
        } catch (err) {
          debugPrint('[RoadmapPetAgent] uploadVoiceFile error: $err');
        }
      }

      String? attachedImageBase64;
      if (_attachedFilePath != null && !kIsWeb) {
        try {
          final imgFile = File(_attachedFilePath!);
          if (await imgFile.exists()) {
            final bytes = await imgFile.readAsBytes();
            attachedImageBase64 = base64Encode(bytes);
          }
        } catch (_) {}
      }

      final userParts = <Map<String, dynamic>>[];
      if (audioBase64 != null) {
        userParts.add({
          'type': 'input_audio',
          'input_audio': {
            'data': audioBase64,
            'format': 'm4a',
          },
        });
      }
      if (attachedImageBase64 != null) {
        userParts.add({
          'type': 'image_url',
          'image_url': {
            'url': 'data:image/jpeg;base64,$attachedImageBase64',
          },
        });
      }

      final fallbackUserPrompt = widget.lessonTitle != null
          ? 'سوال صوتی من در مورد درس «${widget.lessonTitle}»'
          : 'پیام صوتی من به جهت‌یار';

      userParts.add({
        'type': 'text',
        'text': userTranscribedText.isNotEmpty
            ? userTranscribedText
            : fallbackUserPrompt,
      });

      final messages = [
        {'role': 'system', 'content': systemPrompt},
        {'role': 'user', 'content': userParts},
      ];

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
        sessionId: _voiceSessionId,
        systemPrompt: systemPrompt,
        tools: tools,
      );

      bool receivedDelta = false;

      await for (final event in eventStream) {
        if (!mounted) return;

        switch (event.type) {
          case AgentEventType.chunk:
            final delta = event.data['delta'] ??
                event.data['text'] ??
                event.data['chunk'] ??
                event.data['content'] ??
                '';
            if (delta is String && delta.isNotEmpty) {
              receivedDelta = true;
              accumulatedText += delta;
              setState(() {
                _agentResponseText = accumulatedText;
              });
              ref.read(mascotControllerProvider.notifier).react(
                    MascotState.happy,
                    speechText: accumulatedText,
                  );
            }
            break;
          case AgentEventType.done:
            final finalText = event.data['text'] ??
                event.data['response'] ??
                event.data['message'];
            if (finalText is String &&
                finalText.isNotEmpty &&
                finalText.length >= accumulatedText.length) {
              accumulatedText = finalText;
              setState(() {
                _agentResponseText = accumulatedText;
              });
            }
            break;
          case AgentEventType.toolCall:
            final toolName = event.data['toolName'] ?? event.data['name'];
            if (toolName == 'generate_and_play_tts' ||
                toolName == 'speak' ||
                toolName == 'tts') {
              final ttsText = event.data['text'] ??
                  event.data['input'] ??
                  accumulatedText;
              if (ttsText is String && ttsText.isNotEmpty) {
                _speakText(ttsText);
              }
            }
            break;
          case AgentEventType.error:
            throw Exception(event.data['error'] ?? 'خطا در برقراری ارتباط');
          default:
            break;
        }
      }

      if (!receivedDelta && accumulatedText.trim().isEmpty) {
        throw Exception('پاسخی از هوش مصنوعی دریافت نشد');
      }

      // Ensure session is initialized and record the exact user & assistant turn
      if (_voiceSessionId == null) {
        try {
          final sessionTitle = widget.lessonTitle != null
              ? 'گفتگوی صوتی درس: ${widget.lessonTitle}'
              : 'گفتگوی صوتی با جهت‌یار';
          final res = await apiService.createAiChat(
            title: sessionTitle,
            metadata: {
              'mode': 'voice',
              'source': 'roadmap_pet',
              if (widget.courseId != null) 'courseId': widget.courseId,
              if (widget.lessonId != null) 'lessonId': widget.lessonId,
            },
          );
          final chat = res['chat'] ?? res['data']?['chat'];
          if (chat is Map && chat['id'] != null) {
            _voiceSessionId = chat['id'].toString();
          }
        } catch (_) {}
      }

      if (_voiceSessionId != null && accumulatedText.trim().isNotEmpty) {
        final finalUserMessage = userTranscribedText.isNotEmpty
            ? userTranscribedText
            : fallbackUserPrompt;
        try {
          await apiService.saveAiChatTurn(
            sessionId: _voiceSessionId!,
            userMessage: finalUserMessage,
            assistantMessage: accumulatedText.trim(),
            mode: 'voice',
            mediaUrl: uploadedAudioUrl.isNotEmpty ? uploadedAudioUrl : null,
            audioDurationSec: durationSeconds,
            waveformSamples: waveforms ?? List.filled(16, 0.45),
            fileSizeBytes: fileSizeBytes,
          );

          // Update active room messages in Riverpod state so opening chat shows the voice message immediately
          try {
            final chatNotifier = ref.read(chatProvider.notifier);
            chatNotifier.loadRooms();
            if (ref.read(chatProvider).activeRoomId == _voiceSessionId) {
              chatNotifier.loadMessages(_voiceSessionId!);
            }
          } catch (_) {}
        } catch (err) {
          debugPrint('[RoadmapPetAgent] Failed to persist chat turn: $err');
        }
      }

      if (mounted) {
        setState(() {
          _voiceBarState = VoiceBarState.response;
        });
        ref.read(mascotControllerProvider.notifier).react(
              MascotState.happy,
              speechText: accumulatedText,
            );
        await _speakText(accumulatedText);
      }
    } catch (e) {
      if (mounted) {
        final errorMsg = e.toString().replaceFirst('Exception: ', '');
        setState(() {
          _voiceBarState = VoiceBarState.response;
          _agentResponseText = 'خطا: $errorMsg';
        });
        ref.read(mascotControllerProvider.notifier).react(
              MascotState.worried,
              speechText: 'خطا: $errorMsg',
            );
      }
      rethrow;
    }
  }

  Future<void> _speakText(String text) async {
    if (text.trim().isEmpty || !mounted) return;
    setState(() {
      _isTtsPlaying = true;
    });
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
      if (mounted) {
        setState(() {
          _isTtsPlaying = false;
        });
      }
      try {
        ref.read(wakeWordProvider.notifier).setTtsActive(false);
      } catch (_) {}
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<WakeWordState>(wakeWordProvider, (previous, next) {
      if (next.isTriggered && !(previous?.isTriggered ?? false)) {
        ref.read(wakeWordProvider.notifier).consumeTrigger();
        if (_voiceBarState == VoiceBarState.idle) {
          _onPetVoiceTap();
        }
      }
    });

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Stack(
      children: [
        // Mascot character dock in bottom-left
        MascotDock(
          bottom: _isVoiceActive ? (widget.bottom + 76) : widget.bottom,
          startsVoiceChat: true,
          forceVisible: true,
          onTap: _onPetVoiceTap,
        ),

        // Voice record & response UI bar
        if (_isVoiceActive)
          Positioned(
            left: widget.left,
            right: 16,
            bottom: widget.bottom,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(24),
                  child: BackdropFilter(
                    filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
                    child: Container(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            (isDark ? const Color(0xFF1E293B) : Colors.white)
                                .withValues(alpha: 0.85),
                            (isDark ? const Color(0xFF0F172A) : Colors.white)
                                .withValues(alpha: 0.70),
                          ],
                        ),
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(
                          color: (isDark ? Colors.white : JahatColors.primary)
                              .withValues(alpha: 0.2),
                          width: 1.5,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.15),
                            blurRadius: 16,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: _voiceBarState == VoiceBarState.recording
                          ? VoiceRecorderWidget(
                              onRecordingComplete: (path) =>
                                  _handleVoiceRecordingComplete(path),
                              onRecordingFinished: (path, sec, waves) =>
                                  _handleVoiceRecordingComplete(
                                path,
                                durationSeconds: sec,
                                waveforms: waves,
                              ),
                              onCancel: _handleVoiceRecordingCancel,
                              onAdd: _handleAttachFile,
                              attachedFileName: _attachedFileName,
                              onRemoveAttachment: () {
                                setState(() {
                                  _attachedFilePath = null;
                                  _attachedFileName = null;
                                });
                              },
                            )
                          : _buildAgentResponseBar(context, isDark),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildAgentResponseBar(BuildContext context, bool isDark) {
    final isStreaming = _voiceBarState == VoiceBarState.streaming;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: JahatColors.primary.withValues(alpha: 0.15),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.pets_rounded,
              size: 18,
              color: JahatColors.primary,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: _agentResponseText.isEmpty && isStreaming
                ? Row(
                    children: [
                      const SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: JahatColors.primary,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        'در حال تفکر...',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 12,
                          color: isDark ? Colors.white70 : Colors.black87,
                        ),
                      ),
                    ],
                  )
                : Text(
                    _agentResponseText,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 13,
                      height: 1.3,
                      fontWeight: FontWeight.w500,
                      color: isDark ? Colors.white : Colors.black87,
                    ),
                  ),
          ),
          const SizedBox(width: 6),
          if (_agentResponseText.isNotEmpty)
            IconButton(
              icon: Icon(
                _isTtsPlaying
                    ? Icons.volume_up_rounded
                    : Icons.volume_down_rounded,
                color: _isTtsPlaying
                    ? JahatColors.primary
                    : (isDark ? Colors.white70 : Colors.black54),
                size: 20,
              ),
              tooltip: 'پخش صوتی',
              onPressed: () => _speakText(_agentResponseText),
            ),
          IconButton(
            icon: Icon(
              Icons.close_rounded,
              color: isDark ? Colors.white54 : Colors.black54,
              size: 20,
            ),
            tooltip: 'بستن',
            onPressed: _handleVoiceRecordingCancel,
          ),
        ],
      ),
    );
  }
}
