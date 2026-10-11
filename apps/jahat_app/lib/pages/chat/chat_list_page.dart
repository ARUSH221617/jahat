import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/chat_realtime_service.dart';
import 'package:jahat/utils/bidi.dart';
import 'package:jahat/widgets/atoms/jahat_badge.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/template.dart';

/// Telegram-style multi-channel chat list page with category tabs,
/// unread badges, typing indicators, and delivery receipt ticks.
class ChatListPage extends ConsumerStatefulWidget {
  const ChatListPage({super.key});

  @override
  ConsumerState<ChatListPage> createState() => _ChatListPageState();
}

class _ChatListPageState extends ConsumerState<ChatListPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';

  static const List<(String, ChatCategory)> _categoryTabs = [
    ('همه', ChatCategory.all),
    ('گروه‌ها', ChatCategory.group),
    ('خصوصی', ChatCategory.direct),
    ('کانال‌ها', ChatCategory.channel),
    ('پشتیبانی', ChatCategory.support),
    ('دستیار AI', ChatCategory.ai),
  ];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: _categoryTabs.length, vsync: this);
    _tabController.addListener(_onTabChanged);

    _searchController.addListener(() {
      setState(() {
        _searchQuery = _searchController.text.trim();
      });
    });

    Future.microtask(() {
      ref.read(chatProvider.notifier).loadRooms();
    });
  }

  void _onTabChanged() {
    if (!_tabController.indexIsChanging) {
      final category = _categoryTabs[_tabController.index].$2;
      ref.read(chatProvider.notifier).setCategory(category);
    }
  }

  @override
  void dispose() {
    _tabController.removeListener(_onTabChanged);
    _tabController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  List<ChatRoom> _filterByQuery(List<ChatRoom> rooms) {
    if (_searchQuery.isEmpty) return rooms;
    return rooms.where((r) {
      final titleMatch = r.title.toLowerCase().contains(
        _searchQuery.toLowerCase(),
      );
      final subMatch =
          r.subtitle?.toLowerCase().contains(_searchQuery.toLowerCase()) ??
          false;
      final msgMatch =
          r.lastMessage?.content.toLowerCase().contains(
            _searchQuery.toLowerCase(),
          ) ??
          false;
      return titleMatch || subMatch || msgMatch;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final chatRooms = ref.watch(chatListProvider);
    final chatState = ref.watch(chatProvider);
    final userState = ref.watch(userProviderNotifier);
    final isAdmin = userState.isAdmin;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final allRooms = chatRooms;
    final connState = ref.watch(chatConnectionStateProvider).valueOrNull;
    final isOffline = connState != null &&
        (connState == ChatConnectionState.disconnected ||
            connState == ChatConnectionState.reconnecting ||
            connState == ChatConnectionState.error);

    return MoodScope(
      mood: JahatMood.study,
      child: Template(
        pageTitle: 'گفتگو و پیام‌ها',
        showBackButton: false,
        child: Directionality(
          textDirection: TextDirection.rtl,
          child: Scaffold(
            backgroundColor: isDark
                ? JahatColors.backgroundDark
                : JahatColors.background,
            body: Column(
              children: [
                // Realtime Connection Offline Banner
                if (isOffline)
                  Container(
                    width: double.infinity,
                    color: Colors.amber.shade800,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: const [
                        SizedBox(
                          width: 12,
                          height: 12,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        ),
                        SizedBox(width: 8),
                        Text(
                          'در حال برقراری ارتباط با سرور پیام‌رسان...',
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 11,
                            color: Colors.white,
                          ),
                        ),
                      ],
                    ),
                  ),

                // Search Input
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 8,
                  ),
                  child: TextField(
                    controller: _searchController,
                    decoration: InputDecoration(
                      hintText: 'جستجو در پیام‌ها و دوره‌ها...',
                      prefixIcon: const Icon(Icons.search_rounded),
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 8,
                      ),
                      filled: true,
                      fillColor: isDark ? JahatColors.cardDark : Colors.white,
                    ),
                  ),
                ),

                // Category Filter Tabs
                TabBar(
                  controller: _tabController,
                  isScrollable: true,
                  labelStyle: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 13,
                    fontWeight: FontWeight.bold,
                  ),
                  unselectedLabelStyle: const TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 13,
                  ),
                  labelColor: JahatColors.primary,
                  unselectedLabelColor: JahatColors.mutedForeground,
                  indicatorColor: JahatColors.primary,
                  indicatorWeight: 2.5,
                  tabAlignment: TabAlignment.start,
                  tabs: _categoryTabs.map((t) => Tab(text: t.$1)).toList(),
                ),

                Expanded(
                  child: TabBarView(
                    controller: _tabController,
                    children: _categoryTabs.map((cat) {
                      final categoryRooms = _getRoomsForCategory(
                        allRooms,
                        cat.$2,
                      );
                      final filtered = _filterByQuery(categoryRooms);
                      return _buildRoomsList(filtered, chatState, isDark);
                    }).toList(),
                  ),
                ),
              ],
            ),
            floatingActionButton: Padding(
              padding: const EdgeInsets.only(bottom: 84),
              child: FloatingActionButton(
                backgroundColor: JahatColors.primary,
                foregroundColor: Colors.white,
                tooltip: isAdmin ? 'گفتگوی جدید' : 'گفتگوی خصوصی جدید',
                onPressed: () => _showNewChatDialog(isAdmin: isAdmin),
                child: Icon(
                  isAdmin ? Icons.edit_rounded : Icons.person_add_rounded,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  void _showNewChatDialog({required bool isAdmin}) {
    final titleController = TextEditingController();
    ChatRoomType selectedType = ChatRoomType.direct;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          return AlertDialog(
            title: Text(
              isAdmin ? 'ایجاد گفتگوی جدید' : 'ایجاد گفتگوی خصوصی',
              style: const TextStyle(
                fontFamily: 'IRANYekan',
                fontWeight: FontWeight.bold,
              ),
            ),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (!isAdmin) ...[
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 10,
                      ),
                      margin: const EdgeInsets.only(bottom: 16),
                      decoration: BoxDecoration(
                        color: isDark
                            ? JahatColors.cardDark
                            : JahatColors.primary.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: isDark
                              ? JahatColors.borderDark
                              : JahatColors.primary.withValues(alpha: 0.2),
                        ),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            Icons.lock_outline_rounded,
                            size: 18,
                            color: JahatColors.primary,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'تنها مدیران سیستم مجاز به ساخت کانال و گروه هستند. شما می‌توانید گفتگوی خصوصی جدید باز کنید.',
                              style: TextStyle(
                                fontFamily: 'IRANYekan',
                                fontSize: 11,
                                height: 1.4,
                                color: isDark
                                    ? Colors.white70
                                    : JahatColors.foreground,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  TextField(
                    controller: titleController,
                    decoration: InputDecoration(
                      labelText: isAdmin
                          ? 'عنوان گفتگو'
                          : 'نام مخاطب یا عنوان گفتگو',
                      hintText: isAdmin
                          ? 'مثلاً: پشتیبانی درس ریاضی یا کانال اخبار'
                          : 'مثلاً: گفتگو با علی رضایی یا استاد',
                    ),
                  ),
                  if (isAdmin) ...[
                    const SizedBox(height: 16),
                    DropdownButtonFormField<ChatRoomType>(
                      initialValue: selectedType,
                      decoration: const InputDecoration(labelText: 'نوع گفتگو'),
                      items: const [
                        DropdownMenuItem(
                          value: ChatRoomType.direct,
                          child: Text('گفتگوی خصوصی'),
                        ),
                        DropdownMenuItem(
                          value: ChatRoomType.group,
                          child: Text('گروه کلاسی'),
                        ),
                        DropdownMenuItem(
                          value: ChatRoomType.channel,
                          child: Text('کانال اطلاعیه‌ها'),
                        ),
                        DropdownMenuItem(
                          value: ChatRoomType.support,
                          child: Text('پشتیبانی آموزشی'),
                        ),
                      ],
                      onChanged: (val) {
                        if (val != null) {
                          setDialogState(() {
                            selectedType = val;
                          });
                        }
                      },
                    ),
                  ],
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('انصراف'),
              ),
              ElevatedButton(
                onPressed: () async {
                  final title = titleController.text.trim();
                  if (title.isEmpty) return;
                  Navigator.pop(ctx);
                  final targetType = isAdmin
                      ? selectedType
                      : ChatRoomType.direct;
                  final newRoom = await ref
                      .read(chatProvider.notifier)
                      .createRoom(
                        title: title,
                        type: targetType.name.toUpperCase(),
                      );
                  if (!mounted) return;
                  if (newRoom != null) {
                    context.push('/chat/${newRoom.id}');
                  } else {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                          'خطا در ایجاد گفتگو. لطفاً دسترسی خود را بررسی کنید.',
                        ),
                      ),
                    );
                  }
                },
                child: Text(isAdmin ? 'ایجاد گفتگو' : 'شروع گفتگوی خصوصی'),
              ),
            ],
          );
        },
      ),
    );
  }

  List<ChatRoom> _getRoomsForCategory(
    List<ChatRoom> rooms,
    ChatCategory category,
  ) {
    switch (category) {
      case ChatCategory.all:
        return rooms;
      case ChatCategory.group:
        return rooms.where((r) => r.type == ChatRoomType.group).toList();
      case ChatCategory.direct:
        return rooms
            .where(
              (r) =>
                  r.type == ChatRoomType.direct &&
                  !r.id.contains('ai') &&
                  !r.title.contains('هوش') &&
                  !r.title.contains('AI') &&
                  !r.title.contains('جهت‌یار') &&
                  !r.title.contains('هد‌هد') &&
                  !(r.subtitle?.contains('هوش') ?? false),
            )
            .toList();
      case ChatCategory.channel:
        return rooms.where((r) => r.type == ChatRoomType.channel).toList();
      case ChatCategory.support:
        return rooms.where((r) => r.type == ChatRoomType.support).toList();
      case ChatCategory.ai:
        return rooms
            .where(
              (r) =>
                  r.id.contains('ai') ||
                  r.title.contains('هوش') ||
                  r.title.contains('AI') ||
                  r.title.contains('جهت‌یار') ||
                  r.title.contains('هد‌هد') ||
                  (r.subtitle?.contains('هوش') ?? false) ||
                  (r.subtitle?.contains('AI') ?? false) ||
                  (r.subtitle?.contains('مربی') ?? false),
            )
            .toList();
    }
  }

  Widget _buildRoomsList(
    List<ChatRoom> rooms,
    ChatState chatState,
    bool isDark,
  ) {
    return RefreshIndicator(
      onRefresh: () => ref.read(chatProvider.notifier).loadRooms(),
      child: rooms.isEmpty
          ? ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                SizedBox(height: MediaQuery.of(context).size.height * 0.2),
                const EmptyState(
                  title: 'گفتگویی در این بخش یافت نشد',
                  icon: Icons.chat_bubble_outline_rounded,
                ),
              ],
            )
          : ListView.separated(
              physics: const AlwaysScrollableScrollPhysics(
                parent: BouncingScrollPhysics(),
              ),
              padding: const EdgeInsets.symmetric(vertical: 8),
              itemCount: rooms.length,
              separatorBuilder: (_, _) => Divider(
                color: isDark ? JahatColors.borderDark : JahatColors.border,
                height: 1,
                indent: 74,
              ),
              itemBuilder: (context, index) {
                final room = rooms[index];
                final isTyping =
                    chatState.typingUsers[room.id]?.isNotEmpty ?? false;
                return _buildRoomTile(room, isTyping, isDark, chatState);
              },
            ),
    );
  }

  Widget _buildRoomTile(
    ChatRoom room,
    bool isTyping,
    bool isDark,
    ChatState chatState,
  ) {
    final lastMsg = room.lastMessage;
    final isFromMe = lastMsg?.isFromMe ?? false;
    final isMuted = chatState.isRoomMuted(room.id);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => context.push('/chat/${room.id}'),
        onLongPress: () => _showRoomContextActions(room, isMuted),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              // Avatar with Online Indicator
              Stack(
                children: [
                  CircleAvatar(
                    radius: 26,
                    backgroundColor: _getAvatarColor(room.type)
                        .withValues(alpha: 0.15),
                    child: Icon(
                      _getRoomIcon(room.type),
                      color: _getAvatarColor(room.type),
                      size: 26,
                    ),
                  ),
                  if (room.isOnline)
                    Positioned(
                      bottom: 0,
                      left: 0,
                      child: Container(
                        width: 12,
                        height: 12,
                        decoration: BoxDecoration(
                          color: JahatColors.nodeCompleted,
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: isDark
                                ? JahatColors.cardDark
                                : JahatColors.card,
                            width: 2,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(width: 14),

              // Title and Last Message
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Row(
                            children: [
                              Flexible(
                                child: Text(
                                  room.title,
                                  style: const TextStyle(
                                    fontFamily: 'IRANSans',
                                    fontSize: 14.5,
                                    fontWeight: FontWeight.bold,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              if (isMuted) ...[
                                const SizedBox(width: 4),
                                const Icon(
                                  Icons.notifications_off_rounded,
                                  size: 13,
                                  color: JahatColors.mutedForeground,
                                ),
                              ],
                            ],
                          ),
                        ),
                        Text(
                          _formatTime(room.updatedAt),
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 11,
                            color: JahatColors.mutedForeground,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        // Status tick if outgoing message
                        if (isFromMe && !isTyping && lastMsg != null) ...[
                          _buildStatusTick(lastMsg.status),
                          const SizedBox(width: 4),
                        ],

                        // Media icon if voice, image, or doc
                        if (!isTyping &&
                            lastMsg != null &&
                            lastMsg.isMedia) ...[
                          Icon(
                            _getMediaIcon(lastMsg.type),
                            size: 14,
                            color: JahatColors.primary,
                          ),
                          const SizedBox(width: 4),
                        ],

                        // Message text or typing indicator
                        Expanded(
                          child: isTyping
                              ? const Text(
                                  'در حال نوشتن...',
                                  style: TextStyle(
                                    fontFamily: 'IRANSans',
                                    fontSize: 12.5,
                                    fontStyle: FontStyle.italic,
                                    color: JahatColors.primary,
                                    fontWeight: FontWeight.bold,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                )
                              : Text(
                                  lastMsg?.content ??
                                      room.subtitle ??
                                      'پیامی ارسال نشده است',
                                  style: TextStyle(
                                    fontFamily: 'IRANSans',
                                    fontSize: 12.5,
                                    color: isDark
                                        ? JahatColors.mutedForegroundDark
                                        : JahatColors.mutedForeground,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                        ),

                        // Unread Count Badge (§6.1)
                        if (room.unreadCount > 0) ...[
                          const SizedBox(width: 8),
                          JahatBadge(count: room.unreadCount),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showRoomContextActions(ChatRoom room, bool isMuted) {
    showModalBottomSheet(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.mark_chat_read_rounded),
                title: const Text(
                  'علامت‌گذاری به عنوان خوانده شده',
                  style: TextStyle(fontFamily: 'IRANSans'),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  ref.read(chatProvider.notifier).markRoomAsRead(room.id);
                },
              ),
              ListTile(
                leading: Icon(
                  isMuted
                      ? Icons.notifications_active_rounded
                      : Icons.notifications_off_rounded,
                  color: isMuted ? JahatColors.primary : Colors.grey,
                ),
                title: Text(
                  isMuted ? 'فعال کردن اعلان‌ها' : 'بی‌صدا کردن اعلان‌ها',
                  style: const TextStyle(fontFamily: 'IRANSans'),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  ref.read(chatProvider.notifier).toggleMuteRoom(room.id);
                },
              ),
              ListTile(
                leading: const Icon(
                  Icons.cleaning_services_rounded,
                  color: Colors.orange,
                ),
                title: const Text(
                  'پاک‌سازی تاریخچه پیام‌ها',
                  style: TextStyle(fontFamily: 'IRANSans'),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  ref.read(chatProvider.notifier).clearRoomHistory(room.id);
                },
              ),
              ListTile(
                leading: const Icon(
                  Icons.delete_forever_rounded,
                  color: Colors.red,
                ),
                title: const Text(
                  'حذف گفتگو',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    color: Colors.red,
                  ),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  ref.read(chatProvider.notifier).deleteRoom(room.id);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStatusTick(MessageDeliveryStatus status) {
    switch (status) {
      case MessageDeliveryStatus.pending:
        return const Icon(
          Icons.access_time_rounded,
          size: 13,
          color: JahatColors.mutedForeground,
        );
      case MessageDeliveryStatus.sent:
        return const Icon(
          Icons.done_rounded,
          size: 14,
          color: JahatColors.mutedForeground,
        );
      case MessageDeliveryStatus.delivered:
        return const Icon(
          Icons.done_all_rounded,
          size: 14,
          color: JahatColors.mutedForeground,
        );
      case MessageDeliveryStatus.read:
        return const Icon(
          Icons.done_all_rounded,
          size: 14,
          color: JahatColors.primary,
        );
      case MessageDeliveryStatus.failed:
        return const Icon(
          Icons.error_outline_rounded,
          size: 13,
          color: Colors.redAccent,
        );
    }
  }

  IconData _getMediaIcon(MessageType type) {
    switch (type) {
      case MessageType.voice:
      case MessageType.audio:
        return Icons.mic_rounded;
      case MessageType.image:
        return Icons.image_rounded;
      case MessageType.document:
        return Icons.insert_drive_file_rounded;
      case MessageType.video:
        return Icons.videocam_rounded;
      case MessageType.text:
        return Icons.chat_bubble_outline_rounded;
    }
  }

  IconData _getRoomIcon(ChatRoomType type) {
    switch (type) {
      case ChatRoomType.group:
        return Icons.group_rounded;
      case ChatRoomType.direct:
        return Icons.person_rounded;
      case ChatRoomType.support:
        return Icons.support_agent_rounded;
      case ChatRoomType.channel:
        return Icons.campaign_rounded;
    }
  }

  Color _getAvatarColor(ChatRoomType type) {
    switch (type) {
      case ChatRoomType.group:
        return JahatColors.primary;
      case ChatRoomType.direct:
        return Colors.teal;
      case ChatRoomType.support:
        return JahatColors.accent;
      case ChatRoomType.channel:
        return Colors.purple;
    }
  }

  String _formatTime(DateTime dt) {
    final h = dt.hour.toString().padLeft(2, '0');
    final m = dt.minute.toString().padLeft(2, '0');
    return JahatBidi.wrapLatin('$h:$m');
  }
}
