import 'dart:async';
import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:file_selector/file_selector.dart' as files;
import 'package:flutter/foundation.dart';
import 'package:jahat/widgets/chat/chat_composer.dart';
import 'package:jahat/widgets/chat/chat_video.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:jahat/provider/chat_settings_provider.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/audio/hardware_audio_recorder.dart';
import 'package:jahat/services/audio/voice_message_uploader.dart';
import 'package:jahat/utils/bidi.dart';
import 'package:jahat/widgets/ai/tinyasr_download_sheet.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/chat/chat_image_viewer_dialog.dart';
import 'package:jahat/widgets/chat/chat_markdown_body.dart';
import 'package:jahat/widgets/chat/chat_room_info_sheet.dart';
import 'package:jahat/widgets/chat/telegram_waveform_widget.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:url_launcher/url_launcher.dart';

enum _Source { photo, video, camera, gif, document, audio }

class ChatRoomPage extends ConsumerStatefulWidget {
  final String roomId;

  const ChatRoomPage({super.key, required this.roomId});

  @override
  ConsumerState<ChatRoomPage> createState() => _ChatRoomPageState();
}

class _ChatRoomPageState extends ConsumerState<ChatRoomPage>
    with SingleTickerProviderStateMixin {
  final TextEditingController _textController = TextEditingController();
  final TextEditingController _inRoomSearchController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  late final FocusNode _focusNode;

  // Voice recording state
  HardwareAudioRecorder? _recorder;
  HardwareAudioRecorder get _audioRecorder =>
      _recorder ??= HardwareAudioRecorder();
  StreamSubscription<double>? _amplitudeSub;
  List<double> _liveWaveform = List.filled(14, 0.15, growable: true);
  bool _isRecordingVoice = false;
  bool _startingVoice = false;
  bool _holdingMic = false;
  int _recordSeconds = 0;
  Timer? _recordTimer;
  late AnimationController _pulseController;
  bool _showScrollToBottom = false;

  @override
  void initState() {
    super.initState();
    _focusNode = FocusNode(onKeyEvent: _handleInputKeyEvent);
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..repeat(reverse: true);

    _scrollController.addListener(_onScroll);

    Future.microtask(() {
      if (ref.read(chatProvider).rooms.isEmpty) {
        ref.read(chatProvider.notifier).loadRooms();
      }
      ref.read(chatProvider.notifier).selectRoom(widget.roomId);
    });
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final pos = _scrollController.position;
    // Trigger loading older messages when near top
    if (pos.pixels <= 100 && !ref.read(chatProvider).isLoadingOlder) {
      ref.read(chatProvider.notifier).loadOlderMessages(widget.roomId);
    }
    // Show scroll-to-bottom button when scrolled up (> 220px from bottom)
    final distanceFromBottom = pos.maxScrollExtent - pos.pixels;
    final showBtn = distanceFromBottom > 220;
    if (showBtn != _showScrollToBottom) {
      setState(() {
        _showScrollToBottom = showBtn;
      });
    }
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
    _scrollController.removeListener(_onScroll);
    _amplitudeSub?.cancel();
    _recorder?.dispose();
    _textController.dispose();
    _inRoomSearchController.dispose();
    _scrollController.dispose();
    _focusNode.dispose();
    _recordTimer?.cancel();
    _pulseController.dispose();
    try {
      ref.read(chatProvider.notifier).stopVoice();
    } catch (_) {}
    super.dispose();
  }

  void _releaseMic(bool cancel) {
    if (!_holdingMic) return;
    _holdingMic = false;
    if (!_isRecordingVoice) return;
    if (cancel) {
      _cancelVoiceRecording();
    } else {
      _sendVoiceRecording();
    }
  }

  Future<void> _startVoiceRecording({bool hold = false}) async {
    if (_startingVoice || _isRecordingVoice) return;
    _startingVoice = true;
    _holdingMic = hold;
    _focusNode.unfocus();
    try {
      await _beginRecording(hold);
    } finally {
      _startingVoice = false;
    }
  }

  Future<void> _beginRecording(bool hold) async {
    unawaited(HapticFeedback.heavyImpact());
    final hasPerm = await _audioRecorder.checkAndRequestPermission();
    if (!mounted || (hold && !_holdingMic)) return;
    if (!hasPerm) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'دسترسی به میکروفون داده نشد. لطفاً در تنظیمات دستگاه اجازه دهید.',
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    try {
      await _audioRecorder.startRecording();
    } catch (e) {
      debugPrint('[ChatRoomPage] Error starting audio recording: $e');
      return;
    }

    if (!mounted) return;
    if (hold && !_holdingMic) {
      await _audioRecorder.cancelRecording();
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

    await _amplitudeSub?.cancel();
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
    unawaited(HapticFeedback.lightImpact());
    _recordTimer?.cancel();
    await _amplitudeSub?.cancel();
    await _audioRecorder.cancelRecording();

    if (!mounted) return;
    setState(() {
      _isRecordingVoice = false;
      _recordSeconds = 0;
      _liveWaveform = List.filled(14, 0.15, growable: true);
    });
  }

  Future<void> _sendVoiceRecording() async {
    unawaited(HapticFeedback.mediumImpact());
    _recordTimer?.cancel();
    await _amplitudeSub?.cancel();

    final roomId = widget.roomId;
    final recording = await _audioRecorder.stopRecording();

    if (!mounted) return;
    setState(() {
      _isRecordingVoice = false;
      _recordSeconds = 0;
      _liveWaveform = List.filled(14, 0.15, growable: true);
    });

    if (recording == null) return;

    String? uploadedMediaUrl;
    String voiceContent =
        '🎤 پیام صوتی (${_formatSeconds(recording.durationSeconds)})';

    try {
      final api = ref.read(apiServiceProvider);

      // Concurrently run media upload and STT speech transcription
      final uploadFuture = () async {
        try {
          final url = await api.uploadVoiceFile(recording.localPath);
          if (url.isNotEmpty) return url;
        } catch (_) {}
        final uploader = VoiceMessageUploader(api.media);
        final message = await uploader.uploadVoiceMessage(
          recording: recording,
          roomId: roomId,
          currentUserId: 'me',
          currentUserName: 'من',
        );
        return message.mediaUrl;
      }();

      final transcribeFuture = () async {
        if (kIsWeb) return null;
        try {
          final sttService = ref.read(sttServiceProvider);
          final res = await sttService.transcribeFile(
            recording.localPath,
            options: const SttOptions(language: 'fa'),
          );
          if (res.text.trim().isNotEmpty) {
            return res.text.trim();
          }
        } on TinyAsrModelRequiredException catch (e) {
          debugPrint(
            '[ChatRoomPage] TinyASR model required: ${e.suggestedLanguage}',
          );
          if (mounted) {
            unawaited(
              showTinyAsrDownloadSheet(
                context,
                suggestedLanguage: e.suggestedLanguage,
              ),
            );
          }
        } catch (e) {
          debugPrint('[ChatRoomPage] Voice STT transcription notice: $e');
        }
        return null;
      }();

      final results = await Future.wait([uploadFuture, transcribeFuture]);
      uploadedMediaUrl = results[0];
      final transcribedText = results[1];
      if (transcribedText != null && transcribedText.isNotEmpty) {
        voiceContent = transcribedText;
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

    if (!mounted ||
        ref.read(chatProvider).activeRoomId != roomId ||
        widget.roomId != roomId) {
      return;
    }
    await ref
        .read(chatProvider.notifier)
        .sendMessage(
          content: voiceContent,
          type: MessageType.voice,
          mediaUrl: uploadedMediaUrl ?? recording.localPath,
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

  void _jumpToMessage(String? targetId) {
    if (targetId == null || !_scrollController.hasClients) return;
    final chatState = ref.read(chatProvider);
    final messages = chatState.activeRoomMessages;
    final index = messages.indexWhere((m) => m.id == targetId);
    if (index != -1 && messages.isNotEmpty) {
      final ratio = index / messages.length;
      final maxScroll = _scrollController.position.maxScrollExtent;
      final targetOffset = ratio * maxScroll;
      _scrollController.animateTo(
        targetOffset.clamp(0.0, maxScroll),
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
      );
    }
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

    final isAiOrPet =
        (currentRoom != null &&
            (currentRoom.id.contains('ai') ||
                currentRoom.title.contains('جهت‌یار') ||
                currentRoom.title.contains('هد‌هد') ||
                currentRoom.title.contains('هوش') ||
                currentRoom.title.contains('صوتی') ||
                currentRoom.title.contains('AI'))) ||
        widget.roomId.contains('ai') ||
        (currentRoom?.subtitle?.contains('هوش') ?? false);

    final displayMessages = chatState.isSearchingInRoom
        ? chatState.filteredActiveMessages
        : messages;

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
            title: chatState.isSearchingInRoom
                ? TextField(
                    controller: _inRoomSearchController,
                    autofocus: true,
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 14,
                      color: isDark
                          ? JahatColors.foregroundDark
                          : JahatColors.foreground,
                    ),
                    decoration: InputDecoration(
                      hintText: 'جستجو در پیام‌های این گفتگو...',
                      border: InputBorder.none,
                      hintStyle: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 13,
                        color: isDark
                            ? JahatColors.mutedForegroundDark
                            : JahatColors.mutedForeground,
                      ),
                    ),
                    onChanged: (val) {
                      ref.read(chatProvider.notifier).setRoomSearchQuery(val);
                    },
                  )
                : Row(
                    children: [
                      CircleAvatar(
                        radius: 18,
                        backgroundColor: JahatColors.primary.withValues(
                          alpha: 0.15,
                        ),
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
              if (chatState.isSearchingInRoom)
                IconButton(
                  icon: const Icon(Icons.close_rounded),
                  tooltip: 'بستن جستجو',
                  onPressed: () {
                    _inRoomSearchController.clear();
                    ref.read(chatProvider.notifier).toggleRoomSearch(false);
                  },
                )
              else
                IconButton(
                  icon: const Icon(Icons.more_vert_rounded),
                  tooltip: 'گزینه‌های گفتگو',
                  onPressed: () => _showRoomOptions(context, currentRoom),
                ),
            ],
          ),
          body: SafeArea(
            child: Stack(
              children: [
                Column(
                  children: [
                    // Top older messages spinner
                    if (chatState.isLoadingOlder)
                      Container(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        alignment: Alignment.center,
                        child: const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: JahatColors.primary,
                          ),
                        ),
                      ),

                    // Messages List
                    Expanded(
                      child:
                          (chatState.isMessagesLoading ||
                                  (chatState.isLoading &&
                                      !chatState.isRoomsLoading)) &&
                              displayMessages.isEmpty
                          ? Center(
                              key: const Key('chat_messages_loading_state'),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const SizedBox(
                                    width: 28,
                                    height: 28,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2.5,
                                      color: JahatColors.primary,
                                    ),
                                  ),
                                  const SizedBox(height: 12),
                                  Text(
                                    'در حال بارگذاری پیام‌ها...',
                                    style: TextStyle(
                                      fontFamily: 'IRANSans',
                                      fontSize: 13,
                                      color: isDark
                                          ? JahatColors.mutedForegroundDark
                                          : JahatColors.mutedForeground,
                                    ),
                                  ),
                                ],
                              ),
                            )
                          : displayMessages.isEmpty
                          ? Center(
                              key: const Key('chat_messages_empty_state'),
                              child: Text(
                                chatState.isSearchingInRoom
                                    ? 'پیامی مطابق جستجو یافت نشد.'
                                    : 'هنوز پیامی در این گفتگو ارسال نشده است.',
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
                              itemCount: displayMessages.length,
                              itemBuilder: (context, index) {
                                final msg = displayMessages[index];
                                return LayoutBuilder(
                                  builder: (_, bounds) => _buildMessageBubble(
                                    msg,
                                    bounds.maxWidth,
                                    chatState,
                                    isDark,
                                    isAiOrPet: isAiOrPet,
                                  ),
                                );
                              },
                            ),
                    ),

                    // Reply preview banner
                    if (chatState.replyToMessage != null)
                      _buildReplyPreviewBanner(
                        chatState.replyToMessage!,
                        isDark,
                      ),

                    // Pending attachment banner
                    if (chatState.pendingAttachment != null)
                      _buildAttachmentPreviewBanner(
                        chatState.pendingAttachment!,
                        isDark,
                      ),

                    // Keep the gesture recognizer mounted until the mic is released.
                    Offstage(
                      offstage: _isRecordingVoice,
                      child: _buildInputBar(chatState),
                    ),
                    if (_isRecordingVoice) _buildVoiceRecordingBar(isDark),
                  ],
                ),

                // Floating scroll to bottom button
                if (_showScrollToBottom)
                  Positioned(
                    bottom: 68,
                    left: 16,
                    child: FloatingActionButton.small(
                      backgroundColor: isDark
                          ? JahatColors.cardDark
                          : Colors.white,
                      foregroundColor: JahatColors.primary,
                      elevation: 3,
                      tooltip: 'رفتن به آخرین پیام',
                      onPressed: _scrollToBottom,
                      child: const Icon(
                        Icons.keyboard_arrow_down_rounded,
                        size: 26,
                      ),
                    ),
                  ),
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
          if (attachment.type == MessageType.image)
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: SizedBox.square(
                dimension: 44,
                child: _buildImageThumbnail(attachment.path, false),
              ),
            )
          else
            Icon(switch (attachment.type) {
              MessageType.video => Icons.movie_rounded,
              MessageType.audio => Icons.music_note_rounded,
              _ => Icons.insert_drive_file_rounded,
            }, color: JahatColors.primary),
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
                  JahatBidi.formatTechnical(attachment.formattedSize),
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
    double paneWidth,
    ChatState chatState,
    bool isDark, {
    bool isAiOrPet = false,
  }) {
    final isMe = message.isFromMe;
    final activeVoice = chatState.playingVoiceId == message.id;
    final isVoicePlaying = activeVoice && chatState.isPlayingVoice;
    final isAiMessage =
        (!isMe &&
        (isAiOrPet ||
            message.senderId == 'system' ||
            message.senderName.contains('جهت‌یار') ||
            message.senderName.contains('هوش')));

    return Align(
      alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
      child: GestureDetector(
        onLongPress: () {
          HapticFeedback.lightImpact();
          _showMessageActions(message);
        },
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 4),
          constraints: BoxConstraints(
            maxWidth: (paneWidth * 0.86).clamp(0.0, 480.0),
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
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (isAiMessage) ...[
                      const Icon(
                        Icons.auto_awesome_rounded,
                        size: 13,
                        color: JahatColors.primary,
                      ),
                      const SizedBox(width: 4),
                    ],
                    Text(
                      message.senderName,
                      style: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 11.5,
                        fontWeight: FontWeight.bold,
                        color: JahatColors.primary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
              ],

              // Reply Quote if present
              () {
                final replyTarget =
                    (message.replyToMessageId != null &&
                        message.replyToMessageId!.isNotEmpty)
                    ? chatState.activeRoomMessages
                          .where((m) => m.id == message.replyToMessageId)
                          .firstOrNull
                    : null;
                final replySnippet =
                    (message.replyToMessageSnippet != null &&
                        message.replyToMessageSnippet!.isNotEmpty)
                    ? message.replyToMessageSnippet
                    : (replyTarget != null
                          ? (replyTarget.content.isNotEmpty
                                ? replyTarget.content
                                : (replyTarget.isVoice
                                      ? 'پیام صوتی'
                                      : (replyTarget.isImage
                                            ? 'تصویر'
                                            : (replyTarget.isVideo
                                                  ? 'ویدیو'
                                                  : replyTarget.type.value))))
                          : null);

                if (replySnippet == null || replySnippet.isEmpty) {
                  return const SizedBox.shrink();
                }

                return GestureDetector(
                  onTap: () {
                    if (message.replyToMessageId != null) {
                      _jumpToMessage(message.replyToMessageId);
                    }
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 5,
                    ),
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
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (replyTarget != null) ...[
                          Text(
                            replyTarget.senderName,
                            style: TextStyle(
                              fontFamily: 'IRANSans',
                              fontSize: 10.5,
                              fontWeight: FontWeight.bold,
                              color: isMe ? Colors.white : JahatColors.primary,
                            ),
                          ),
                          const SizedBox(height: 2),
                        ],
                        Text(
                          replySnippet,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 11,
                            color: isMe
                                ? Colors.white.withValues(alpha: 0.85)
                                : JahatColors.mutedForeground,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }(),

              // Voice Message Layout
              if (message.isAudio) ...[
                TelegramWaveformWidget(
                  samples: message.waveformSamples,
                  progress: activeVoice ? chatState.voiceProgress : 0.0,
                  isPlaying: isVoicePlaying,
                  isFromMe: isMe,
                  duration: message.audioDurationSec == null
                      ? '♫'
                      : message.formattedDuration,
                  onPlayPause: () {
                    final notifier = ref.read(chatProvider.notifier);
                    if (isVoicePlaying) {
                      notifier.pauseVoice();
                    } else {
                      notifier.playVoice(message.id);
                    }
                  },
                  onSeek: !activeVoice
                      ? null
                      : (pos) {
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
              // Image Message Layout with Real Preview & Tap to Zoom
              else if (message.isVideo &&
                  (message.mediaUrl?.isNotEmpty ?? false)) ...[
                ChatVideo(
                  key: ValueKey(message.mediaUrl),
                  source: message.mediaUrl!,
                  onOpen: () => _openMediaFile(message.mediaUrl),
                ),
              ] else if (message.isImage) ...[
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: GestureDetector(
                    onTap: () {
                      final url = message.mediaUrl;
                      if (url != null && url.isNotEmpty) {
                        ChatImageViewerDialog.show(
                          context,
                          imageUrl: url,
                          title: message.fileName ?? message.content,
                        );
                      }
                    },
                    child: Container(
                      height: 180,
                      width: double.infinity,
                      color: isMe
                          ? Colors.white.withValues(alpha: 0.15)
                          : Colors.grey.shade200,
                      child: _buildImageThumbnail(message.mediaUrl, isMe),
                    ),
                  ),
                ),
              ]
              // Document Message Layout with Launch/Open Action
              else if (message.isDocument || message.isVideo) ...[
                InkWell(
                  onTap: () => _openMediaFile(message.mediaUrl),
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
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
                                    ? JahatBidi.formatTechnical(
                                        message.formattedFileSize,
                                      )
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
                            Icons.open_in_new_rounded,
                            color: isMe ? Colors.white : JahatColors.primary,
                            size: 20,
                          ),
                          tooltip: 'باز کردن فایل',
                          onPressed: () => _openMediaFile(message.mediaUrl),
                        ),
                      ],
                    ),
                  ),
                ),
              ]
              // AI Assistant Message Layout with Full Markdown & Syntax Highlighting
              else if (isAiMessage) ...[
                ChatMarkdownBody(data: message.content, isDark: isDark),
              ]
              // Standard User Text Message Layout
              else ...[
                Text(
                  message.content,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: ref.watch(
                      chatSettingsProvider.select((s) => s.messageFontSize),
                    ),
                    color: isMe
                        ? Colors.white
                        : (isDark
                              ? JahatColors.foregroundDark
                              : JahatColors.foreground),
                    height: 1.45,
                  ),
                ),
              ],

              if ((message.isDocument || message.isImage || message.isVideo) &&
                  message.content.isNotEmpty &&
                  message.content != message.fileName) ...[
                const SizedBox(height: 6),
                Text(
                  message.content,
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    color: isMe
                        ? Colors.white
                        : Theme.of(context).colorScheme.onSurface,
                  ),
                ),
              ],
              const SizedBox(height: 4),

              // Time and Delivery checkmarks
              Row(
                textDirection: TextDirection.ltr,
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
                    _buildDeliveryIcon(message),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildImageThumbnail(String? mediaUrl, bool isMe) {
    if (mediaUrl == null || mediaUrl.isEmpty) {
      return Center(
        child: Icon(
          Icons.image_rounded,
          size: 48,
          color: isMe ? Colors.white70 : JahatColors.primary,
        ),
      );
    }

    final isLocal =
        !mediaUrl.startsWith('http://') && !mediaUrl.startsWith('https://');
    if (isLocal) {
      final file = File(mediaUrl);
      if (file.existsSync()) {
        return Image.file(
          file,
          fit: BoxFit.cover,
          width: double.infinity,
          height: double.infinity,
          errorBuilder: (_, _, _) => _buildImageFallback(isMe),
        );
      }
    }

    return CachedNetworkImage(
      imageUrl: mediaUrl,
      fit: BoxFit.cover,
      width: double.infinity,
      height: double.infinity,
      placeholder: (_, _) => const JahatSkeleton.rectangular(
        width: double.infinity,
        height: double.infinity,
      ),
      errorWidget: (_, _, _) => _buildImageFallback(isMe),
    );
  }

  Widget _buildImageFallback(bool isMe) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.broken_image_rounded,
            size: 40,
            color: isMe ? Colors.white60 : Colors.grey,
          ),
          const SizedBox(height: 4),
          Text(
            'تصویر در دسترس نیست',
            style: TextStyle(
              fontFamily: 'IRANSans',
              fontSize: 10,
              color: isMe ? Colors.white60 : Colors.grey,
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _openMediaFile(String? mediaUrl) async {
    if (mediaUrl == null || mediaUrl.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'آدرس فایل مشخص نیست',
            style: TextStyle(fontFamily: 'IRANSans'),
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    final isLocal =
        !mediaUrl.startsWith('http://') && !mediaUrl.startsWith('https://');
    if (isLocal) {
      final file = File(mediaUrl);
      if (file.existsSync()) {
        final uri = Uri.file(file.path);
        try {
          await launchUrl(uri);
          return;
        } catch (_) {}
      }
    }

    final uri = Uri.tryParse(mediaUrl);
    if (uri != null) {
      try {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      } catch (e) {
        debugPrint('[ChatRoomPage] Cannot launch media URL: $e');
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'امکان باز کردن فایل وجود ندارد',
                style: TextStyle(fontFamily: 'IRANSans'),
              ),
              behavior: SnackBarBehavior.floating,
            ),
          );
        }
      }
    }
  }

  Widget _buildDeliveryIcon(ChatMessage message) {
    final status = message.status;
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
        return GestureDetector(
          onTap: () {
            ref.read(chatProvider.notifier).retrySendMessage(message.id);
          },
          child: const Tooltip(
            message: 'خطا در ارسال. برای تلاش مجدد لمس کنید.',
            child: Icon(
              Icons.error_outline_rounded,
              size: 14,
              color: Colors.redAccent,
            ),
          ),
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
        textDirection: TextDirection.ltr,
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

          if (_holdingMic)
            const Expanded(
              child: Text(
                '← لغو',
                textDirection: TextDirection.ltr,
                textAlign: TextAlign.center,
              ),
            )
          else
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
            icon: const Icon(
              Icons.send_rounded,
              color: JahatColors.primary,
              textDirection: TextDirection.ltr,
            ),
            tooltip: 'ارسال صدا',
            onPressed: _sendVoiceRecording,
          ),
        ],
      ),
    );
  }

  KeyEventResult _handleInputKeyEvent(FocusNode node, KeyEvent event) {
    if (_textController.value.isComposingRangeValid) {
      return KeyEventResult.ignored;
    }
    if (event is KeyDownEvent &&
        (event.logicalKey == LogicalKeyboardKey.enter ||
            event.logicalKey == LogicalKeyboardKey.numpadEnter)) {
      final sendByEnter = ref.read(chatSettingsProvider).sendByEnter;
      final isShiftPressed = HardwareKeyboard.instance.isShiftPressed;
      final isModifierPressed =
          HardwareKeyboard.instance.isControlPressed ||
          HardwareKeyboard.instance.isAltPressed ||
          HardwareKeyboard.instance.isMetaPressed;
      if (sendByEnter && !isShiftPressed && !isModifierPressed) {
        _handleSendMessage();
        return KeyEventResult.handled;
      }
    }
    return KeyEventResult.ignored;
  }

  Widget _buildInputBar(ChatState chatState) => ChatComposer(
    controller: _textController,
    focusNode: _focusNode,
    hasAttachment: chatState.pendingAttachment != null,
    fontSize: ref.watch(chatSettingsProvider.select((s) => s.messageFontSize)),
    onAttach: _showAttachmentModal,
    onGif: () => _pick(_Source.gif),
    onRecord: _startVoiceRecording,
    onHold: () => _startVoiceRecording(hold: true),
    onRelease: _releaseMic,
    onSend: _handleSendMessage,
  );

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
    _scrollToBottom();
  }

  Future<void> _showAttachmentModal() async {
    _focusNode.unfocus();
    const options = [
      (_Source.photo, Icons.photo_rounded, Colors.deepPurple, 'تصویر'),
      (_Source.video, Icons.videocam_rounded, Colors.pink, 'ویدیو'),
      (_Source.document, Icons.insert_drive_file_rounded, Colors.blue, 'فایل'),
      (_Source.gif, Icons.gif_box_rounded, Colors.teal, 'GIF'),
      (_Source.audio, Icons.music_note_rounded, Colors.orange, 'صدا'),
      if (!kIsWeb)
        (_Source.camera, Icons.camera_alt_rounded, Colors.indigo, 'دوربین'),
    ];
    final source = await showModalBottomSheet<_Source>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
          child: Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: Wrap(
              alignment: WrapAlignment.center,
              runSpacing: 12,
              children: [
                for (final (source, icon, color, label) in options)
                  if (source != _Source.camera ||
                      Platform.isAndroid ||
                      Platform.isIOS)
                    FractionallySizedBox(
                      widthFactor: 1 / 3,
                      child: InkWell(
                        onTap: () => Navigator.pop(ctx, source),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            CircleAvatar(
                              backgroundColor: color.withValues(alpha: 0.14),
                              radius: 26,
                              child: Icon(icon, color: color, size: 26),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              label,
                              style: const TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 13,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
              ],
            ),
          ),
        ),
      ),
    );
    if (mounted && source != null) await _pick(source);
  }

  Future<void> _pick(_Source source) async {
    final roomId = widget.roomId;
    try {
      final picker = ImagePicker();
      final (file, type) = switch (source) {
        _Source.photo => (
          await picker.pickImage(source: ImageSource.gallery),
          MessageType.image,
        ),
        _Source.camera => (
          await picker.pickImage(source: ImageSource.camera),
          MessageType.image,
        ),
        _Source.video => (
          await picker.pickVideo(source: ImageSource.gallery),
          MessageType.video,
        ),
        _Source.document => (await files.openFile(), MessageType.document),
        _Source.gif => (
          await files.openFile(
            acceptedTypeGroups: const [
              files.XTypeGroup(
                label: 'GIF',
                extensions: ['gif'],
                mimeTypes: ['image/gif'],
                uniformTypeIdentifiers: ['com.compuserve.gif'],
              ),
            ],
          ),
          MessageType.image,
        ),
        _Source.audio => (
          await files.openFile(
            acceptedTypeGroups: const [
              files.XTypeGroup(
                label: 'Audio',
                extensions: ['mp3', 'm4a', 'wav', 'ogg'],
                uniformTypeIdentifiers: ['public.audio'],
              ),
            ],
          ),
          MessageType.audio,
        ),
      };
      if (file == null) return;
      final size = await file.length();
      if (!mounted || widget.roomId != roomId) return;
      ref
          .read(chatProvider.notifier)
          .setAttachment(
            ChatAttachment(
              path: file.path,
              name: file.name,
              sizeBytes: size,
              type: type,
            ),
          );
    } catch (error) {
      debugPrint('[ChatRoomPage] Media selection failed: $error');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('انتخاب فایل انجام نشد'),
          action: SnackBarAction(
            label: 'تلاش مجدد',
            onPressed: () => _pick(source),
          ),
        ),
      );
    }
  }

  void _showRoomOptions(BuildContext context, ChatRoom? room) {
    if (room == null) return;
    ChatRoomInfoSheet.show(
      context,
      room: room,
      isMuted: ref.read(chatProvider).isRoomMuted(widget.roomId),
      onToggleMute: () {
        ref.read(chatProvider.notifier).toggleMuteRoom(widget.roomId);
        final isNowMuted = ref.read(chatProvider).isRoomMuted(widget.roomId);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              isNowMuted
                  ? 'اعلان‌های گفتگو بی‌صدا شد'
                  : 'اعلان‌های گفتگو فعال شد',
              style: const TextStyle(fontFamily: 'IRANSans'),
            ),
            duration: const Duration(seconds: 2),
            behavior: SnackBarBehavior.floating,
          ),
        );
      },
      onClearHistory: () => _confirmClearHistory(),
      onDeleteRoom: () => _confirmDeleteRoom(),
    );
  }

  void _confirmClearHistory() {
    showDialog(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: const Text(
            'پاک‌سازی تاریخچه پیام‌ها',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.bold,
            ),
          ),
          content: const Text(
            'آیا از پاک کردن تمامی پیام‌های این گفتگو اطمینان دارید؟ این عمل قابل بازگشت نیست.',
            style: TextStyle(fontFamily: 'IRANSans'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text(
                'انصراف',
                style: TextStyle(fontFamily: 'IRANSans'),
              ),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: Colors.orange),
              onPressed: () {
                Navigator.pop(ctx);
                ref.read(chatProvider.notifier).clearRoomHistory(widget.roomId);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text(
                      'تاریخچه گفتگو پاک شد',
                      style: TextStyle(fontFamily: 'IRANSans'),
                    ),
                    behavior: SnackBarBehavior.floating,
                  ),
                );
              },
              child: const Text(
                'پاک‌سازی',
                style: TextStyle(fontFamily: 'IRANSans', color: Colors.white),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _confirmDeleteRoom() {
    showDialog(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: const Text(
            'حذف گفتگو',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.bold,
            ),
          ),
          content: const Text(
            'آیا از حذف کامل این گفتگو اطمینان دارید؟',
            style: TextStyle(fontFamily: 'IRANSans'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text(
                'انصراف',
                style: TextStyle(fontFamily: 'IRANSans'),
              ),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
              onPressed: () {
                Navigator.pop(ctx);
                ref.read(chatProvider.notifier).deleteRoom(widget.roomId);
                Navigator.of(context).pop(); // Exit room page
              },
              child: const Text(
                'حذف گفتگو',
                style: TextStyle(fontFamily: 'IRANSans', color: Colors.white),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showDeleteMessageDialog(ChatMessage message) {
    showDialog(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: const Text(
            'حذف پیام',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontWeight: FontWeight.bold,
            ),
          ),
          content: const Text(
            'آیا می‌خواهید این پیام حذف شود؟',
            style: TextStyle(fontFamily: 'IRANSans'),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text(
                'انصراف',
                style: TextStyle(fontFamily: 'IRANSans'),
              ),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
              onPressed: () {
                Navigator.pop(ctx);
                ref.read(chatProvider.notifier).deleteMessage(message.id);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text(
                      'پیام حذف شد',
                      style: TextStyle(fontFamily: 'IRANSans'),
                    ),
                    behavior: SnackBarBehavior.floating,
                  ),
                );
              },
              child: const Text(
                'حذف',
                style: TextStyle(fontFamily: 'IRANSans', color: Colors.white),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showMessageActions(ChatMessage message) {
    final hasFailed = message.status == MessageDeliveryStatus.failed;
    final hasMedia = message.mediaUrl != null && message.mediaUrl!.isNotEmpty;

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
                if (hasFailed)
                  ListTile(
                    leading: const Icon(
                      Icons.refresh_rounded,
                      color: Colors.blue,
                    ),
                    title: const Text(
                      'تلاش مجدد برای ارسال',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        color: Colors.blue,
                      ),
                    ),
                    onTap: () {
                      Navigator.pop(ctx);
                      ref
                          .read(chatProvider.notifier)
                          .retrySendMessage(message.id);
                    },
                  ),
                if (hasMedia)
                  ListTile(
                    leading: const Icon(
                      Icons.open_in_new_rounded,
                      color: Colors.teal,
                    ),
                    title: const Text(
                      'باز کردن فایل',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        color: Colors.teal,
                      ),
                    ),
                    onTap: () {
                      Navigator.pop(ctx);
                      _openMediaFile(message.mediaUrl);
                    },
                  ),
                ListTile(
                  leading: const Icon(
                    Icons.delete_outline_rounded,
                    color: Colors.redAccent,
                  ),
                  title: const Text(
                    'حذف پیام',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      color: Colors.redAccent,
                    ),
                  ),
                  onTap: () {
                    Navigator.pop(ctx);
                    _showDeleteMessageDialog(message);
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
