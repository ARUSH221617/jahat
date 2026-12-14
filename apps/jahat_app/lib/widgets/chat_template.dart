import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:jahat/provider/user_provider.dart';

/// The mode of the chat.
enum ChatMode {
  /// The user is asking questions.
  ask,

  /// The user is in learning mode.
  learn,
}

/// A notifier for the chat mode.
class ChatModeNotifier extends Notifier<ChatMode> {
  @override
  ChatMode build() => ChatMode.ask;

  @override
  set state(ChatMode value) => super.state = value;
}

/// A provider for the chat mode.
final chatModeProvider = NotifierProvider<ChatModeNotifier, ChatMode>(
  ChatModeNotifier.new,
);

/// A notifier for the history menu state.
class HistoryMenuOpenNotifier extends Notifier<bool> {
  @override
  bool build() => false;

  @override
  set state(bool value) => super.state = value;
}

/// A provider for the history menu state.
final historyMenuOpenProvider = NotifierProvider<HistoryMenuOpenNotifier, bool>(
  HistoryMenuOpenNotifier.new,
);

/// A template for a chat screen.
class ChatTemplate extends ConsumerStatefulWidget {
  /// The child widget to display in the body of the template.
  final Widget child;

  /// A callback that is called when the new conversation button is tapped.
  final VoidCallback? onNewConversation;

  /// A callback that is called when the chat mode is changed.
  final Function(ChatMode)? onModeChanged;

  /// A list of chat history items to display in the history menu.
  final List<ChatHistoryItem> chatHistory;

  /// A callback that is called when a history item is selected.
  final Function(ChatHistoryItem)? onSelectHistory;

  /// A callback that is called when a history item is renamed.
  final Function(ChatHistoryItem, String title)? onRenameHistory;

  /// A callback that is called when a history item is deleted.
  final Function(ChatHistoryItem)? onDeleteHistory;

  /// Whether the history is loading.
  final bool isHistoryLoading;

  /// Whether more history is loading.
  final bool isHistoryLoadingMore;

  /// Whether more history is available.
  final bool hasMoreHistory;

  /// History loading error.
  final String? historyError;

  /// A callback to retry loading history.
  final VoidCallback? onRetryHistory;

  /// A callback to load more history.
  final VoidCallback? onLoadMoreHistory;

  /// Whether to show the back button.
  final bool showBackButton;

  /// Whether to show the new conversation button.
  final bool showNewConversationButton;

  /// Creates a [ChatTemplate].
  const ChatTemplate({
    super.key,
    required this.child,
    this.onNewConversation,
    this.onModeChanged,
    this.chatHistory = const [],
    this.onSelectHistory,
    this.onRenameHistory,
    this.onDeleteHistory,
    this.isHistoryLoading = false,
    this.isHistoryLoadingMore = false,
    this.hasMoreHistory = false,
    this.historyError,
    this.onRetryHistory,
    this.onLoadMoreHistory,
    this.showBackButton = true,
    this.showNewConversationButton = false,
  });

  @override
  ConsumerState<ChatTemplate> createState() => _ChatTemplateState();
}

class _ChatTemplateState extends ConsumerState<ChatTemplate>
    with TickerProviderStateMixin {
  AnimationController? _slideController;
  AnimationController? _fadeController;
  Animation<Offset>? _slideAnimation;
  Animation<double>? _fadeAnimation;
  final TextEditingController _searchController = TextEditingController();
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  // Gesture detection for swipe
  double _dragStartX = 0;
  bool _isDragging = false;
  bool _isInitialized = false;

  @override
  void initState() {
    super.initState();
    _initializeAnimations();
  }

  void _initializeAnimations() {
    _slideController = AnimationController(
      duration: const Duration(milliseconds: 300),
      vsync: this,
    );
    _fadeController = AnimationController(
      duration: const Duration(milliseconds: 200),
      vsync: this,
    );
    _slideAnimation =
        Tween<Offset>(begin: const Offset(1.0, 0.0), end: Offset.zero).animate(
          CurvedAnimation(
            parent: _slideController!,
            curve: Curves.easeOutCubic,
          ),
        );
    _fadeAnimation = Tween<double>(
      begin: 0.0,
      end: 1.0,
    ).animate(_fadeController!);
    // Set initialized flag
    setState(() {
      _isInitialized = true;
    });
  }

  @override
  void dispose() {
    _slideController?.dispose();
    _fadeController?.dispose();
    _searchController.dispose();
    super.dispose();
  }

  void _toggleHistoryMenu() {
    final isOpen = ref.read(historyMenuOpenProvider);
    if (isOpen) {
      _closeHistoryMenu();
    } else {
      _openHistoryMenu();
    }
  }

  void _openHistoryMenu() {
    if (!_isInitialized) return;
    ref.read(historyMenuOpenProvider.notifier).state = true;
    _slideController?.forward();
    _fadeController?.forward();
  }

  void _closeHistoryMenu() {
    if (!_isInitialized) return;
    _slideController?.reverse().then((_) {
      if (mounted) {
        ref.read(historyMenuOpenProvider.notifier).state = false;
      }
    });
    _fadeController?.reverse();
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;

    // Wait for initialization
    if (!_isInitialized || _slideAnimation == null || _fadeAnimation == null) {
      return Scaffold(
        backgroundColor: colorScheme.surface,
        body: Center(
          child: CircularProgressIndicator(
            valueColor: AlwaysStoppedAnimation<Color>(colorScheme.primary),
          ),
        ),
      );
    }
    final isHistoryOpen = ref.watch(historyMenuOpenProvider);
    final currentMode = ref.watch(chatModeProvider);
    final userProvider = ref.watch(userProviderNotifier);

    return Directionality(
      textDirection: TextDirection.rtl,
      child: GestureDetector(
        onHorizontalDragStart: (details) {
          _dragStartX = details.globalPosition.dx;
          _isDragging = true;
        },
        onHorizontalDragUpdate: (details) {
          if (_isDragging) {
            final currentX = details.globalPosition.dx;
            final diff = currentX - _dragStartX;
            // Swipe right to left to open (RTL)
            if (diff < -50 && !isHistoryOpen) {
              _openHistoryMenu();
              _isDragging = false;
            }
            // Swipe left to right to close (RTL)
            else if (diff > 50 && isHistoryOpen) {
              _closeHistoryMenu();
              _isDragging = false;
            }
          }
        },
        onHorizontalDragEnd: (_) {
          _isDragging = false;
        },
        child: Scaffold(
          key: _scaffoldKey,
          backgroundColor: colorScheme.surface,
          body: Stack(
            children: [
              // Main Content
              Column(
                children: [
                  // Header
                  _buildHeader(context, currentMode),
                  // Chat Content
                  Expanded(child: widget.child),
                ],
              ),
              // Overlay
              if (isHistoryOpen)
                AnimatedBuilder(
                  animation: _fadeAnimation!,
                  builder: (context, child) {
                    return GestureDetector(
                      onTap: _closeHistoryMenu,
                      child: Container(
                        color: Colors.black.withValues(
                          alpha: 0.5 * _fadeAnimation!.value,
                        ),
                      ),
                    );
                  },
                ),
              // History Menu
              if (isHistoryOpen)
                Positioned(
                  top: 0,
                  right: 0,
                  bottom: 0,
                  child: SlideTransition(
                    position: _slideAnimation!,
                    child: _buildHistoryMenu(context, userProvider),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(BuildContext context, ChatMode currentMode) {
    final colorScheme = Theme.of(context).colorScheme;
    return Container(
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainer,
        border: Border(
          bottom: BorderSide(color: colorScheme.outline, width: 1),
        ),
      ),
      child: SafeArea(
        child: Container(
          height: 60,
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Row(
            children: [
              // Menu Button
              IconButton(
                onPressed: () {
                  HapticFeedback.lightImpact();
                  _toggleHistoryMenu();
                },
                icon: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: colorScheme.surface,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(
                    Icons.menu_rounded,
                    size: 20,
                    color: colorScheme.onSurface,
                  ),
                ),
                tooltip: 'تاریخچه',
              ),
              // Spacer
              const Expanded(child: SizedBox()),
              // Mode Selector
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 2),
                decoration: BoxDecoration(
                  color: colorScheme.surface,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: colorScheme.outline, width: 1),
                ),
                child: Row(
                  children: [
                    _buildModeButton(
                      mode: ChatMode.ask,
                      currentMode: currentMode,
                      icon: Icons.question_answer_rounded,
                      label: 'پرسش',
                    ),
                    // const SizedBox(width: 4),
                    _buildModeButton(
                      mode: ChatMode.learn,
                      currentMode: currentMode,
                      icon: Icons.school_rounded,
                      label: 'یادگیری',
                    ),
                  ],
                ),
              ),
              // Spacer
              const Expanded(child: SizedBox()),
              // New Conversation Button
              if (widget.showNewConversationButton &&
                  widget.onNewConversation != null)
                IconButton(
                  onPressed: () {
                    HapticFeedback.lightImpact();
                    widget.onNewConversation?.call();
                  },
                  icon: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: colorScheme.primaryContainer,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Icon(
                      Icons.add_rounded,
                      size: 20,
                      color: colorScheme.primary,
                    ),
                  ),
                  tooltip: 'گفتگوی جدید',
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildModeButton({
    required ChatMode mode,
    required ChatMode currentMode,
    required IconData icon,
    required String label,
  }) {
    final colorScheme = Theme.of(context).colorScheme;
    final isSelected = currentMode == mode;
    return InkWell(
      onTap: () {
        HapticFeedback.lightImpact();
        // Update provider state to reflect current mode
        ref.read(chatModeProvider.notifier).state = mode;
        // Trigger navigation based on mode
        if (mode == ChatMode.ask) {
          GoRouter.of(context).go('/chat');
        } else {
          GoRouter.of(context).go('/chat/voice');
        }
        // Optional: Call onModeChanged callback if needed for other logic
        widget.onModeChanged?.call(mode);
      },
      borderRadius: BorderRadius.circular(8),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? colorScheme.primary : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          children: [
            Icon(
              icon,
              size: 18,
              color: isSelected
                  ? colorScheme.onPrimary
                  : colorScheme.onSurfaceVariant,
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 13,
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                color: isSelected
                    ? colorScheme.onPrimary
                    : colorScheme.onSurfaceVariant,
                fontFamily: 'IRANSans',
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHistoryMenu(BuildContext context, UserState userProvider) {
    final colorScheme = Theme.of(context).colorScheme;
    final size = MediaQuery.of(context).size;
    final menuWidth = size.width * 0.85;
    final userData = userProvider.userData;
    final userName = userData?.name ?? 'کاربر';

    return Container(
      width: menuWidth.clamp(280.0, 360.0),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainer,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.1),
            blurRadius: 10,
            offset: const Offset(-2, 0),
          ),
        ],
      ),
      child: Column(
        children: [
          // Header with Search
          Container(
            padding: const EdgeInsets.only(
              top: 40,
              left: 16,
              right: 16,
              bottom: 16,
            ),
            decoration: BoxDecoration(
              color: colorScheme.surface,
              border: Border(
                bottom: BorderSide(color: colorScheme.outline, width: 1),
              ),
            ),
            child: Column(
              children: [
                // Back Button
                Row(
                  children: [
                    // Back Button
                    IconButton(
                      onPressed: () {
                        HapticFeedback.lightImpact();
                        context.goNamed('dashboard');
                      },
                      icon: Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: colorScheme.surfaceContainer,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Icon(
                          Icons.home_rounded,
                          size: 20,
                          color: colorScheme.onSurface,
                        ),
                      ),
                      tooltip: 'داشبورد',
                    ),
                    const SizedBox(width: 8),
                    const Text(
                      'تاریخچه گفتگوها',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                // Search Bar
                Container(
                  decoration: BoxDecoration(
                    color: colorScheme.surfaceContainer,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: colorScheme.outline, width: 1),
                  ),
                  child: TextField(
                    controller: _searchController,
                    decoration: InputDecoration(
                      hintText: 'جستجو در گفتگوها...',
                      hintStyle: TextStyle(
                        color: colorScheme.onSurfaceVariant,
                        fontSize: 14,
                        fontFamily: 'IRANSans',
                      ),
                      prefixIcon: Icon(
                        Icons.search_rounded,
                        color: colorScheme.onSurfaceVariant,
                        size: 20,
                      ),
                      border: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 12,
                      ),
                    ),
                    style: const TextStyle(
                      fontSize: 14,
                      fontFamily: 'IRANSans',
                    ),
                  ),
                ),
              ],
            ),
          ),
          // History List
          Expanded(child: _buildHistoryBody(context)),
          // Bottom User Section
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: colorScheme.surface,
              border: Border(
                top: BorderSide(color: colorScheme.outline, width: 1),
              ),
            ),
            child: Row(
              children: [
                // User Avatar
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: colorScheme.tertiaryContainer, // Used tertiaryContainer for warning container look
                    shape: BoxShape.circle,
                  ),
                  child: Center(
                    child: Text(
                      userName.isNotEmpty ? userName[0].toUpperCase() : 'U',
                      style: TextStyle(
                        color: colorScheme
                            .tertiary, // Used tertiary for warning look
                        fontWeight: FontWeight.bold,
                        fontSize: 18,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                // User Name
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        userName,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          fontFamily: 'IRANYekan',
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(
                        userData?.mobile ?? '',
                        style: TextStyle(
                          fontSize: 12,
                          color: colorScheme.onSurfaceVariant,
                          fontFamily: 'IRANSans',
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                // Settings Button
                IconButton(
                  onPressed: () {
                    HapticFeedback.lightImpact();
                    _closeHistoryMenu();
                    GoRouter.of(context).push('/settings');
                  },
                  icon: Icon(
                    Icons.settings_outlined,
                    color: colorScheme.onSurfaceVariant,
                    size: 20,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHistoryBody(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    if (widget.historyError != null && widget.chatHistory.isEmpty) {
      return _buildHistoryError(context, widget.historyError!);
    }
    if (widget.isHistoryLoading && widget.chatHistory.isEmpty) {
      return Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(colorScheme.primary),
        ),
      );
    }
    if (!widget.isHistoryLoading && widget.chatHistory.isEmpty) {
      return _buildHistoryEmpty(context);
    }
    return Column(
      children: [
        if (widget.isHistoryLoading)
          LinearProgressIndicator(minHeight: 2, color: colorScheme.primary),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.symmetric(vertical: 8),
            itemCount: widget.chatHistory.length,
            itemBuilder: (context, index) {
              final item = widget.chatHistory[index];
              return _ChatHistoryItem(
                item: item,
                onSelect: widget.onSelectHistory == null
                    ? null
                    : () {
                        widget.onSelectHistory!(item);
                        _closeHistoryMenu();
                      },
                onRename: widget.onRenameHistory == null
                    ? null
                    : () => _showRenameDialog(context, item),
                onDelete: widget.onDeleteHistory == null
                    ? null
                    : () => _showDeleteDialog(context, item),
                onPin: null,
              );
            },
          ),
        ),
        if (widget.historyError != null && widget.chatHistory.isNotEmpty)
          Padding(
            padding: const EdgeInsets.all(12),
            child: _buildHistoryError(
              context,
              widget.historyError!,
              dense: true,
            ),
          ),
      ],
    );
  }

  Widget _buildHistoryEmpty(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(
          Icons.chat_bubble_outline,
          size: 36,
          color: colorScheme.onSurfaceVariant,
        ),
        const SizedBox(height: 10),
        Text(
          'هنوز گفتگویی ندارید',
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: colorScheme.onSurface,
            fontFamily: 'IRANSans',
          ),
        ),
        const SizedBox(height: 6),
        Text(
          'یک گفتگوی جدید بسازید تا اینجا نمایش داده شود',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 12,
            color: colorScheme.onSurfaceVariant,
            fontFamily: 'IRANSans',
          ),
        ),
      ],
    );
  }

  Widget _buildHistoryError(
    BuildContext context,
    String error, {
    bool dense = false,
  }) {
    final colorScheme = Theme.of(context).colorScheme;
    return Column(
      mainAxisAlignment: dense
          ? MainAxisAlignment.start
          : MainAxisAlignment.center,
      children: [
        Icon(
          Icons.cloud_off,
          size: dense ? 24 : 36,
          color: colorScheme.onSurfaceVariant,
        ),
        SizedBox(height: dense ? 6 : 12),
        Text(
          'خطا در بارگذاری گفتگوها',
          style: TextStyle(
            fontSize: dense ? 12 : 14,
            fontWeight: FontWeight.w600,
            color: colorScheme.onSurface,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          error,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: dense ? 10 : 12,
            color: colorScheme.onSurfaceVariant,
          ),
        ),
        if (widget.onRetryHistory != null) ...[
          const SizedBox(height: 8),
          OutlinedButton(
            onPressed: widget.onRetryHistory,
            child: const Text('تلاش مجدد'),
          ),
        ],
      ],
    );
  }

  void _showRenameDialog(BuildContext context, ChatHistoryItem item) {
    final controller = TextEditingController(text: item.title);
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text(
          'تغییر نام گفتگو',
          style: TextStyle(fontFamily: 'IRANYekan'),
        ),
        content: TextField(
          controller: controller,
          decoration: InputDecoration(
            hintText: 'نام جدید...',
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
          ),
          style: const TextStyle(fontFamily: 'IRANSans'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text(
              'انصراف',
              style: TextStyle(fontFamily: 'IRANSans'),
            ),
          ),
          FilledButton(
            onPressed: () {
              final title = controller.text.trim();
              if (title.isNotEmpty) {
                widget.onRenameHistory?.call(item, title);
              }
              Navigator.pop(context);
            },
            child: const Text(
              'ذخیره',
              style: TextStyle(fontFamily: 'IRANSans'),
            ),
          ),
        ],
      ),
    );
  }

  void _showDeleteDialog(BuildContext context, ChatHistoryItem item) {
    final colorScheme = Theme.of(context).colorScheme;
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text(
          'حذف گفتگو',
          style: TextStyle(fontFamily: 'IRANYekan'),
        ),
        content: Text(
          'آیا از حذف "${item.title}" اطمینان دارید؟',
          style: const TextStyle(fontFamily: 'IRANSans'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text(
              'انصراف',
              style: TextStyle(fontFamily: 'IRANSans'),
            ),
          ),
          FilledButton(
            onPressed: () {
              widget.onDeleteHistory?.call(item);
              Navigator.pop(context);
            },
            style: FilledButton.styleFrom(backgroundColor: colorScheme.error),
            child: const Text('حذف', style: TextStyle(fontFamily: 'IRANSans')),
          ),
        ],
      ),
    );
  }
}

/// A widget that displays a single item in the chat history.
class _ChatHistoryItem extends StatelessWidget {
  /// The chat history item to display.
  final ChatHistoryItem item;

  /// A callback that is called when the history item is tapped.
  final VoidCallback? onSelect;

  /// A callback that is called when the rename button is tapped.
  final VoidCallback? onRename;

  /// A callback that is called when the delete button is tapped.
  final VoidCallback? onDelete;

  /// A callback that is called when the pin button is tapped.
  final VoidCallback? onPin;

  /// Creates a [_ChatHistoryItem].
  const _ChatHistoryItem({
    required this.item,
    this.onSelect,
    this.onRename,
    this.onDelete,
    this.onPin,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      child: Material(
        color: item.isActive
            ? colorScheme.primaryContainer
            : Colors.transparent,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          onTap: () {
            HapticFeedback.lightImpact();
            onSelect?.call();
          },
          borderRadius: BorderRadius.circular(12),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                // Pin Icon
                if (item.isPinned)
                  Container(
                    margin: const EdgeInsets.only(left: 8),
                    child: Icon(
                      Icons.push_pin_rounded,
                      size: 16,
                      color: colorScheme.tertiary,
                    ),
                  ),
                // Content
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        item.title,
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: item.isActive
                              ? FontWeight.w600
                              : FontWeight.normal,
                          fontFamily: 'IRANSans',
                          color: colorScheme.onSurface, // Added explicit color
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        _formatTime(item.timestamp),
                        style: TextStyle(
                          fontSize: 11,
                          color: colorScheme.onSurfaceVariant,
                          fontFamily: 'IRANSans',
                        ),
                      ),
                    ],
                  ),
                ),
                // More Options
                if (onRename != null || onDelete != null || onPin != null)
                  PopupMenuButton<String>(
                    icon: Icon(
                      Icons.more_vert_rounded,
                      size: 18,
                      color: colorScheme.onSurfaceVariant,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    onSelected: (value) {
                      switch (value) {
                        case 'rename':
                          onRename?.call();
                          break;
                        case 'pin':
                          onPin?.call();
                          break;
                        case 'delete':
                          onDelete?.call();
                          break;
                      }
                    },
                    itemBuilder: (context) => [
                      if (onRename != null)
                        PopupMenuItem(
                          value: 'rename',
                          child: Row(
                            children: const [
                              Icon(Icons.edit_rounded, size: 18),
                              SizedBox(width: 8),
                              Text(
                                'تغییر نام',
                                style: TextStyle(fontFamily: 'IRANSans'),
                              ),
                            ],
                          ),
                        ),
                      if (onPin != null)
                        PopupMenuItem(
                          value: 'pin',
                          child: Row(
                            children: [
                              Icon(
                                item.isPinned
                                    ? Icons.push_pin_outlined
                                    : Icons.push_pin_rounded,
                                size: 18,
                              ),
                              const SizedBox(width: 8),
                              Text(
                                item.isPinned ? 'برداشتن پین' : 'پین کردن',
                                style: const TextStyle(fontFamily: 'IRANSans'),
                              ),
                            ],
                          ),
                        ),
                      if (onDelete != null)
                        PopupMenuItem(
                          value: 'delete',
                          child: Row(
                            children: [
                              Icon(
                                Icons.delete_rounded,
                                size: 18,
                                color: colorScheme.error,
                              ),
                              const SizedBox(width: 8),
                              Text(
                                'حذف',
                                style: TextStyle(
                                  fontFamily: 'IRANSans',
                                  color: colorScheme.error,
                                ),
                              ),
                            ],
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

  String _formatTime(DateTime timestamp) {
    final now = DateTime.now();
    final difference = now.difference(timestamp);
    if (difference.inMinutes < 1) {
      return 'همین الان';
    } else if (difference.inHours < 1) {
      return '${difference.inMinutes} دقیقه پیش';
    } else if (difference.inDays < 1) {
      return '${difference.inHours} ساعت پیش';
    } else if (difference.inDays < 7) {
      return '${difference.inDays} روز پیش';
    } else {
      return '${timestamp.day}/${timestamp.month}/${timestamp.year}';
    }
  }
}

/// A data model for a chat history item.
class ChatHistoryItem {
  /// The unique identifier of the chat history item.
  final String id;

  /// The title of the chat history item.
  final String title;

  /// The timestamp of the chat history item.
  final DateTime timestamp;

  /// Whether the chat history item is currently active.
  final bool isActive;

  /// Whether the chat history item is pinned.
  final bool isPinned;

  /// Creates a [ChatHistoryItem].
  ChatHistoryItem({
    required this.id,
    required this.title,
    required this.timestamp,
    this.isActive = false,
    this.isPinned = false,
  });
}
