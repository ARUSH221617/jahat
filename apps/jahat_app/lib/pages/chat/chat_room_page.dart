import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/provider/chat_provider.dart';

/// Modern Telegram-like Chat Room Page.
class ChatRoomPage extends ConsumerStatefulWidget {
  final String roomId;

  const ChatRoomPage({super.key, required this.roomId});

  @override
  ConsumerState<ChatRoomPage> createState() => _ChatRoomPageState();
}

class _ChatRoomPageState extends ConsumerState<ChatRoomPage> {
  final TextEditingController _textController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  bool _isRecordingVoice = false;

  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      ref.read(chatProvider.notifier).selectRoom(widget.roomId);
    });
  }

  @override
  void dispose() {
    _textController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final chatState = ref.watch(chatProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final messages = chatState.activeRoomMessages.isNotEmpty
        ? chatState.activeRoomMessages
        : _getDefaultMockMessages();

    return Scaffold(
      backgroundColor:
          isDark ? JahatColors.backgroundDark : JahatColors.background,
      appBar: AppBar(
        titleSpacing: 0,
        backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
        foregroundColor:
            isDark ? JahatColors.foregroundDark : JahatColors.foreground,
        elevation: 0.5,
        title: Row(
          children: [
            CircleAvatar(
              radius: 18,
              backgroundColor: JahatColors.primary.withValues(alpha: 0.15),
              child: const Icon(Icons.group_rounded,
                  color: JahatColors.primary, size: 20),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                Text(
                  'گروه کلاسی ریاضی دهم',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 14.5,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  '۲۴ دانش‌آموز • استاد حسینی',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 11,
                    color: JahatColors.mutedForeground,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
      body: SafeArea(
        child: Column(
          children: [
            // Messages List
            Expanded(
              child: ListView.builder(
                controller: _scrollController,
                physics: const BouncingScrollPhysics(),
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                itemCount: messages.length,
                itemBuilder: (context, index) {
                  final msg = messages[index];
                  return _buildMessageBubble(msg, isDark);
                },
              ),
            ),

            // Chat Input Bar
            _buildInputBar(isDark),
          ],
        ),
      ),
    );
  }

  Widget _buildMessageBubble(ChatMessage message, bool isDark) {
    final isMe = message.isFromMe;

    return Align(
      alignment: isMe
          ? AlignmentDirectional.centerEnd
          : AlignmentDirectional.centerStart,
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: 4),
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.76,
        ),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: isMe
              ? JahatColors.primary
              : (isDark ? JahatColors.cardDark : Colors.white),
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(14),
            topRight: const Radius.circular(14),
            bottomLeft: Radius.circular(isMe ? 14 : 2),
            bottomRight: Radius.circular(isMe ? 2 : 14),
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
            // Sender Name (in group chat if not me)
            if (!isMe) ...[
              Text(
                message.senderName,
                style: const TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: JahatColors.primary,
                ),
              ),
              const SizedBox(height: 4),
            ],

            // Message text content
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
                height: 1.4,
              ),
            ),

            const SizedBox(height: 4),

            // Time and Delivery checkmarks
            Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                Directionality(
                  textDirection: TextDirection.ltr,
                  child: Text(
                    _formatTime(message.createdAt),
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 10,
                      color:
                          isMe ? Colors.white70 : JahatColors.mutedForeground,
                    ),
                  ),
                ),
                if (isMe) ...[
                  const SizedBox(width: 4),
                  Icon(
                    message.status == MessageDeliveryStatus.pending
                        ? Icons.access_time_rounded
                        : Icons.done_all_rounded,
                    size: 13,
                    color: Colors.white70,
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInputBar(bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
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
            icon: const Icon(Icons.attach_file_rounded,
                color: JahatColors.mutedForeground),
            onPressed: _handleAttachmentPicker,
          ),

          // Text Field
          Expanded(
            child: TextField(
              controller: _textController,
              maxLines: 4,
              minLines: 1,
              decoration: InputDecoration(
                hintText: _isRecordingVoice
                    ? 'در حال ضبط صدا...'
                    : 'پیامی بنویسید...',
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                filled: false,
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
              ),
            ),
          ),

          // Voice / Send Action Button
          AnimatedSwitcher(
            duration: const Duration(milliseconds: 200),
            child: _textController.text.trim().isNotEmpty
                ? IconButton(
                    key: const ValueKey('send'),
                    icon: const Icon(Icons.send_rounded,
                        color: JahatColors.primary),
                    onPressed: _handleSendMessage,
                  )
                : IconButton(
                    key: const ValueKey('voice'),
                    icon: Icon(
                      _isRecordingVoice
                          ? Icons.stop_circle_rounded
                          : Icons.mic_rounded,
                      color:
                          _isRecordingVoice ? Colors.red : JahatColors.primary,
                    ),
                    onPressed: () {
                      HapticFeedback.lightImpact();
                      setState(() {
                        _isRecordingVoice = !_isRecordingVoice;
                        if (!_isRecordingVoice) {
                          ref.read(chatProvider.notifier).sendMessage(
                                content: '🎤 پیام صوتی (0:08)',
                                type: MessageType.voice,
                              );
                        }
                      });
                    },
                  ),
          ),
        ],
      ),
    );
  }

  void _handleSendMessage() {
    final text = _textController.text.trim();
    if (text.isEmpty) return;

    ref.read(chatProvider.notifier).sendMessage(content: text);
    _textController.clear();
    setState(() {});

    Future.delayed(const Duration(milliseconds: 100), () {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent + 80,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _handleAttachmentPicker() async {
    final picker = ImagePicker();
    final img = await picker.pickImage(source: ImageSource.gallery);
    if (img != null) {
      ref.read(chatProvider.notifier).sendMessage(
            content: '📷 تصویر ارسال شد: ${img.name}',
            type: MessageType.image,
          );
    }
  }

  String _formatTime(DateTime dt) {
    final h = dt.hour.toString().padLeft(2, '0');
    final m = dt.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }

  List<ChatMessage> _getDefaultMockMessages() {
    return [
      ChatMessage(
        id: 'm1',
        roomId: widget.roomId,
        senderId: 'tutor_1',
        senderName: 'استاد حسینی',
        isFromMe: false,
        content: 'سلام به همه دانش‌آموزان عزیز. کوئیز مبحث معادلات فعال شد.',
        createdAt: DateTime.now().subtract(const Duration(hours: 3)),
      ),
      ChatMessage(
        id: 'm2',
        roomId: widget.roomId,
        senderId: 'me',
        senderName: 'من',
        isFromMe: true,
        content:
            'سلام استاد، سوال سوم بخش دلتای منفی مربوط به کدام فصل کتاب است؟',
        status: MessageDeliveryStatus.read,
        createdAt: DateTime.now().subtract(const Duration(hours: 2)),
      ),
      ChatMessage(
        id: 'm3',
        roomId: widget.roomId,
        senderId: 'tutor_1',
        senderName: 'استاد حسینی',
        isFromMe: false,
        content:
            'مربوط به صفحه ۴۸ کتاب است. حتماً تمرین‌های تکمیلی آن را هم بررسی کن.',
        createdAt: DateTime.now().subtract(const Duration(minutes: 45)),
      ),
    ];
  }
}
