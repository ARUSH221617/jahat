import 'dart:ui' show PointerDeviceKind;

import 'package:flutter/services.dart' show HapticFeedback;
import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/chat/chat_contact_model.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:jahat/provider/theme_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/chat_realtime_service.dart';
import 'package:jahat/utils/bidi.dart';
import 'package:jahat/widgets/atoms/jahat_badge.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/gamification/arcade_surface.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/template.dart';

class ChatScrollBehavior extends MaterialScrollBehavior {
  @override
  Set<PointerDeviceKind> get dragDevices => {
    PointerDeviceKind.touch,
    PointerDeviceKind.mouse,
    PointerDeviceKind.stylus,
    PointerDeviceKind.trackpad,
  };
}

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
  bool _showArchived = false;
  bool _isArchiveRevealed = false;
  double _archivePullDistance = 0.0;
  bool _archivePullReady = false;
  static const double _archiveRevealThreshold = 84.0;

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
      ref.read(chatProvider.notifier).initContactsOnFirstOpen();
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
    final q = _searchQuery.toLowerCase();
    return rooms.where((r) {
      final titleMatch = r.title.toLowerCase().contains(q);
      final subMatch = r.subtitle?.toLowerCase().contains(q) ?? false;
      final msgMatch =
          r.lastMessage?.content.toLowerCase().contains(q) ?? false;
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
    final connState = ref.watch(chatConnectionStateProvider).value;
    final isOffline =
        connState != null &&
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
            backgroundColor: ArcadeTokens.canvasBase(JahatMood.study, isDark),
            body: Stack(
              children: [
                Positioned.fill(
                  child: JahatMoodBackdrop(
                    mood: JahatMood.study,
                    isDark: isDark,
                  ),
                ),
                Column(
                  children: [
                    // Realtime Connection Offline Banner
                    if (isOffline)
                      Container(
                        width: double.infinity,
                        color: Colors.amber.shade800,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 4,
                        ),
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

                    // Tactile Search Input with Three-Dot Menu
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
                      child: Row(
                        children: [
                          Expanded(
                            child: Container(
                              padding: const EdgeInsets.only(bottom: 2.5),
                              decoration: BoxDecoration(
                                color: ArcadeTokens.cardLip(isDark),
                                borderRadius: BorderRadius.circular(16),
                              ),
                              child: TextField(
                                controller: _searchController,
                                decoration: InputDecoration(
                                  hintText: 'جستجو در پیام‌ها و دوره‌ها...',
                                  prefixIcon: const Icon(Icons.search_rounded),
                                  contentPadding: const EdgeInsets.symmetric(
                                    horizontal: 14,
                                    vertical: 10,
                                  ),
                                  filled: true,
                                  fillColor: isDark
                                      ? JahatColors.cardDark
                                      : Colors.white,
                                  border: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(16),
                                    borderSide: BorderSide(
                                      color: ArcadeTokens.cardBorder(isDark),
                                      width: 2,
                                    ),
                                  ),
                                  enabledBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(16),
                                    borderSide: BorderSide(
                                      color: ArcadeTokens.cardBorder(isDark),
                                      width: 2,
                                    ),
                                  ),
                                  focusedBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(16),
                                    borderSide: const BorderSide(
                                      color: JahatColors.primary,
                                      width: 2,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.only(bottom: 2.5),
                            decoration: BoxDecoration(
                              color: ArcadeTokens.cardLip(isDark),
                              borderRadius: BorderRadius.circular(14),
                            ),
                            child: Container(
                              decoration: BoxDecoration(
                                color: isDark
                                    ? JahatColors.cardDark
                                    : Colors.white,
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(
                                  color: ArcadeTokens.cardBorder(isDark),
                                  width: 2,
                                ),
                              ),
                              child: _buildThreeDotMenu(
                                context,
                                isAdmin,
                                isDark,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),

                    // Category Filter Tabs
                    TabBar(
                      controller: _tabController,
                      isScrollable: true,
                      labelStyle: const TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                      ),
                      unselectedLabelStyle: const TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 13,
                      ),
                      labelColor: JahatColors.primary,
                      unselectedLabelColor: JahatColors.mutedForeground,
                      indicatorColor: JahatColors.primary,
                      indicatorWeight: 3,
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
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildThreeDotMenu(BuildContext context, bool isAdmin, bool isDark) {
    return Builder(
      builder: (buttonContext) => IconButton(
        key: const Key('chat_three_dot_menu'),
        icon: const Icon(Icons.more_vert_rounded),
        tooltip: 'منوی گفتگو',
        onPressed: () => _showThreeDotMenu(buttonContext, isAdmin, isDark),
      ),
    );
  }

  Future<void> _showThreeDotMenu(
    BuildContext buttonContext,
    bool isAdmin,
    bool isDark,
  ) async {
    final renderBox = buttonContext.findRenderObject() as RenderBox?;
    final overlay =
        Overlay.of(buttonContext).context.findRenderObject() as RenderBox?;
    if (renderBox == null || overlay == null) return;

    final buttonOffset = renderBox.localToGlobal(
      Offset.zero,
      ancestor: overlay,
    );
    final buttonRect = buttonOffset & renderBox.size;
    final screenSize = overlay.size;

    const menuWidth = 232.0;
    const horizontalMargin = 12.0;
    final maxWidth = (screenSize.width - horizontalMargin * 2).clamp(
      180.0,
      menuWidth,
    );
    final left = buttonRect.left.clamp(
      horizontalMargin,
      (screenSize.width - maxWidth - horizontalMargin).clamp(
        horizontalMargin,
        double.infinity,
      ),
    );
    final top = buttonRect.bottom + 8.0;

    final selected = await Navigator.of(buttonContext).push<String>(
      PageRouteBuilder<String>(
        opaque: false,
        barrierDismissible: true,
        barrierColor: Colors.transparent,
        barrierLabel: 'بستن منوی گفتگو',
        transitionDuration: const Duration(milliseconds: 160),
        reverseTransitionDuration: const Duration(milliseconds: 120),
        pageBuilder: (routeCtx, animation, _) {
          final curvedAnimation = CurvedAnimation(
            parent: animation,
            curve: Curves.easeOutCubic,
            reverseCurve: Curves.easeInCubic,
          );

          return Stack(
            children: [
              Positioned(
                left: left,
                top: top,
                width: maxWidth,
                child: FadeTransition(
                  opacity: curvedAnimation,
                  child: ScaleTransition(
                    scale: Tween<double>(
                      begin: 0.94,
                      end: 1.0,
                    ).animate(curvedAnimation),
                    alignment: Alignment.topLeft,
                    child: Directionality(
                      textDirection: TextDirection.rtl,
                      child: Consumer(
                        builder: (ctx, menuRef, _) {
                          final themeMode = menuRef.watch(themeProvider);
                          final isDarkMode = themeMode == ThemeMode.dark;
                          final borderColor = ArcadeTokens.cardBorder(
                            isDarkMode,
                          );
                          final lipColor = ArcadeTokens.cardLip(isDarkMode);
                          final surfaceColor = isDarkMode
                              ? JahatColors.cardDark
                              : JahatColors.card;
                          final dividerColor = borderColor.withValues(
                            alpha: isDarkMode ? 0.65 : 0.7,
                          );
                          final textColor = isDarkMode
                              ? JahatColors.foregroundDark
                              : JahatColors.foreground;
                          final disabledTextColor = isDarkMode
                              ? JahatColors.mutedForegroundDark
                              : JahatColors.mutedForeground;

                          Widget buildMenuItem({
                            required Key key,
                            required IconData icon,
                            required String label,
                            String? subtitle,
                            bool enabled = true,
                            Widget? trailing,
                            VoidCallback? onTap,
                          }) {
                            return Material(
                              color: Colors.transparent,
                              child: InkWell(
                                key: key,
                                onTap: enabled ? onTap : null,
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 14,
                                    vertical: 11,
                                  ),
                                  child: Row(
                                    children: [
                                      Icon(
                                        icon,
                                        size: 20,
                                        color: enabled
                                            ? JahatColors.primary
                                            : disabledTextColor,
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Text(
                                              label,
                                              style: TextStyle(
                                                fontFamily: 'IRANYekan',
                                                fontSize: 13.5,
                                                fontWeight: FontWeight.w600,
                                                color: enabled
                                                    ? textColor
                                                    : disabledTextColor,
                                              ),
                                            ),
                                            if (subtitle != null) ...[
                                              const SizedBox(height: 2),
                                              Text(
                                                subtitle,
                                                style: TextStyle(
                                                  fontFamily: 'IRANYekan',
                                                  fontSize: 10.5,
                                                  color: disabledTextColor,
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                      ),
                                      if (trailing != null) ...[
                                        const SizedBox(width: 8),
                                        trailing,
                                      ],
                                    ],
                                  ),
                                ),
                              ),
                            );
                          }

                          return Container(
                            padding: const EdgeInsets.only(bottom: 3),
                            decoration: BoxDecoration(
                              color: lipColor,
                              borderRadius: BorderRadius.circular(16),
                            ),
                            child: Container(
                              decoration: BoxDecoration(
                                color: surfaceColor,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: borderColor,
                                  width: 2,
                                ),
                              ),
                              clipBehavior: Clip.antiAlias,
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  buildMenuItem(
                                    key: const Key('chat_menu_new_group'),
                                    icon: Icons.group_add_rounded,
                                    label: 'گروه جدید',
                                    subtitle: isAdmin
                                        ? null
                                        : 'محدود برای کاربران عادی',
                                    enabled: isAdmin,
                                    onTap: () =>
                                        Navigator.of(routeCtx).pop('new_group'),
                                  ),
                                  if (isAdmin) ...[
                                    Divider(
                                      height: 1,
                                      thickness: 1,
                                      indent: 14,
                                      endIndent: 14,
                                      color: dividerColor,
                                    ),
                                    buildMenuItem(
                                      key: const Key('chat_menu_new_channel'),
                                      icon: Icons.campaign_rounded,
                                      label: 'کانال جدید',
                                      onTap: () =>
                                          Navigator.of(routeCtx)
                                              .pop('new_channel'),
                                    ),
                                  ],
                                  Divider(
                                    height: 1,
                                    thickness: 1,
                                    indent: 14,
                                    endIndent: 14,
                                    color: dividerColor,
                                  ),
                                  buildMenuItem(
                                    key: const Key('chat_menu_contacts'),
                                    icon: Icons.contacts_rounded,
                                    label: 'مخاطبین',
                                    onTap: () =>
                                        Navigator.of(routeCtx).pop('contacts'),
                                  ),
                                  Divider(
                                    height: 1,
                                    thickness: 1,
                                    indent: 14,
                                    endIndent: 14,
                                    color: dividerColor,
                                  ),
                                  buildMenuItem(
                                    key: const Key('chat_menu_settings'),
                                    icon: Icons.settings_rounded,
                                    label: 'تنظیمات گفتگو',
                                    onTap: () =>
                                        Navigator.of(routeCtx)
                                            .pop('chat_settings'),
                                  ),
                                  Divider(
                                    height: 1,
                                    thickness: 1.5,
                                    color: dividerColor,
                                  ),
                                  buildMenuItem(
                                    key: const Key('chat_menu_night_mode'),
                                    icon: isDarkMode
                                        ? Icons.dark_mode_rounded
                                        : Icons.light_mode_rounded,
                                    label: 'حالت تاریک',
                                    trailing: SizedBox(
                                      height: 28,
                                      child: Switch(
                                        value: isDarkMode,
                                        materialTapTargetSize:
                                            MaterialTapTargetSize.shrinkWrap,
                                        onChanged: (value) {
                                          menuRef
                                              .read(themeProvider.notifier)
                                              .toggleTheme(value);
                                        },
                                      ),
                                    ),
                                    onTap: () {
                                      menuRef
                                          .read(themeProvider.notifier)
                                          .toggleTheme(!isDarkMode);
                                    },
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );

    if (!mounted || selected == null) return;
    switch (selected) {
      case 'new_group':
        if (isAdmin) {
          _showNewChatDialog(isAdmin: isAdmin, initialType: ChatRoomType.group);
        }
        break;
      case 'new_channel':
        if (isAdmin) {
          _showNewChatDialog(
            isAdmin: isAdmin,
            initialType: ChatRoomType.channel,
          );
        }
        break;
      case 'contacts':
        _showContactsSheet();
        break;
      case 'chat_settings':
        await context.push('/setting/chat');
        break;
    }
  }

  void _showContactsSheet() {
    final searchCtrl = TextEditingController();
    String contactQuery = '';

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) {
        return StatefulBuilder(
          builder: (sheetCtx, setSheetState) {
            return Consumer(
              builder: (ctx, sheetRef, _) {
                final chatState = sheetRef.watch(chatProvider);
                final isDark = Theme.of(ctx).brightness == Brightness.dark;
                final List<ChatContact> allContacts = chatState.contacts;
                final filteredContacts = contactQuery.isEmpty
                    ? allContacts
                    : allContacts.where((c) {
                        final q = contactQuery.toLowerCase();
                        return c.displayName.toLowerCase().contains(q) ||
                            c.mobile.contains(q) ||
                            (c.deviceName?.toLowerCase().contains(q) ?? false);
                      }).toList();

                return Directionality(
                  textDirection: TextDirection.rtl,
                  child: Material(
                    color: isDark ? JahatColors.cardDark : Colors.white,
                    borderRadius: const BorderRadius.vertical(
                      top: Radius.circular(20),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Container(
                      constraints: BoxConstraints(
                        maxHeight: MediaQuery.of(ctx).size.height * 0.78,
                      ),
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Center(
                            child: Container(
                              width: 40,
                              height: 4,
                              decoration: BoxDecoration(
                                color: JahatColors.mutedForeground.withValues(
                                  alpha: 0.4,
                                ),
                                borderRadius: BorderRadius.circular(4),
                              ),
                            ),
                          ),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              const Icon(
                                Icons.contacts_rounded,
                                color: JahatColors.primary,
                              ),
                              const SizedBox(width: 8),
                              const Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'مخاطبین',
                                      style: TextStyle(
                                        fontFamily: 'IRANYekan',
                                        fontSize: 16,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                    Text(
                                      'مخاطبین عضو در جهت (بر اساس شماره موبایل)',
                                      style: TextStyle(
                                        fontFamily: 'IRANYekan',
                                        fontSize: 11,
                                        color: JahatColors.mutedForeground,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              TextButton.icon(
                                onPressed: chatState.isSyncingContacts
                                    ? null
                                    : () async {
                                        await sheetRef
                                            .read(chatProvider.notifier)
                                            .syncContactsFromDevice(
                                              requestPermission: true,
                                            );
                                      },
                                icon: chatState.isSyncingContacts
                                    ? const SizedBox(
                                        width: 14,
                                        height: 14,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                        ),
                                      )
                                    : const Icon(Icons.sync_rounded, size: 18),
                                label: Text(
                                  chatState.isSyncingContacts
                                      ? 'در حال بررسی...'
                                      : 'همگام‌سازی',
                                  style: const TextStyle(
                                    fontFamily: 'IRANYekan',
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: searchCtrl,
                            onChanged: (val) {
                              setSheetState(() {
                                contactQuery = val.trim();
                              });
                            },
                            decoration: InputDecoration(
                              hintText: 'جستجوی نام یا شماره موبایل...',
                              prefixIcon: const Icon(Icons.search_rounded),
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 8,
                              ),
                              filled: true,
                              fillColor: isDark
                                  ? JahatColors.backgroundDark
                                  : JahatColors.background,
                            ),
                          ),
                          const SizedBox(height: 12),
                          Flexible(
                            child:
                                chatState.isSyncingContacts &&
                                    filteredContacts.isEmpty
                                ? const Padding(
                                    padding: EdgeInsets.symmetric(vertical: 32),
                                    child: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        SizedBox(
                                          width: 28,
                                          height: 28,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2.5,
                                            color: JahatColors.primary,
                                          ),
                                        ),
                                        SizedBox(height: 12),
                                        Text(
                                          'در حال بارگذاری مخاطبین...',
                                          style: TextStyle(
                                            fontFamily: 'IRANYekan',
                                            fontSize: 13,
                                            color: JahatColors.mutedForeground,
                                          ),
                                        ),
                                      ],
                                    ),
                                  )
                                : filteredContacts.isEmpty
                                ? Padding(
                                    padding: const EdgeInsets.symmetric(
                                      vertical: 32,
                                    ),
                                    child: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(
                                          Icons.person_search_rounded,
                                          size: 48,
                                          color: JahatColors.mutedForeground
                                              .withValues(alpha: 0.6),
                                        ),
                                        const SizedBox(height: 12),
                                        Text(
                                          allContacts.isEmpty
                                              ? 'هنوز مخاطب عضو در جهت یافت نشده است'
                                              : 'مخاطبی با این مشخصات یافت نشد',
                                          style: const TextStyle(
                                            fontFamily: 'IRANYekan',
                                            fontSize: 13,
                                            color: JahatColors.mutedForeground,
                                          ),
                                        ),
                                      ],
                                    ),
                                  )
                                : ListView.separated(
                                    shrinkWrap: true,
                                    itemCount: filteredContacts.length,
                                    separatorBuilder: (_, _) =>
                                        const Divider(height: 1),
                                    itemBuilder: (ctx, idx) {
                                      final contact = filteredContacts[idx];
                                      return ListTile(
                                        leading: CircleAvatar(
                                          backgroundColor: JahatColors.primary
                                              .withValues(alpha: 0.15),
                                          child: Text(
                                            contact.displayName.isNotEmpty
                                                ? contact.displayName[0]
                                                : 'م',
                                            style: const TextStyle(
                                              fontFamily: 'IRANYekan',
                                              fontWeight: FontWeight.bold,
                                              color: JahatColors.primary,
                                            ),
                                          ),
                                        ),
                                        title: Text(
                                          contact.displayName,
                                          style: const TextStyle(
                                            fontFamily: 'IRANYekan',
                                            fontWeight: FontWeight.bold,
                                            fontSize: 13.5,
                                          ),
                                        ),
                                        subtitle: Text(
                                          contact.mobile,
                                          textDirection: TextDirection.ltr,
                                          textAlign: TextAlign.right,
                                          style: const TextStyle(
                                            fontFamily: 'IRANSans',
                                            fontSize: 12,
                                            color: JahatColors.mutedForeground,
                                          ),
                                        ),
                                        trailing: const Icon(
                                          Icons.chat_bubble_outline_rounded,
                                          size: 18,
                                          color: JahatColors.primary,
                                        ),
                                        onTap: () async {
                                          Navigator.pop(sheetCtx);
                                          final room = await ref
                                              .read(chatProvider.notifier)
                                              .createRoom(
                                                title: contact.displayName,
                                                type: ChatRoomType.direct.name
                                                    .toUpperCase(),
                                                subtitle: contact.mobile,
                                                avatarUrl: contact.avatarUrl,
                                                targetMobile: contact.mobile,
                                                targetUserId: contact.userId,
                                              );
                                          if (room != null && mounted) {
                                            await ref
                                                .read(chatProvider.notifier)
                                                .selectRoom(room.id);
                                            if (!mounted) return;
                                            await context.push(
                                              '/chat/${room.id}',
                                            );
                                          }
                                        },
                                      );
                                    },
                                  ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            );
          },
        );
      },
    );
  }

  void _showNewChatDialog({
    required bool isAdmin,
    ChatRoomType initialType = ChatRoomType.direct,
  }) {
    final titleController = TextEditingController();
    final subtitleController = TextEditingController();
    final phoneController = TextEditingController();
    ChatRoomType selectedType = isAdmin ? initialType : ChatRoomType.direct;
    bool isSearchingUser = false;
    String? searchError;
    Map<String, dynamic>? foundUser;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final isDirect = selectedType == ChatRoomType.direct;

          Future<void> doSearchUser(String phone) async {
            final trimmed = phone.trim();
            if (trimmed.isEmpty) return;
            setDialogState(() {
              isSearchingUser = true;
              searchError = null;
            });
            try {
              final user = await ref
                  .read(chatProvider.notifier)
                  .lookupUserByPhone(trimmed);
              setDialogState(() {
                isSearchingUser = false;
                if (user != null) {
                  foundUser = user;
                  searchError = null;
                  if (titleController.text.trim().isEmpty) {
                    titleController.text =
                        user['name']?.toString() ??
                        'گفتگو با ${user['mobile']}';
                  }
                  if (subtitleController.text.trim().isEmpty &&
                      user['mobile'] != null) {
                    subtitleController.text = user['mobile'].toString();
                  }
                } else {
                  foundUser = null;
                  searchError = 'کاربری با این شماره در سامانه یافت نشد';
                }
              });
            } catch (e) {
              setDialogState(() {
                isSearchingUser = false;
                searchError = 'خطا در جستجوی شماره تلفن';
              });
            }
          }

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
                  if (isAdmin) ...[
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
                    const SizedBox(height: 16),
                  ],
                  if (isDirect) ...[
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: phoneController,
                            keyboardType: TextInputType.phone,
                            textDirection: TextDirection.ltr,
                            textAlign: TextAlign.left,
                            decoration: InputDecoration(
                              labelText: 'شماره تلفن مخاطب',
                              hintText: '09123456789',
                              prefixIcon: const Icon(Icons.phone_rounded),
                              suffixIcon: isSearchingUser
                                  ? const Padding(
                                      padding: EdgeInsets.all(12),
                                      child: SizedBox(
                                        width: 16,
                                        height: 16,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                        ),
                                      ),
                                    )
                                  : IconButton(
                                      icon: const Icon(Icons.search_rounded),
                                      tooltip: 'یافتن کاربر',
                                      onPressed: () =>
                                          doSearchUser(phoneController.text),
                                    ),
                            ),
                            onSubmitted: doSearchUser,
                          ),
                        ),
                      ],
                    ),
                    if (searchError != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        searchError!,
                        style: const TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 11.5,
                          color: Colors.redAccent,
                        ),
                      ),
                    ],
                    if (foundUser != null) ...[
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: Colors.green.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                            color: Colors.green.withValues(alpha: 0.3),
                          ),
                        ),
                        child: Row(
                          children: [
                            CircleAvatar(
                              radius: 18,
                              backgroundColor: JahatColors.primary.withValues(
                                alpha: 0.2,
                              ),
                              child: const Icon(
                                Icons.person,
                                size: 20,
                                color: JahatColors.primary,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    foundUser!['name']?.toString() ??
                                        'کاربر جهت',
                                    style: const TextStyle(
                                      fontFamily: 'IRANSans',
                                      fontSize: 13,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                  Text(
                                    foundUser!['mobile']?.toString() ?? '',
                                    style: const TextStyle(
                                      fontFamily: 'IRANSans',
                                      fontSize: 11,
                                      color: JahatColors.mutedForeground,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const Icon(
                              Icons.check_circle_rounded,
                              color: Colors.green,
                              size: 20,
                            ),
                          ],
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                  ],
                  TextField(
                    controller: titleController,
                    decoration: InputDecoration(
                      labelText: isDirect
                          ? 'نام مخاطب یا عنوان گفتگو'
                          : 'عنوان گفتگو',
                      hintText: isDirect
                          ? 'مثلاً: گفتگو با علی رضایی'
                          : 'مثلاً: گروه درسی اکسل یا کانال اطلاعیه',
                    ),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: subtitleController,
                    decoration: InputDecoration(
                      labelText: 'توضیحات یا یادداشت (اختیاری)',
                      hintText: isDirect
                          ? 'مثلاً: مشاوره درسی یا همکلاسی'
                          : 'مثلاً: اطلاعیه‌های کلاسی',
                    ),
                  ),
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
                  final targetType = isAdmin
                      ? selectedType
                      : ChatRoomType.direct;
                  final rawTitle = titleController.text.trim();
                  final title = rawTitle.isNotEmpty
                      ? rawTitle
                      : (foundUser != null
                            ? (foundUser!['name'] ?? 'گفتگوی خصوصی')
                            : (phoneController.text.trim().isNotEmpty
                                  ? 'گفتگو با ${phoneController.text.trim()}'
                                  : 'گفتگوی جدید'));

                  final subtitle = subtitleController.text.trim().isNotEmpty
                      ? subtitleController.text.trim()
                      : foundUser?['mobile']?.toString();

                  final targetMobile = phoneController.text.trim().isNotEmpty
                      ? phoneController.text.trim()
                      : foundUser?['mobile']?.toString();

                  final targetUserId = foundUser?['id']?.toString();
                  final avatarUrl = foundUser?['avatarUrl']?.toString();

                  Navigator.pop(ctx);
                  final newRoom = await ref
                      .read(chatProvider.notifier)
                      .createRoom(
                        title: title.toString(),
                        type: targetType.name.toUpperCase(),
                        subtitle: subtitle,
                        avatarUrl: avatarUrl,
                        targetMobile: targetMobile,
                        targetUserId: targetUserId,
                      );
                  if (!mounted) return;
                  if (newRoom != null) {
                    await context.push('/chat/${newRoom.id}');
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
                child: Text(isDirect ? 'شروع گفتگو' : 'ایجاد گفتگو'),
              ),
            ],
          );
        },
      ),
    ).then((_) {
      titleController.dispose();
      subtitleController.dispose();
      phoneController.dispose();
    });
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
                  !(r.subtitle?.contains('هوش') ?? false) &&
                  !(r.subtitle?.contains('مربی') ?? false),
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
    final isLoading =
        chatState.isRoomsLoading ||
        (chatState.isLoading && !chatState.isMessagesLoading);

    final activeRooms = rooms
        .where((r) => !chatState.isRoomArchived(r.id))
        .toList();
    final archivedRooms = rooms
        .where((r) => chatState.isRoomArchived(r.id))
        .toList();
    final displayRooms = _showArchived ? archivedRooms : activeRooms;
    final canPullToRevealArchive =
        !_showArchived && !_isArchiveRevealed && archivedRooms.isNotEmpty;
    final showArchiveBanner =
        !_showArchived && _isArchiveRevealed && archivedRooms.isNotEmpty;
    final archivedUnreadCount = archivedRooms.fold<int>(
      0,
      (sum, r) => sum + r.unreadCount,
    );

    return ScrollConfiguration(
      behavior: ChatScrollBehavior(),
      child: NotificationListener<ScrollNotification>(
        onNotification: (notification) {
          if (!canPullToRevealArchive || notification.depth != 0) {
            return false;
          }
          if (notification is ScrollUpdateNotification) {
            if (notification.dragDetails != null) {
              final distance = notification.metrics.pixels < 0
                  ? -notification.metrics.pixels
                  : 0.0;
              final ready = distance >= _archiveRevealThreshold;
              if (ready && !_archivePullReady) {
                HapticFeedback.lightImpact();
              }
              final clamped = distance.clamp(
                0.0,
                _archiveRevealThreshold * 1.4,
              );
              if (clamped != _archivePullDistance ||
                  ready != _archivePullReady) {
                setState(() {
                  _archivePullDistance = clamped;
                  _archivePullReady = ready;
                });
              }
            } else {
              // Finger lifted during bounce
              if (_archivePullReady) {
                setState(() {
                  _isArchiveRevealed = true;
                  _archivePullReady = false;
                  _archivePullDistance = 0.0;
                });
              } else if (_archivePullDistance > 0.0) {
                setState(() {
                  _archivePullDistance = 0.0;
                });
              }
            }
          } else if (notification is ScrollEndNotification) {
            if (_archivePullReady) {
              setState(() {
                _isArchiveRevealed = true;
                _archivePullReady = false;
                _archivePullDistance = 0.0;
              });
            } else if (_archivePullDistance > 0.0) {
              setState(() {
                _archivePullDistance = 0.0;
              });
            }
          }
          return false;
        },
        child: RefreshIndicator(
          triggerMode: RefreshIndicatorTriggerMode.anywhere,
          notificationPredicate: (notification) =>
              !canPullToRevealArchive && notification.depth == 0,
          onRefresh: () async {
            await ref.read(chatProvider.notifier).loadRooms();
          },
          child: isLoading && rooms.isEmpty
              ? _buildRoomsLoadingState(isDark)
              : Column(
                  children: [
                    if (canPullToRevealArchive)
                      _buildPullToRevealArchiveHint(isDark),
                    Expanded(
                      child: displayRooms.isEmpty && !showArchiveBanner
                          ? ListView(
                              key: const Key('chat_rooms_empty_state'),
                              physics: const AlwaysScrollableScrollPhysics(
                                parent: BouncingScrollPhysics(),
                              ),
                              padding: const EdgeInsets.only(
                                top: 8,
                                bottom: 100,
                              ),
                              children: [
                                if (_showArchived)
                                  _buildArchivedViewHeader(isDark),
                                SizedBox(
                                  height:
                                      MediaQuery.of(context).size.height * 0.2,
                                ),
                                EmptyState(
                                  title: _showArchived
                                      ? 'گفتگوی آرشیو شده‌ای وجود ندارد'
                                      : 'گفتگویی در این بخش یافت نشد',
                                  icon: _showArchived
                                      ? Icons.archive_outlined
                                      : Icons.chat_bubble_outline_rounded,
                                ),
                              ],
                            )
                          : ListView.separated(
                              physics: const AlwaysScrollableScrollPhysics(
                                parent: BouncingScrollPhysics(),
                              ),
                              padding: const EdgeInsets.fromLTRB(
                                12,
                                10,
                                12,
                                100,
                              ),
                              itemCount:
                                  displayRooms.length +
                                  (_showArchived || showArchiveBanner ? 1 : 0),
                              separatorBuilder: (_, _) =>
                                  const SizedBox(height: 8),
                              itemBuilder: (context, index) {
                                if (_showArchived && index == 0) {
                                  return _buildArchivedViewHeader(isDark);
                                }
                                if (showArchiveBanner && index == 0) {
                                  return TweenAnimationBuilder<double>(
                                    duration: const Duration(milliseconds: 260),
                                    curve: Curves.easeOutCubic,
                                    tween: Tween(begin: 0.0, end: 1.0),
                                    builder: (context, value, child) {
                                      return Opacity(
                                        opacity: value,
                                        child: Transform.translate(
                                          offset: Offset(0, -14 * (1 - value)),
                                          child: child,
                                        ),
                                      );
                                    },
                                    child: _buildArchivedFolderTile(
                                      archivedRooms.length,
                                      archivedUnreadCount,
                                      isDark,
                                    ),
                                  );
                                }
                                final roomIndex =
                                    (_showArchived || showArchiveBanner)
                                    ? index - 1
                                    : index;
                                final room = displayRooms[roomIndex];
                                final isTyping =
                                    chatState
                                        .typingUsers[room.id]
                                        ?.isNotEmpty ??
                                    false;
                                return Container(
                                  padding: const EdgeInsets.only(bottom: 2.5),
                                  decoration: BoxDecoration(
                                    color: ArcadeTokens.cardLip(isDark),
                                    borderRadius: BorderRadius.circular(16),
                                  ),
                                  child: Container(
                                    decoration: BoxDecoration(
                                      color: isDark
                                          ? JahatColors.cardDark
                                          : JahatColors.card,
                                      borderRadius: BorderRadius.circular(16),
                                      border: Border.all(
                                        color: ArcadeTokens.cardBorder(isDark),
                                        width: 2,
                                      ),
                                    ),
                                    clipBehavior: Clip.antiAlias,
                                    child: _buildRoomTile(
                                      room,
                                      isTyping,
                                      isDark,
                                      chatState,
                                    ),
                                  ),
                                );
                              },
                            ),
                    ),
                  ],
                ),
        ),
      ),
    );
  }

  Widget _buildPullToRevealArchiveHint(bool isDark) {
    final progress = (_archivePullDistance / _archiveRevealThreshold).clamp(
      0.0,
      1.0,
    );
    final isReady = _archivePullReady;
    final accentColor = isReady
        ? Colors.amber.shade700
        : (isDark
              ? JahatColors.mutedForegroundDark
              : JahatColors.mutedForeground);

    const double maxHintHeight = 62.0;

    return ClipRect(
      child: AnimatedContainer(
        duration: _archivePullDistance > 0
            ? Duration.zero
            : const Duration(milliseconds: 180),
        curve: Curves.easeOutCubic,
        height: progress * maxHintHeight,
        alignment: Alignment.center,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: OverflowBox(
          minHeight: 0,
          maxHeight: maxHintHeight,
          alignment: Alignment.bottomCenter,
          child: Opacity(
            opacity: (progress * 1.15).clamp(0.0, 1.0),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: isReady
                    ? Colors.amber.shade700.withValues(alpha: 0.14)
                    : (isDark
                          ? JahatColors.cardDark.withValues(alpha: 0.8)
                          : JahatColors.card.withValues(alpha: 0.9)),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: isReady
                      ? Colors.amber.shade700.withValues(alpha: 0.5)
                      : ArcadeTokens.cardBorder(isDark),
                  width: 1.5,
                ),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Transform.scale(
                        scale: 0.8 + (0.3 * progress),
                        child: Transform.rotate(
                          angle: isReady ? 0.0 : (1 - progress) * -0.25,
                          child: Icon(
                            isReady
                                ? Icons.archive_rounded
                                : Icons.arrow_downward_rounded,
                            size: 18,
                            color: accentColor,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Flexible(
                        child: Text(
                          isReady
                              ? 'رها کنید تا آرشیو نمایش داده شود'
                              : 'برای نمایش آرشیو پایین بکشید',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 12,
                            fontWeight: isReady
                                ? FontWeight.bold
                                : FontWeight.w500,
                            color: accentColor,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  SizedBox(
                    width: 96,
                    height: 3,
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(2),
                      child: LinearProgressIndicator(
                        value: progress,
                        backgroundColor: accentColor.withValues(alpha: 0.18),
                        valueColor: AlwaysStoppedAnimation<Color>(accentColor),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildArchivedViewHeader(bool isDark) {
    return Container(
      padding: const EdgeInsets.only(bottom: 2.5),
      decoration: BoxDecoration(
        color: ArcadeTokens.cardLip(isDark),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Container(
        decoration: BoxDecoration(
          color: isDark ? JahatColors.cardDark : JahatColors.card,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: ArcadeTokens.cardBorder(isDark), width: 2),
        ),
        clipBehavior: Clip.antiAlias,
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: () => setState(() {
              _showArchived = false;
              _isArchiveRevealed = false;
            }),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Row(
                children: [
                  const Icon(
                    Icons.arrow_forward_rounded,
                    size: 20,
                    color: JahatColors.primary,
                  ),
                  const SizedBox(width: 10),
                  const Expanded(
                    child: Text(
                      'گفتگوهای آرشیو شده',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 13.5,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                  Text(
                    'بازگشت',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 12,
                      color: isDark
                          ? JahatColors.mutedForegroundDark
                          : JahatColors.mutedForeground,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildArchivedFolderTile(int count, int unreadCount, bool isDark) {
    return Container(
      padding: const EdgeInsets.only(bottom: 2.5),
      decoration: BoxDecoration(
        color: ArcadeTokens.cardLip(isDark),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Container(
        decoration: BoxDecoration(
          color: isDark ? JahatColors.cardDark : JahatColors.card,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: ArcadeTokens.cardBorder(isDark), width: 2),
        ),
        clipBehavior: Clip.antiAlias,
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            key: const Key('chat_archived_folder_tile'),
            onTap: () => setState(() => _showArchived = true),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 22,
                    backgroundColor: Colors.amber.shade700.withValues(
                      alpha: 0.14,
                    ),
                    child: Icon(
                      Icons.archive_rounded,
                      color: Colors.amber.shade700,
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'گفتگوهای آرشیو شده',
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 14,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '$count گفتگوی آرشیو شده',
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
                  if (unreadCount > 0) ...[
                    JahatBadge(count: unreadCount),
                    const SizedBox(width: 6),
                  ],
                  const Icon(
                    Icons.chevron_left_rounded,
                    color: JahatColors.mutedForeground,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildRoomsLoadingState(bool isDark) {
    return ListView(
      key: const Key('chat_rooms_loading_state'),
      physics: const AlwaysScrollableScrollPhysics(
        parent: BouncingScrollPhysics(),
      ),
      padding: const EdgeInsets.only(top: 8, bottom: 100),
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: JahatColors.primary,
                ),
              ),
              const SizedBox(width: 10),
              Text(
                'در حال بارگذاری گفتگوها...',
                style: TextStyle(
                  fontFamily: 'IRANSans',
                  fontSize: 12,
                  color: isDark
                      ? JahatColors.mutedForegroundDark
                      : JahatColors.mutedForeground,
                ),
              ),
            ],
          ),
        ),
        for (int i = 0; i < 6; i++) ...[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Row(
              children: [
                const JahatSkeleton.circle(size: 52),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          JahatSkeleton(
                            width: i.isEven ? 130 : 100,
                            height: 14,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          JahatSkeleton(
                            width: 36,
                            height: 11,
                            borderRadius: BorderRadius.circular(4),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      JahatSkeleton(
                        width: i.isEven ? 200 : 160,
                        height: 12,
                        borderRadius: BorderRadius.circular(6),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (i < 5)
            Divider(
              color: isDark ? JahatColors.borderDark : JahatColors.border,
              height: 1,
              indent: 74,
            ),
        ],
      ],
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
    final isArchived = chatState.isRoomArchived(room.id);
    final archiveColor = Colors.amber.shade700;

    final isPrivateChat =
        room.type == ChatRoomType.direct &&
        !room.id.contains('ai') &&
        !room.title.contains('هوش') &&
        !room.title.contains('AI') &&
        !room.title.contains('جهت‌یار') &&
        !room.title.contains('هد‌هد') &&
        !(room.subtitle?.contains('هوش') ?? false);

    final showOnlineDot = isPrivateChat && room.isOnline;

    return Dismissible(
      key: ValueKey('room_tile_${room.id}'),
      direction: DismissDirection.horizontal,
      dismissThresholds: const {
        DismissDirection.startToEnd: 0.25,
        DismissDirection.endToStart: 0.25,
      },
      confirmDismiss: (direction) async {
        // Under RTL:
        // - startToEnd is swiping RIGHT -> LEFT (reveals right-side background): Archive / Unarchive
        // - endToStart is swiping LEFT -> RIGHT (reveals left-side secondaryBackground): Mark as read
        if (direction == DismissDirection.startToEnd) {
          final notifier = ref.read(chatProvider.notifier);
          if (isArchived) {
            await notifier.unarchiveRoom(room.id);
            if (!mounted) return false;
            final remainingArchived = ref
                .read(chatProvider)
                .archivedRoomIds
                .isNotEmpty;
            if (!remainingArchived && _showArchived) {
              setState(() => _showArchived = false);
            }
            ScaffoldMessenger.of(context)
              ..hideCurrentSnackBar()
              ..showSnackBar(
                SnackBar(
                  content: const Text(
                    'گفتگو از آرشیو خارج شد',
                    style: TextStyle(fontFamily: 'IRANSans'),
                  ),
                  action: SnackBarAction(
                    label: 'لغو',
                    onPressed: () {
                      notifier.archiveRoom(room.id);
                    },
                  ),
                ),
              );
          } else {
            await notifier.archiveRoom(room.id);
            if (!mounted) return false;
            ScaffoldMessenger.of(context)
              ..hideCurrentSnackBar()
              ..showSnackBar(
                SnackBar(
                  content: const Text(
                    'گفتگو به آرشیو منتقل شد',
                    style: TextStyle(fontFamily: 'IRANSans'),
                  ),
                  action: SnackBarAction(
                    label: 'لغو',
                    onPressed: () {
                      notifier.unarchiveRoom(room.id);
                    },
                  ),
                ),
              );
          }
          return false;
        }

        // Swipe right: mark unread messages as read
        final hadUnread = room.unreadCount > 0;
        await ref.read(chatProvider.notifier).markRoomAsRead(room.id);
        if (!mounted) return false;
        if (hadUnread) {
          ScaffoldMessenger.of(context)
            ..hideCurrentSnackBar()
            ..showSnackBar(
              const SnackBar(
                content: Text(
                  'پیام‌ها خوانده شدند',
                  style: TextStyle(fontFamily: 'IRANSans'),
                ),
                duration: Duration(seconds: 2),
              ),
            );
        }
        return false;
      },
      background: Container(
        color: archiveColor.withValues(alpha: 0.14),
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.symmetric(horizontal: 20),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              isArchived ? Icons.unarchive_rounded : Icons.archive_rounded,
              color: archiveColor,
            ),
            const SizedBox(width: 8),
            Text(
              isArchived ? 'خروج از آرشیو' : 'آرشیو',
              style: TextStyle(
                fontFamily: 'IRANSans',
                fontSize: 13,
                fontWeight: FontWeight.bold,
                color: archiveColor,
              ),
            ),
          ],
        ),
      ),
      secondaryBackground: Container(
        color: JahatColors.primary.withValues(alpha: 0.12),
        alignment: Alignment.centerLeft,
        padding: const EdgeInsets.symmetric(horizontal: 20),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'خوانده شد',
              style: TextStyle(
                fontFamily: 'IRANSans',
                fontSize: 13,
                fontWeight: FontWeight.bold,
                color: JahatColors.primary,
              ),
            ),
            const SizedBox(width: 8),
            Icon(Icons.mark_chat_read_rounded, color: JahatColors.primary),
          ],
        ),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () => context.push('/chat/${room.id}'),
          onLongPress: () => _showRoomContextActions(room, isMuted),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Row(
              children: [
                // Avatar with Online Indicator (only for private chat where recipient is online)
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
                    if (showOnlineDot)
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
                            _formatTime(
                              room.lastMessage?.createdAt ?? room.updatedAt,
                            ),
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
      ),
    );
  }

  void _showRoomContextActions(ChatRoom room, bool isMuted) {
    final isArchived = ref.read(chatProvider).isRoomArchived(room.id);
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
                  isArchived ? Icons.unarchive_rounded : Icons.archive_rounded,
                  color: Colors.amber.shade700,
                ),
                title: Text(
                  isArchived ? 'خروج از آرشیو' : 'آرشیو کردن گفتگو',
                  style: const TextStyle(fontFamily: 'IRANSans'),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  ref.read(chatProvider.notifier).toggleArchiveRoom(room.id);
                  if (isArchived &&
                      ref.read(chatProvider).archivedRoomIds.isEmpty &&
                      _showArchived) {
                    setState(() => _showArchived = false);
                  }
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
                  style: TextStyle(fontFamily: 'IRANSans', color: Colors.red),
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
