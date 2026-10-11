import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/audio/hardware_audio_recorder.dart';
import 'package:jahat/services/audio/voice_message_uploader.dart';
import 'package:jahat/utils/bidi.dart';
import 'package:jahat/widgets/chat/telegram_waveform_widget.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';

class ChatRoomPage extends ConsumerStatefulWidget {
  final String roomId;

  const ChatRoomPage({super.key, required this.roomId});

  @override
  ConsumerState<ChatRoomPage> createState() => _ChatRoomPageState();
}

class _ChatRoomPageState extends ConsumerState<ChatRoomPage>
    with SingleTickerProviderStateMixin {
  final TextEditingController _textController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final FocusNode _focusNode = FocusNode();

  // Voice recording state
  final HardwareAudioRecorder _audioRecorder = HardwareAudioRecorder();
  StreamSubscription<double>? _amplitudeSub;
  List<double> _liveWaveform = List.filled(14, 0.15, growable: true);
  bool _isRecordingVoice = false;
  int _recordSeconds = 0;
  Timer? _recordTimer;
  late AnimationController _pulseController;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..repeat(reverse: true);

    Future.microtask(() {
      if (ref.read(chatProvider).rooms.isEmpty) {
        ref.read(chatProvider.notifier).loadRooms();
      }
      ref.read(chatProvider.notifier).selectRoom(widget.roomId);
    });
  }

  @override
  void didUpdateWidget(covariant ChatRoomPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.roomId != widget.roomId) {
      ref.read(chatProvider.notifier).selectRoom(widget.roomId);
    }
  }

  @override
  void dispose() {
    _amplitudeSub?.cancel();
    _audioRecorder.dispose();
    _textController.dispose();
    _scrollController.dispose();
    _focusNode.dispose();
    _recordTimer?.cancel();
    _pulseController.dispose();
    try {
      ref.read(chatProvider.notifier).stopVoice();
    } catch (_) {}
    super.dispose();
  }

  Future<void> _startVoiceRecording() async {
    HapticFeedback.heavyImpact();
    final hasPerm = await _audioRecorder.checkAndRequestPermission();
    if (!hasPerm) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'دسترسی به میکروفون داده نشد. لطفاً در تنظیمات دستگاه اجازه دهید.',
            ),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
      return;
    }

    try {
      await _audioRecorder.startRecording();
    } catch (e) {
      debugPrint('[ChatRoomPage] Error starting audio recording: $e');
      return;
    }

    setState(() {
      _isRecordingVoice = true;
      _recordSeconds = 0;
      _liveWaveform = List.filled(14, 0.15, growable: true);
    });

    _recordTimer?.cancel();
    _recordTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (mounted) {
        setState(() {
          _recordSeconds++;
        });
      }
    });

    _amplitudeSub?.cancel();
    _amplitudeSub = _audioRecorder.onLiveAmplitude.listen((amp) {
      if (mounted) {
        setState(() {
          if (_liveWaveform.isNotEmpty) {
            _liveWaveform.removeAt(0);
          }
          _liveWaveform.add(amp);
        });
      }
    });
  }

  Future<void> _cancelVoiceRecording() async {
    HapticFeedback.lightImpact();
    _recordTimer?.cancel();
    _amplitudeSub?.cancel();
    await _audioRecorder.cancelRecording();

    setState(() {
      _isRecordingVoice = false;
      _recordSeconds = 0;
      _liveWaveform = List.filled(14, 0.15, growable: true);
    });
  }

  Future<void> _sendVoiceRecording() async {
    HapticFeedback.mediumImpact();
    _recordTimer?.cancel();
    _amplitudeSub?.cancel();

    final recording = await _audioRecorder.stopRecording();

    setState(() {
      _isRecordingVoice = false;
      _recordSeconds = 0;
      _liveWaveform = List.filled(14, 0.15, growable: true);
    });

    if (recording == null) return;

    String? uploadedMediaUrl;
    try {
      final api = ref.read(apiServiceProvider);
      // Upload voice recording directly to chat upload API
      final url = await api.uploadVoiceFile(recording.localPath);
      if (url.isNotEmpty) {
        uploadedMediaUrl = url;
      } else {
        // Fallback to media presigned PUT uploader
        final uploader = VoiceMessageUploader(api.media);
        final message = await uploader.uploadVoiceMessage(
          recording: recording,
          roomId: widget.roomId,
          currentUserId: 'me',
          currentUserName: 'من',
        );
        uploadedMediaUrl = message.mediaUrl;
      }
    } catch (e) {
      debugPrint('[ChatRoomPage] Voice upload error: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'خطا در بارگذاری پیام صوتی. لطفاً اتصال اینترنت را بررسی نمایید.',
              style: TextStyle(fontFamily: 'IRANSans'),
            ),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
      return;
    }

    ref.read(chatProvider.notifier).sendMessage(
      content: '🎤 پیام صوتی (${_formatSeconds(recording.durationSeconds)})',
      type: MessageType.voice,
      mediaUrl: uploadedMediaUrl,
      audioDurationSec: recording.durationSeconds,
      waveformSamples: recording.normalizedWaveform,
      fileSizeBytes: recording.fileSizeBytes,
    );

    _scrollToBottom();
  }

  String _formatSeconds(int sec) {
    final m = sec ~/ 60;
    final s = sec % 60;
    return '$m:${s.toString().padLeft(2, '0')}';
  }

  void _scrollToBottom() {
    Future.delayed(const Duration(milliseconds: 150), () {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent + 120,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final chatMessages = ref.watch(chatMessagesProvider(widget.roomId));
    final chatState = ref.watch(chatProvider);
    final rooms = ref.watch(chatListProvider);
    final currentRoom = rooms.where((r) => r.id == widget.roomId).firstOrNull;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final messages = chatMessages.isNotEmpty
        ? chatMessages
        : (chatState.activeRoomId == widget.roomId
            ? chatState.activeRoomMessages
            : const <ChatMessage>[]);

    // Typing users for current room
    final typing = chatState.typingUsers[widget.roomId] ?? [];
    final typingText = typing.isNotEmpty
        ? '${typing.join('، ')} در حال نوشتن...'
        : (currentRoom?.subtitle ?? '');

    final isAiOrPet = (currentRoom != null &&
            (currentRoom.id.contains('ai') ||
                currentRoom.title.contains('جهت‌یار') ||
                currentRoom.title.contains('هد‌هد') ||
                currentRoom.title.contains('هوش') ||
                currentRoom.title.contains('صوتی') ||
                currentRoom.title.contains('AI'))) ||
        widget.roomId.contains('ai') ||
        (currentRoom?.subtitle?.contains('هوش') ?? false);

    return MoodScope(
      mood: JahatMood.study,
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: Scaffold(
          backgroundColor: isDark
              ? JahatColors.backgroundDark
              : JahatColors.background,
          appBar: AppBar(
            titleSpacing: 0,
            backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
            foregroundColor: isDark
                ? JahatColors.foregroundDark
                : JahatColors.foreground,
            elevation: 0.5,
            title: Row(
              children: [
                CircleAvatar(
                  radius: 18,
                  backgroundColor: JahatColors.primary.withValues(alpha: 0.15),
                  child: Icon(
                    isAiOrPet
                        ? Icons.auto_awesome_rounded
                        : currentRoom?.type == ChatRoomType.channel
                            ? Icons.campaign_rounded
                            : currentRoom?.type == ChatRoomType.group
                                ? Icons.group_rounded
                                : Icons.person_rounded,
                    color: JahatColors.primary,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        currentRoom?.title ?? 'گفتگو',
                        style: const TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 14.5,
                          fontWeight: FontWeight.bold,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (typingText.isNotEmpty)
                        AnimatedSwitcher(
                          duration: const Duration(milliseconds: 200),
                          child: Text(
                            typingText,
                            key: ValueKey(typingText),
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 11,
                              color: typing.isNotEmpty
                                  ? JahatColors.primary
                                  : JahatColors.mutedForeground,
                              fontWeight: typing.isNotEmpty
                                  ? FontWeight.bold
                                  : FontWeight.normal,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
            actions: [
              IconButton(
                icon: const Icon(Icons.more_vert_rounded),
                onPressed: () {},
              ),
            ],
          ),
          body: SafeArea(
            child: Column(
              children: [
                // Messages List
                Expanded(
                  child: chatState.isLoading && messages.isEmpty
                      ? const Center(
                          child: CircularProgressIndicator(),
                        )
                      : messages.isEmpty
                          ? Center(
                              child: Text(
                                'هنوز پیامی در این گفتگو ارسال نشده است.',
                                style: TextStyle(
                                  fontFamily: 'IRANSans',
                                  fontSize: 13,
                                  color: isDark
                                      ? JahatColors.mutedForegroundDark
                                      : JahatColors.mutedForeground,
                                ),
                              ),
                            )
                          : ListView.builder(
                              controller: _scrollController,
                              physics: const BouncingScrollPhysics(),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 12,
                              ),
                              itemCount: messages.length,
                              itemBuilder: (context, index) {
                                final msg = messages[index];
                                return _buildMessageBubble(
                                  msg,
                                  chatState,
                                  isDark,
                                );
                              },
                            ),
                ),

                // Reply preview banner
                if (chatState.replyToMessage != null)
                  _buildReplyPreviewBanner(chatState.replyToMessage!, isDark),

                // Pending attachment banner
                if (chatState.pendingAttachment != null)
                  _buildAttachmentPreviewBanner(
                    chatState.pendingAttachment!,
                    isDark,
                  ),

                // Bottom Input or Voice Recording Bar
                _isRecordingVoice
                    ? _buildVoiceRecordingBar(isDark)
                    : _buildInputBar(chatState, isDark),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildReplyPreviewBanner(ChatMessage replyTo, bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : Colors.grey.shade100,
        border: Border(
          top: BorderSide(
            color: isDark ? JahatColors.borderDark : JahatColors.border,
          ),
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 3.5,
            height: 36,
            decoration: BoxDecoration(
              color: JahatColors.primary,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(width: 10),
          const Icon(Icons.reply_rounded, color: JahatColors.primary, size: 20),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'پاسخ به ${replyTo.senderName}',
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                    color: JahatColors.primary,
                  ),
                ),
                Text(
                  replyTo.content,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 11.5,
                    color: isDark
                        ? JahatColors.mutedForegroundDark
                        : JahatColors.mutedForeground,
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(Icons.close_rounded, size: 18),
            onPressed: () {
              ref.read(chatProvider.notifier).clearReplyTo();
            },
          ),
        ],
      ),
    );
  }

  Widget _buildAttachmentPreviewBanner(ChatAttachment attachment, bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : Colors.blue.shade50,
        border: Border(
          top: BorderSide(
            color: isDark ? JahatColors.borderDark : JahatColors.border,
          ),
        ),
      ),
      child: Row(
        children: [
          Icon(
            attachment.type == MessageType.image
                ? Icons.image_rounded
                : Icons.insert_drive_file_rounded,
            color: JahatColors.primary,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  attachment.fileName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  attachment.formattedSize,
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 10.5,
                    color: JahatColors.mutedForeground,
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(Icons.close_rounded, size: 18),
            onPressed: () {
              ref.read(chatProvider.notifier).clearAttachment();
            },
          ),
        ],
      ),
    );
  }

  Widget _buildMessageBubble(
    ChatMessage message,
    ChatState chatState,
    bool isDark,
  ) {
    final isMe = message.isFromMe;
    final isVoicePlaying = chatState.playingVoiceId == message.id;

    return Align(
      alignment: isMe
          ? AlignmentDirectional.centerEnd
          : AlignmentDirectional.centerStart,
      child: GestureDetector(
        onLongPress: () {
          HapticFeedback.lightImpact();
          _showMessageActions(message);
        },
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 4),
          constraints: BoxConstraints(
            maxWidth: MediaQuery.of(context).size.width * 0.78,
          ),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            color: isMe
                ? JahatColors.primary
                : (isDark ? JahatColors.cardDark : Colors.white),
            borderRadius: BorderRadius.only(
              topLeft: const Radius.circular(16),
              topRight: const Radius.circular(16),
              bottomLeft: Radius.circular(isMe ? 16 : 4),
              bottomRight: Radius.circular(isMe ? 4 : 16),
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.04),
                blurRadius: 3,
                offset: const Offset(0, 1),
              ),
            ],
            border: isMe
                ? null
                : Border.all(
                    color: isDark ? JahatColors.borderDark : JahatColors.border,
                    width: 0.75,
                  ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Sender Name in group chat
              if (!isMe) ...[
                Text(
                  message.senderName,
                  style: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 11.5,
                    fontWeight: FontWeight.bold,
                    color: JahatColors.primary,
                  ),
                ),
                const SizedBox(height: 4),
              ],

              // Reply Quote if present
              if (message.replyToMessageSnippet != null &&
                  message.replyToMessageSnippet!.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(6),
                  margin: const EdgeInsets.only(bottom: 6),
                  decoration: BoxDecoration(
                    color: isMe
                        ? Colors.white.withValues(alpha: 0.15)
                        : JahatColors.primary.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(8),
                    border: Border(
                      right: BorderSide(
                        color: isMe ? Colors.white : JahatColors.primary,
                        width: 3,
                      ),
                    ),
                  ),
                  child: Text(
                    message.replyToMessageSnippet!,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 11,
                      color: isMe
                          ? Colors.white70
                          : JahatColors.mutedForeground,
                    ),
                  ),
                ),
              ],

              // Voice Message Layout
              if (message.isVoice) ...[
                TelegramWaveformWidget(
                  samples: message.waveformSamples,
                  progress: isVoicePlaying ? chatState.voiceProgress : 0.0,
                  isPlaying: isVoicePlaying,
                  isFromMe: isMe,
                  duration: message.formattedDuration,
                  onPlayPause: () {
                    final notifier = ref.read(chatProvider.notifier);
                    if (isVoicePlaying) {
                      notifier.pauseVoice();
                    } else {
                      notifier.playVoice(message.id);
                    }
                  },
                  onSeek: (pos) {
                    ref
                        .read(chatProvider.notifier)
                        .updateVoicePositionFraction(pos);
                  },
                ),
                if (message.content.isNotEmpty &&
                    !message.content.startsWith('🎤') &&
                    message.content != 'پیام صوتی') ...[
                  const SizedBox(height: 6),
                  Text(
                    message.content,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12.5,
                      color: isMe
                          ? Colors.white
                          : (isDark
                                ? JahatColors.foregroundDark
                                : JahatColors.foreground),
                    ),
                  ),
                ],
              ]
              // Image Message Layout
              else if (message.isImage) ...[
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: Container(
                    height: 150,
                    width: double.infinity,
                    color: isMe
                        ? Colors.white.withValues(alpha: 0.15)
                        : Colors.grey.shade200,
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          Icons.image_rounded,
                          size: 48,
                          color: isMe ? Colors.white70 : JahatColors.primary,
                        ),
                        const SizedBox(height: 6),
                        Text(
                          message.fileName ?? 'تصویر ارسال شده',
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 11,
                            color: isMe
                                ? Colors.white
                                : JahatColors.mutedForeground,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                if (message.content.isNotEmpty &&
                    !message.content.startsWith('📷')) ...[
                  const SizedBox(height: 6),
                  Text(
                    message.content,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13,
                      color: isMe
                          ? Colors.white
                          : (isDark
                                ? JahatColors.foregroundDark
                                : JahatColors.foreground),
                    ),
                  ),
                ],
              ]
              // Document Message Layout
              else if (message.isDocument) ...[
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: isMe
                            ? Colors.white.withValues(alpha: 0.2)
                            : JahatColors.primary.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Icon(
                        Icons.description_rounded,
                        color: isMe ? Colors.white : JahatColors.primary,
                        size: 28,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            message.fileName ?? message.content,
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 12.5,
                              fontWeight: FontWeight.bold,
                              color: isMe
                                  ? Colors.white
                                  : (isDark
                                        ? JahatColors.foregroundDark
                                        : JahatColors.foreground),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          Text(
                            message.formattedFileSize.isNotEmpty
                                ? message.formattedFileSize
                                : 'سند ضمیمه',
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 10.5,
                              color: isMe
                                  ? Colors.white70
                                  : JahatColors.mutedForeground,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      icon: Icon(
                        Icons.download_rounded,
                        color: isMe ? Colors.white : JahatColors.primary,
                        size: 20,
                      ),
                      onPressed: () {},
                    ),
                  ],
                ),
              ]
              // Standard Text Message Layout
              else ...[
                Text(
                  message.content,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 13.5,
                    color: isMe
                        ? Colors.white
                        : (isDark
                              ? JahatColors.foregroundDark
                              : JahatColors.foreground),
                    height: 1.45,
                  ),
                ),
              ],

              const SizedBox(height: 4),

              // Time and Delivery checkmarks
              Row(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Text(
                    _formatTime(message.createdAt),
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 10,
                      color: isMe
                          ? Colors.white70
                          : JahatColors.mutedForeground,
                    ),
                  ),
                  if (isMe) ...[
                    const SizedBox(width: 4),
                    _buildDeliveryIcon(message.status),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDeliveryIcon(MessageDeliveryStatus status) {
    switch (status) {
      case MessageDeliveryStatus.pending:
        return const Icon(
          Icons.access_time_rounded,
          size: 13,
          color: Colors.white70,
        );
      case MessageDeliveryStatus.sent:
        return const Icon(Icons.done_rounded, size: 14, color: Colors.white70);
      case MessageDeliveryStatus.delivered:
        return const Icon(
          Icons.done_all_rounded,
          size: 14,
          color: Colors.white70,
        );
      case MessageDeliveryStatus.read:
        return const Icon(
          Icons.done_all_rounded,
          size: 14,
          color: Colors.lightGreenAccent,
        );
      case MessageDeliveryStatus.failed:
        return const Icon(
          Icons.error_outline_rounded,
          size: 13,
          color: Colors.redAccent,
        );
    }
  }

  Widget _buildVoiceRecordingBar(bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        border: Border(
          top: BorderSide(
            color: isDark ? JahatColors.borderDark : JahatColors.border,
          ),
        ),
      ),
      child: Row(
        children: [
          // Cancel recording
          IconButton(
            icon: const Icon(
              Icons.delete_outline_rounded,
              color: Colors.redAccent,
            ),
            tooltip: 'لغو ضبط',
            onPressed: _cancelVoiceRecording,
          ),

          // Pulsing red dot + timer
          FadeTransition(
            opacity: _pulseController,
            child: Container(
              width: 10,
              height: 10,
              decoration: const BoxDecoration(
                color: Colors.red,
                shape: BoxShape.circle,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Text(
            _formatSeconds(_recordSeconds),
            style: const TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 13,
              fontWeight: FontWeight.bold,
              color: Colors.red,
            ),
          ),

          const SizedBox(width: 14),

          // Animated soundwave indicator
          Expanded(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(_liveWaveform.length, (index) {
                final amp = _liveWaveform[index];
                final height = (6 + amp * 22).toDouble();
                return Container(
                  margin: const EdgeInsets.symmetric(horizontal: 2),
                  width: 3,
                  height: height,
                  decoration: BoxDecoration(
                    color: JahatColors.primary.withValues(alpha: 0.8),
                    borderRadius: BorderRadius.circular(2),
                  ),
                );
              }),
            ),
          ),

          // Send voice message button
          IconButton(
            icon: const Icon(Icons.send_rounded, color: JahatColors.primary),
            tooltip: 'ارسال صدا',
            onPressed: _sendVoiceRecording,
          ),
        ],
      ),
    );
  }

  Widget _buildInputBar(ChatState chatState, bool isDark) {
    final hasText = _textController.text.trim().isNotEmpty;
    final hasAttachment = chatState.pendingAttachment != null;
    final canSend = hasText || hasAttachment;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
      decoration: BoxDecoration(
        color: isDark ? JahatColors.cardDark : JahatColors.card,
        border: Border(
          top: BorderSide(
            color: isDark ? JahatColors.borderDark : JahatColors.border,
          ),
        ),
      ),
      child: Row(
        children: [
          // Attachment Button
          IconButton(
            icon: const Icon(
              Icons.attach_file_rounded,
              color: JahatColors.mutedForeground,
            ),
            onPressed: () => _showAttachmentModal(context),
          ),

          // Text Field
          Expanded(
            child: TextField(
              controller: _textController,
              focusNode: _focusNode,
              maxLines: 4,
              minLines: 1,
              onChanged: (_) => setState(() {}),
              decoration: const InputDecoration(
                hintText: 'پیامی بنویسید...',
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                filled: false,
                contentPadding: EdgeInsets.symmetric(
                  horizontal: 8,
                  vertical: 8,
                ),
              ),
            ),
          ),

          // Voice / Send Action Button
          AnimatedSwitcher(
            duration: const Duration(milliseconds: 200),
            child: canSend
                ? IconButton(
                    key: const ValueKey('send'),
                    icon: const Icon(
                      Icons.send_rounded,
                      color: JahatColors.primary,
                    ),
                    onPressed: _handleSendMessage,
                  )
                : IconButton(
                    key: const ValueKey('voice'),
                    icon: const Icon(
                      Icons.mic_rounded,
                      color: JahatColors.primary,
                    ),
                    onPressed: _startVoiceRecording,
                  ),
          ),
        ],
      ),
    );
  }

  void _handleSendMessage() {
    final text = _textController.text.trim();
    final chatState = ref.read(chatProvider);
    final attachment = chatState.pendingAttachment;

    if (text.isEmpty && attachment == null) return;

    if (attachment != null) {
      ref
          .read(chatProvider.notifier)
          .sendMessage(
            content: text.isNotEmpty ? text : attachment.fileName,
            type: attachment.type,
            mediaUrl: attachment.filePath,
            fileName: attachment.fileName,
            fileSizeBytes: attachment.fileSizeBytes,
          );
    } else {
      ref.read(chatProvider.notifier).sendMessage(content: text);
    }

    _textController.clear();
    setState(() {});
    _scrollToBottom();
  }

  void _showAttachmentModal(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
            decoration: BoxDecoration(
              color: isDark ? JahatColors.cardDark : Colors.white,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(20),
              ),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 36,
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.grey.shade400,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                const SizedBox(height: 18),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    _buildAttachmentItem(
                      icon: Icons.image_rounded,
                      color: Colors.purple,
                      label: 'تصویر / ویدیو',
                      onTap: () async {
                        Navigator.pop(ctx);
                        final picker = ImagePicker();
                        final img = await picker.pickImage(
                          source: ImageSource.gallery,
                        );
                        if (img != null) {
                          ref
                              .read(chatProvider.notifier)
                              .setAttachment(
                                ChatAttachment(
                                  path: img.path,
                                  name: img.name,
                                  sizeBytes: 1024 * 320,
                                  type: MessageType.image,
                                ),
                              );
                        }
                      },
                    ),
                    _buildAttachmentItem(
                      icon: Icons.camera_alt_rounded,
                      color: Colors.blue,
                      label: 'دوربین',
                      onTap: () async {
                        Navigator.pop(ctx);
                        final picker = ImagePicker();
                        final img = await picker.pickImage(
                          source: ImageSource.camera,
                        );
                        if (img != null) {
                          ref
                              .read(chatProvider.notifier)
                              .setAttachment(
                                ChatAttachment(
                                  path: img.path,
                                  name: img.name,
                                  sizeBytes: 1024 * 450,
                                  type: MessageType.image,
                                ),
                              );
                        }
                      },
                    ),
                    _buildAttachmentItem(
                      icon: Icons.insert_drive_file_rounded,
                      color: Colors.teal,
                      label: 'فایل و جزوه',
                      onTap: () async {
                        Navigator.pop(ctx);
                        final picker = ImagePicker();
                        final media = await picker.pickMedia();
                        if (media != null) {
                          ref
                              .read(chatProvider.notifier)
                              .setAttachment(
                                ChatAttachment(
                                  path: media.path,
                                  name: media.name,
                                  sizeBytes: 1024 * 500,
                                  type: MessageType.document,
                                ),
                              );
                        }
                      },
                    ),
                    _buildAttachmentItem(
                      icon: Icons.mic_rounded,
                      color: Colors.orange,
                      label: 'پیام صوتی',
                      onTap: () {
                        Navigator.pop(ctx);
                        _startVoiceRecording();
                      },
                    ),
                  ],
                ),
                const SizedBox(height: 10),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildAttachmentItem({
    required IconData icon,
    required Color color,
    required String label,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Column(
        children: [
          CircleAvatar(
            radius: 26,
            backgroundColor: color.withValues(alpha: 0.15),
            child: Icon(icon, color: color, size: 26),
          ),
          const SizedBox(height: 8),
          Text(
            label,
            style: const TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 11,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  void _showMessageActions(ChatMessage message) {
    showModalBottomSheet(
      context: context,
      builder: (ctx) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: SafeArea(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ListTile(
                  leading: const Icon(Icons.reply_rounded),
                  title: const Text(
                    'پاسخ (Reply)',
                    style: TextStyle(fontFamily: 'IRANSans'),
                  ),
                  onTap: () {
                    Navigator.pop(ctx);
                    ref.read(chatProvider.notifier).setReplyTo(message);
                    _focusNode.requestFocus();
                  },
                ),
                ListTile(
                  leading: const Icon(Icons.copy_rounded),
                  title: const Text(
                    'کپی متن',
                    style: TextStyle(fontFamily: 'IRANSans'),
                  ),
                  onTap: () {
                    Navigator.pop(ctx);
                    Clipboard.setData(ClipboardData(text: message.content));
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                          'متن پیام کپی شد',
                          style: TextStyle(fontFamily: 'IRANSans'),
                        ),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  String _formatTime(DateTime dt) {
    final h = dt.hour.toString().padLeft(2, '0');
    final m = dt.minute.toString().padLeft(2, '0');
    return JahatBidi.wrapLatin('$h:$m');
  }
}
