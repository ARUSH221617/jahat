import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:jahat/widgets/template.dart';

/// Telegram-style multi-channel chat list page.
class ChatListPage extends ConsumerStatefulWidget {
  const ChatListPage({super.key});

  @override
  ConsumerState<ChatListPage> createState() => _ChatListPageState();
}

class _ChatListPageState extends ConsumerState<ChatListPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final TextEditingController _searchController = TextEditingController();

  final List<String> _tabs = [
    'همه',
    'گروه دوره',
    'اساتید',
    'پشتیبانی',
    'دستیار هوش مصنوعی',
  ];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: _tabs.length, vsync: this);
    Future.microtask(() {
      ref.read(chatProvider.notifier).loadRooms();
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final chatState = ref.watch(chatProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final allRooms =
        chatState.rooms.isNotEmpty ? chatState.rooms : _getDefaultMockRooms();

    return Template(
      pageTitle: 'گفتگو و پشتیبانی',
      showBackButton: false,
      child: Scaffold(
        backgroundColor:
            isDark ? JahatColors.backgroundDark : JahatColors.background,
        appBar: PreferredSize(
          preferredSize: const Size.fromHeight(106),
          child: Column(
            children: [
              // Search Input
              Padding(
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: TextField(
                  controller: _searchController,
                  decoration: InputDecoration(
                    hintText: 'جستجو در پیام‌ها و دوره‌ها...',
                    prefixIcon: const Icon(Icons.search_rounded),
                    contentPadding:
                        const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    filled: true,
                    fillColor: isDark ? JahatColors.cardDark : Colors.white,
                  ),
                ),
              ),

              // Filter Tabs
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
                tabs: _tabs.map((t) => Tab(text: t)).toList(),
              ),
            ],
          ),
        ),
        body: TabBarView(
          controller: _tabController,
          children: [
            _buildRoomsList(allRooms, isDark),
            _buildRoomsList(
                allRooms.where((r) => r.type == ChatRoomType.group).toList(),
                isDark),
            _buildRoomsList(
                allRooms.where((r) => r.type == ChatRoomType.direct).toList(),
                isDark),
            _buildRoomsList(
                allRooms.where((r) => r.type == ChatRoomType.support).toList(),
                isDark),
            _buildRoomsList(
                allRooms.where((r) => r.id.contains('ai')).toList(), isDark),
          ],
        ),
      ),
    );
  }

  Widget _buildRoomsList(List<ChatRoom> rooms, bool isDark) {
    if (rooms.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: const [
            Icon(Icons.chat_bubble_outline_rounded,
                size: 56, color: JahatColors.mutedForeground),
            SizedBox(height: 12),
            Text(
              'گفتگویی در این بخش یافت نشد',
              style: TextStyle(
                  fontFamily: 'IRANSans', color: JahatColors.mutedForeground),
            ),
          ],
        ),
      );
    }

    return ListView.separated(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.symmetric(vertical: 8),
      itemCount: rooms.length,
      separatorBuilder: (_, __) => Divider(
        color: isDark ? JahatColors.borderDark : JahatColors.border,
        height: 1,
        indent: 72,
      ),
      itemBuilder: (context, index) {
        final room = rooms[index];
        return _buildRoomTile(room, isDark);
      },
    );
  }

  Widget _buildRoomTile(ChatRoom room, bool isDark) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => context.push('/chat/${room.id}'),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              // Avatar with Online indicator
              Stack(
                children: [
                  CircleAvatar(
                    radius: 26,
                    backgroundColor:
                        _getAvatarColor(room.type).withValues(alpha: 0.15),
                    child: Icon(
                      _getRoomIcon(room.type),
                      color: _getAvatarColor(room.type),
                      size: 26,
                    ),
                  ),
                  if (room.isOnline)
                    Positioned(
                      bottom: 0,
                      right: 0,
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
                        Expanded(
                          child: Text(
                            room.lastMessage?.content ??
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
                        if (room.unreadCount > 0)
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 7, vertical: 2),
                            decoration: BoxDecoration(
                              color: JahatColors.primary,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              '${room.unreadCount}',
                              style: const TextStyle(
                                fontFamily: 'IRANSans',
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                color: Colors.white,
                              ),
                            ),
                          ),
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
    return '$h:$m';
  }

  List<ChatRoom> _getDefaultMockRooms() {
    return [
      ChatRoom(
        id: 'room_group_math',
        title: 'گروه کلاسی ریاضی پایه دهم',
        subtitle: 'استاد حسینی: تکالیف فصل اول در رودمپ قرار گرفت.',
        type: ChatRoomType.group,
        unreadCount: 3,
        isOnline: true,
        updatedAt: DateTime.now().subtract(const Duration(minutes: 15)),
      ),
      ChatRoom(
        id: 'room_support',
        title: 'پشتیبانی فنی و آموزشی جهت',
        subtitle: 'کارشناس: سلام، سوال شما بررسی شد.',
        type: ChatRoomType.support,
        unreadCount: 1,
        isOnline: true,
        updatedAt: DateTime.now().subtract(const Duration(hours: 1)),
      ),
      ChatRoom(
        id: 'room_tutor_direct',
        title: 'استاد احمدی (مدرس فیزیک)',
        subtitle: 'درود، راه حل تمرین شماره ۴ ارسال شد.',
        type: ChatRoomType.direct,
        unreadCount: 0,
        isOnline: false,
        updatedAt: DateTime.now().subtract(const Duration(hours: 4)),
      ),
      ChatRoom(
        id: 'room_ai_assistant',
        title: 'دستیار هوشمند جهت‌یار AI',
        subtitle: 'هر سوالی درباره دروس و کارنامه داری بپرس!',
        type: ChatRoomType.direct,
        unreadCount: 0,
        isOnline: true,
        updatedAt: DateTime.now().subtract(const Duration(days: 1)),
      ),
      ChatRoom(
        id: 'room_channel_announcements',
        title: 'کانال اطلاعیه‌های موسسه جهت',
        subtitle: 'برنامه آزمون‌های جامع پایان ماه اعلام شد.',
        type: ChatRoomType.channel,
        unreadCount: 0,
        isOnline: false,
        updatedAt: DateTime.now().subtract(const Duration(days: 2)),
      ),
    ];
  }
}
