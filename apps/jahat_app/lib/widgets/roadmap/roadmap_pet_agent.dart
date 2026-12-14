import 'dart:io';
import 'dart:ui' show ImageFilter;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/models/roadmap/pet_voice_message.dart';
import 'package:jahat/provider/pet_agent_provider.dart';
import 'package:jahat/services/voice/wake_word_service.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/mascot/mascot_view.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';

export 'package:jahat/provider/pet_agent_provider.dart' show VoiceBarState;

/// Unified Pet Agent (جهت‌یار) companion widget.
///
/// Acts as student's mini teacher & close friend across roadmap and lesson pages.
/// Supports multi-turn continuous conversation via an inline popup voice area.
/// Binds directly to [petAgentProvider] to ensure state and background recording
/// persist across all pages in the application.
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
  late final ScrollController _chatScrollController;
  late final TextEditingController _textInputController;

  @override
  void initState() {
    super.initState();
    _chatScrollController = ScrollController();
    _textInputController = TextEditingController();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;

      Future.microtask(() {
        if (!mounted) return;
        // Update contextual information if provided by host page
        if (widget.courseId != null ||
            widget.lessonId != null ||
            widget.lessonTitle != null) {
          ref
              .read(petAgentProvider.notifier)
              .setContext(
                courseId: widget.courseId,
                lessonId: widget.lessonId,
                lessonTitle: widget.lessonTitle,
              );
        }

        final wakeState = ref.read(wakeWordProvider);
        if (widget.autoStartVoice || wakeState.isTriggered) {
          ref.read(wakeWordProvider.notifier).consumeTrigger();
          final currentBarState = ref.read(petAgentProvider).voiceBarState;
          if (currentBarState == VoiceBarState.idle) {
            ref.read(petAgentProvider.notifier).startVoiceChat();
          }
        }
      });
    });
  }

  @override
  void didUpdateWidget(covariant RoadmapPetAgent oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.courseId != widget.courseId ||
        oldWidget.lessonId != widget.lessonId ||
        oldWidget.lessonTitle != widget.lessonTitle) {
      Future.microtask(() {
        if (!mounted) return;
        ref
            .read(petAgentProvider.notifier)
            .setContext(
              courseId: widget.courseId,
              lessonId: widget.lessonId,
              lessonTitle: widget.lessonTitle,
            );
      });
    }
  }

  @override
  void dispose() {
    _chatScrollController.dispose();
    _textInputController.dispose();
    super.dispose();
  }

  void _sendTextInput(PetAgentNotifier notifier) {
    final text = _textInputController.text.trim();
    if (text.isEmpty) return;
    _textInputController.clear();
    notifier.clearVoiceFallbackNotice();
    notifier.sendQuickPrompt(text);
  }

  void startVoiceChat() => ref.read(petAgentProvider.notifier).startVoiceChat();

  void closePopup() => ref.read(petAgentProvider.notifier).setExpanded(false);

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_chatScrollController.hasClients) {
        _chatScrollController.animateTo(
          _chatScrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _handleAttachFile() async {
    try {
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
      if (source != null) {
        await ref.read(petAgentProvider.notifier).attachFromPicker(source);
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<WakeWordState>(wakeWordProvider, (previous, next) {
      if (next.isTriggered && !(previous?.isTriggered ?? false)) {
        ref.read(wakeWordProvider.notifier).consumeTrigger();
        if (!ref.read(petAgentProvider).isVoiceActive) {
          ref.read(petAgentProvider.notifier).startVoiceChat();
        }
      }
    });

    final agentState = ref.watch(petAgentProvider);
    final notifier = ref.read(petAgentProvider.notifier);

    // Auto-scroll when messages update
    ref.listen<List<PetVoiceMessage>>(
      petAgentProvider.select((s) => s.messages),
      (prev, next) {
        if (next.length != (prev?.length ?? 0)) {
          _scrollToBottom();
        }
      },
    );

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final screenHeight = MediaQuery.of(context).size.height;
    final double popupHeight = (screenHeight * 0.48).clamp(300.0, 380.0);

    return Material(
      type: MaterialType.transparency,
      child: SizedBox.expand(
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            // Voice record & conversation popup UI area (animated smoothly when navigating between pages)
            if (agentState.isVoiceActive)
              AnimatedPositioned(
                duration: JahatMotion.durationModerate,
                curve: JahatMotion.settle,
                left: widget.left,
                right: 16,
                bottom: widget.bottom,
                child: SafeArea(
                  top: false,
                  bottom: false,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 4,
                      vertical: 2,
                    ),
                    child: AnimatedSize(
                      duration: JahatMotion.durationModerate,
                      curve: JahatMotion.settle,
                      alignment: Alignment.bottomCenter,
                      child:
                          agentState.voiceBarState == VoiceBarState.recording &&
                              !agentState.isExpanded
                          ? _buildInitialRecordingBar(
                              context,
                              isDark,
                              agentState,
                              notifier,
                            )
                          : (agentState.isExpanded
                                ? _buildConversationPopup(
                                    context,
                                    isDark,
                                    popupHeight,
                                    agentState,
                                    notifier,
                                  )
                                : _buildMiniLightPill(
                                    context,
                                    isDark,
                                    agentState,
                                    notifier,
                                  )),
                    ),
                  ),
                ),
              ),

            // Mascot character dock in bottom-left (animated smoothly when navigating between pages)
            if (!agentState.isExpanded)
              MascotDock(
                animationDuration: JahatMotion.durationModerate,
                animationCurve: JahatMotion.settle,
                bottom: agentState.isVoiceActive
                    ? (agentState.voiceBarState == VoiceBarState.recording
                          ? (widget.bottom + 84.0)
                          : (widget.bottom + 68.0))
                    : widget.bottom,
                left: widget.left,
                startsVoiceChat: true,
                forceVisible: true,
                onTap: notifier.onPetVoiceTap,
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildInitialRecordingBar(
    BuildContext context,
    bool isDark,
    PetAgentState agentState,
    PetAgentNotifier notifier,
  ) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
        child: Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                (isDark ? const Color(0xFF1E293B) : Colors.white).withValues(
                  alpha: 0.85,
                ),
                (isDark ? const Color(0xFF0F172A) : Colors.white).withValues(
                  alpha: 0.70,
                ),
              ],
            ),
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: (isDark ? Colors.white : JahatColors.primary).withValues(
                alpha: 0.2,
              ),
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
          child: VoiceRecorderWidget(
            onRecordingComplete: (path) =>
                notifier.stopRecordingAndSend(overrideAudioPath: path),
            onRecordingFinished: (path, sec, waves) =>
                notifier.stopRecordingAndSend(
                  overrideAudioPath: path,
                  durationSeconds: sec,
                  waveforms: waves,
                ),
            onCancel: () {
              notifier.cancelVoiceRecording();
              widget.onDismiss?.call();
            },
            onFallbackToText: notifier.fallbackToTextConversation,
            onAdd: _handleAttachFile,
            attachedFileName: agentState.attachedFileName,
            onRemoveAttachment: notifier.removeAttachment,
          ),
        ),
      ),
    );
  }

  Widget _buildMiniLightPill(
    BuildContext context,
    bool isDark,
    PetAgentState agentState,
    PetAgentNotifier notifier,
  ) {
    final isStreaming = agentState.isStreaming;
    final lastAssistantMsg = agentState.lastAssistantMessage;
    final textSnippet =
        lastAssistantMsg != null && lastAssistantMsg.text.isNotEmpty
        ? lastAssistantMsg.text
        : (isStreaming ? 'در حال پاسخ دادن...' : 'گفتگو با جهت‌یار');

    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 8, sigmaY: 8),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          decoration: BoxDecoration(
            color: (isDark ? const Color(0xFF1E293B) : Colors.white).withValues(
              alpha: 0.82,
            ),
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: (isDark ? Colors.white24 : JahatColors.primary).withValues(
                alpha: 0.25,
              ),
              width: 1.2,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.12),
                blurRadius: 12,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: Directionality(
            textDirection: TextDirection.rtl,
            child: Row(
              children: [
                // Pet mascot avatar / TTS speaker button
                GestureDetector(
                  onTap: () {
                    if (agentState.isTtsPlaying) {
                      notifier.stopTts();
                    } else if (lastAssistantMsg != null &&
                        lastAssistantMsg.text.isNotEmpty) {
                      notifier.speakText(
                        lastAssistantMsg.text,
                        messageId: lastAssistantMsg.id,
                      );
                    }
                  },
                  child: Container(
                    padding: const EdgeInsets.all(6),
                    decoration: BoxDecoration(
                      color: JahatColors.primary.withValues(alpha: 0.15),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      agentState.isTtsPlaying
                          ? Icons.volume_up_rounded
                          : Icons.pets_rounded,
                      size: 18,
                      color: JahatColors.primary,
                    ),
                  ),
                ),
                const SizedBox(width: 8),

                // Snippet text (tappable to expand history)
                Expanded(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => notifier.setExpanded(true),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              'جهت‌یار',
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                color: isDark ? Colors.white : Colors.black87,
                              ),
                            ),
                            if (isStreaming) ...[
                              const SizedBox(width: 6),
                              const SizedBox(
                                width: 10,
                                height: 10,
                                child: CircularProgressIndicator(
                                  strokeWidth: 1.5,
                                  color: JahatColors.primary,
                                ),
                              ),
                            ],
                          ],
                        ),
                        Text(
                          textSnippet,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 12,
                            color: isDark ? Colors.white70 : Colors.black87,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

                const SizedBox(width: 6),

                // Mic button (Barge-in / Speak Next)
                Material(
                  color: JahatColors.primary,
                  shape: const CircleBorder(),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(20),
                    onTap: isStreaming ? null : notifier.startNextVoiceTurn,
                    child: const Padding(
                      padding: EdgeInsets.all(7),
                      child: Icon(
                        Icons.mic_rounded,
                        size: 16,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 4),

                // Expand button to view full history
                IconButton(
                  icon: const Icon(Icons.unfold_more_rounded, size: 20),
                  tooltip: 'مشاهده تاریخچه گفتگو',
                  color: isDark ? Colors.white70 : Colors.black54,
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(
                    minWidth: 32,
                    minHeight: 32,
                  ),
                  onPressed: () => notifier.setExpanded(true),
                ),

                // If AI is working to send response (streaming), show stop button (square) to cancel AI request;
                // Otherwise show close button that resets conversation and completely hides the voice area.
                if (isStreaming)
                  IconButton(
                    icon: const Icon(Icons.stop_rounded, size: 20),
                    tooltip: 'توقف پاسخ',
                    color: Theme.of(context).colorScheme.error,
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(
                      minWidth: 32,
                      minHeight: 32,
                    ),
                    onPressed: notifier.stopAiRequest,
                  )
                else
                  IconButton(
                    icon: const Icon(Icons.close_rounded, size: 18),
                    tooltip: 'بستن',
                    color: isDark ? Colors.white70 : Colors.black54,
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(
                      minWidth: 32,
                      minHeight: 32,
                    ),
                    onPressed: notifier.closeAndResetVoiceArea,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildConversationPopup(
    BuildContext context,
    bool isDark,
    double popupHeight,
    PetAgentState agentState,
    PetAgentNotifier notifier,
  ) {
    final isStreaming = agentState.isStreaming;

    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
        child: Container(
          constraints: BoxConstraints(maxHeight: popupHeight),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                (isDark ? const Color(0xFF1E293B) : Colors.white).withValues(
                  alpha: 0.95,
                ),
                (isDark ? const Color(0xFF0F172A) : const Color(0xFFF8FAFC))
                    .withValues(alpha: 0.92),
              ],
            ),
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: (isDark ? Colors.white : JahatColors.primary).withValues(
                alpha: 0.25,
              ),
              width: 1.5,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.22),
                blurRadius: 28,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: Directionality(
            textDirection: TextDirection.rtl,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Header with Hodhod mascot at full size 64
                _buildPopupHeader(
                  context,
                  isDark,
                  isStreaming,
                  agentState,
                  notifier,
                ),
                const Divider(height: 1, thickness: 1, color: Colors.black12),

                if (agentState.voiceFallbackNotice != null)
                  Container(
                    width: double.infinity,
                    margin: const EdgeInsets.fromLTRB(12, 8, 12, 0),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: JahatColors.primary.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: JahatColors.primary.withValues(alpha: 0.2),
                      ),
                    ),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.info_outline_rounded,
                          size: 16,
                          color: JahatColors.primary,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            agentState.voiceFallbackNotice!,
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 11.5,
                              color: isDark ? Colors.white70 : Colors.black87,
                            ),
                          ),
                        ),
                        InkWell(
                          onTap: notifier.clearVoiceFallbackNotice,
                          child: const Icon(
                            Icons.close_rounded,
                            size: 15,
                            color: JahatColors.mutedForeground,
                          ),
                        ),
                      ],
                    ),
                  ),

                // Message bubbles scrollable list
                Flexible(
                  child: agentState.messages.isEmpty
                      ? Center(
                          child: Padding(
                            padding: const EdgeInsets.all(20),
                            child: Text(
                              'جهت‌یار آماده گفتگو با شماست.',
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontSize: 13,
                                color: isDark ? Colors.white60 : Colors.black54,
                              ),
                            ),
                          ),
                        )
                      : ListView.builder(
                          controller: _chatScrollController,
                          shrinkWrap: true,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 8,
                          ),
                          itemCount: agentState.messages.length,
                          itemBuilder: (ctx, idx) {
                            final msg = agentState.messages[idx];
                            return _buildMessageBubble(
                              ctx,
                              msg,
                              isDark,
                              agentState,
                              notifier,
                            );
                          },
                        ),
                ),

                const Divider(height: 1, thickness: 1, color: Colors.black12),

                // Bottom Turn Controller: Recording bar or Conversation controls
                if (agentState.voiceBarState == VoiceBarState.recording)
                  VoiceRecorderWidget(
                    onRecordingComplete: (path) =>
                        notifier.stopRecordingAndSend(overrideAudioPath: path),
                    onRecordingFinished: (path, sec, waves) =>
                        notifier.stopRecordingAndSend(
                          overrideAudioPath: path,
                          durationSeconds: sec,
                          waveforms: waves,
                        ),
                    onCancel: notifier.cancelVoiceRecording,
                    onFallbackToText: notifier.fallbackToTextConversation,
                    onAdd: _handleAttachFile,
                    attachedFileName: agentState.attachedFileName,
                    onRemoveAttachment: notifier.removeAttachment,
                  )
                else
                  _buildConversationFooter(
                    context,
                    isDark,
                    isStreaming,
                    agentState,
                    notifier,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildPopupHeader(
    BuildContext context,
    bool isDark,
    bool isStreaming,
    PetAgentState agentState,
    PetAgentNotifier notifier,
  ) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      child: Row(
        children: [
          // Hodhod character on the title side (size 64)
          MascotView(
            size: 64,
            state: ref.watch(mascotControllerProvider).currentState,
            showGlow: false,
            enableFlyAnimation: false,
            onTap: notifier.onPetVoiceTap,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Row(
              children: [
                Text(
                  'جهت‌یار',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                    color: isDark ? Colors.white : Colors.black87,
                  ),
                ),
                if (isStreaming) ...[
                  const SizedBox(width: 8),
                  const SizedBox(
                    width: 12,
                    height: 12,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: JahatColors.primary,
                    ),
                  ),
                ],
              ],
            ),
          ),
          // Header action buttons
          if (isStreaming)
            IconButton(
              icon: const Icon(Icons.stop_rounded, size: 20),
              tooltip: 'توقف پاسخ',
              padding: EdgeInsets.zero,
              constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
              color: Theme.of(context).colorScheme.error,
              onPressed: notifier.stopAiRequest,
            ),
          // Close / collapse button
          IconButton(
            icon: const Icon(Icons.close_rounded, size: 20),
            tooltip: 'بستن',
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
            color: isDark ? Colors.white70 : Colors.black54,
            onPressed: () {
              if (agentState.messages.isEmpty && !isStreaming) {
                notifier.closeAndResetVoiceArea();
              } else {
                notifier.setExpanded(false);
              }
            },
          ),
        ],
      ),
    );
  }

  Widget _buildMessageBubble(
    BuildContext context,
    PetVoiceMessage message,
    bool isDark,
    PetAgentState agentState,
    PetAgentNotifier notifier,
  ) {
    final isUser = message.isUser;
    final isMsgTtsPlaying =
        agentState.isTtsPlaying &&
        agentState.currentlyPlayingMessageId == message.id;

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: isUser
            ? MainAxisAlignment.end
            : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!isUser) ...[
            Container(
              margin: const EdgeInsets.only(left: 6, top: 4),
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: JahatColors.primary.withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.pets_rounded,
                size: 14,
                color: JahatColors.primary,
              ),
            ),
          ],
          Flexible(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: isUser
                    ? JahatColors.primary.withValues(
                        alpha: isDark ? 0.35 : 0.15,
                      )
                    : (isDark
                          ? const Color(0xFF334155).withValues(alpha: 0.70)
                          : const Color(0xFFF1F5F9)),
                borderRadius: BorderRadius.only(
                  topLeft: const Radius.circular(16),
                  topRight: const Radius.circular(16),
                  bottomLeft: isUser
                      ? const Radius.circular(16)
                      : const Radius.circular(4),
                  bottomRight: isUser
                      ? const Radius.circular(4)
                      : const Radius.circular(16),
                ),
                border: Border.all(
                  color: isUser
                      ? JahatColors.primary.withValues(alpha: 0.3)
                      : (isDark ? Colors.white12 : Colors.black12),
                  width: 1,
                ),
              ),
              child: Column(
                crossAxisAlignment: isUser
                    ? CrossAxisAlignment.end
                    : CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (isUser && message.audioPath != null) ...[
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.mic_rounded,
                          size: 14,
                          color: JahatColors.primary,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          'پیام صوتی (${message.durationSeconds ?? 3} ثانیه)',
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: JahatColors.primary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 3),
                  ],
                  if (message.attachedImagePath != null && !kIsWeb) ...[
                    ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: Image.file(
                        File(message.attachedImagePath!),
                        height: 70,
                        fit: BoxFit.cover,
                      ),
                    ),
                    const SizedBox(height: 4),
                  ],
                  if (message.isStreaming && message.text.isEmpty)
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const SizedBox(
                          width: 12,
                          height: 12,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: JahatColors.primary,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          'در حال فکر کردن...',
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 12,
                            color: isDark ? Colors.white70 : Colors.black87,
                          ),
                        ),
                      ],
                    )
                  else
                    Text(
                      message.text,
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 12.5,
                        height: 1.4,
                        color: isDark ? Colors.white : Colors.black87,
                      ),
                    ),
                  if (!isUser &&
                      message.text.isNotEmpty &&
                      !message.isStreaming) ...[
                    const SizedBox(height: 4),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: GestureDetector(
                        onTap: () {
                          if (isMsgTtsPlaying) {
                            notifier.stopTts();
                          } else {
                            notifier.speakText(
                              message.text,
                              messageId: message.id,
                            );
                          }
                        },
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              isMsgTtsPlaying
                                  ? Icons.stop_circle_rounded
                                  : Icons.volume_up_rounded,
                              size: 16,
                              color: isMsgTtsPlaying
                                  ? JahatColors.primary
                                  : (isDark ? Colors.white60 : Colors.black45),
                            ),
                            const SizedBox(width: 3),
                            Text(
                              isMsgTtsPlaying ? 'توقف پخش' : 'پخش صوتی',
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontSize: 10,
                                color: isMsgTtsPlaying
                                    ? JahatColors.primary
                                    : (isDark
                                          ? Colors.white60
                                          : Colors.black45),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          if (isUser) ...[
            Container(
              margin: const EdgeInsets.only(right: 6, top: 4),
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: JahatColors.primary.withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.person_rounded,
                size: 14,
                color: JahatColors.primary,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildConversationFooter(
    BuildContext context,
    bool isDark,
    bool isStreaming,
    PetAgentState agentState,
    PetAgentNotifier notifier,
  ) {
    final quickPrompts = ['بیشتر توضیح بده', 'یک مثال بزن', 'گام بعدی چیه؟'];

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Quick action chips
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: quickPrompts.map((prompt) {
                return Padding(
                  padding: const EdgeInsets.only(left: 6),
                  child: Material(
                    color: JahatColors.primary.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(16),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: isStreaming
                          ? null
                          : () => notifier.sendQuickPrompt(prompt),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: JahatColors.primary.withValues(alpha: 0.25),
                            width: 1,
                          ),
                        ),
                        child: Text(
                          prompt,
                          style: TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 11,
                            color: isDark
                                ? Colors.white70
                                : JahatColors.primary,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 8),
          // Inline text input + send + explicit mic button
          Row(
            children: [
              Expanded(
                child: TextField(
                  key: const Key('pet_agent_text_input'),
                  controller: _textInputController,
                  enabled: !isStreaming,
                  textInputAction: TextInputAction.send,
                  onSubmitted: (_) => _sendTextInput(notifier),
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 12.5,
                    color: isDark ? Colors.white : Colors.black87,
                  ),
                  decoration: InputDecoration(
                    hintText: 'سوال خود را از جهت‌یار بپرسید...',
                    hintStyle: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12,
                      color: isDark ? Colors.white54 : Colors.black45,
                    ),
                    isDense: true,
                    filled: true,
                    fillColor: isDark
                        ? const Color(0xFF1E293B)
                        : const Color(0xFFF1F5F9),
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 9,
                    ),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(18),
                      borderSide: BorderSide.none,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              IconButton.filled(
                style: IconButton.styleFrom(
                  backgroundColor: JahatColors.primary,
                  foregroundColor: Colors.white,
                  minimumSize: const Size(36, 36),
                  padding: EdgeInsets.zero,
                ),
                icon: const Icon(Icons.send_rounded, size: 17),
                tooltip: 'ارسال پیام',
                onPressed: isStreaming ? null : () => _sendTextInput(notifier),
              ),
              const SizedBox(width: 4),
              IconButton.filledTonal(
                style: IconButton.styleFrom(
                  minimumSize: const Size(36, 36),
                  padding: EdgeInsets.zero,
                ),
                icon: const Icon(Icons.mic_rounded, size: 18),
                tooltip: 'گفتگوی صوتی',
                onPressed: isStreaming ? null : notifier.startNextVoiceTurn,
              ),
              if (agentState.isTtsPlaying) ...[
                const SizedBox(width: 4),
                IconButton.filledTonal(
                  icon: const Icon(Icons.stop_rounded, size: 18),
                  tooltip: 'توقف صدا',
                  onPressed: notifier.stopTts,
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}
