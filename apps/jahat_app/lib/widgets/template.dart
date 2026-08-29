import 'dart:io';
import 'package:jahat/services/logger/logger.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/main.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:curved_navigation_bar/curved_navigation_bar.dart';
import 'package:jahat/config/navigation/navigation_items.dart';

// Constants for consistent styling
class _TemplateConstants {
  static const double appBarHeight = 70.0;
  static const double avatarRadius = 18.0;
  static const double navBarHeight = 65.0;
  static const Duration animationDuration = Duration(milliseconds: 300);
  static const Duration navAnimationDuration = Duration(milliseconds: 400);

  // Text constraints
  static const int maxNameLength = 15;
  static const double maxUserProfileWidth = 200.0;
  static const double minUserProfileWidth = 100.0;

  static const Color accentColor = Color(0xFF4361EE);
  static const Color dangerColor = Color(0xFFEF476F);
  static const Color primaryNavColorLight = Color(0xFF0A1034);

  // Shadows
  static final List<BoxShadow> appBarShadow = [
    BoxShadow(
      color: Colors.black.withValues(alpha: 0.08),
      blurRadius: 8,
      offset: const Offset(0, 2),
    ),
  ];
}

// Utility class for text processing
class _TextUtils {
  static String truncateText(String text, int maxLength) {
    if (text.length <= maxLength) return text;
    return '${text.substring(0, maxLength)}...';
  }

  static String getInitials(String name) {
    if (name.isEmpty) return 'ک';

    final words = name.trim().split(' ');
    if (words.length >= 2) {
      return '${words[0][0]}${words[1][0]}'.toUpperCase();
    }
    return name[0].toUpperCase();
  }

  static String formatMobileNumber(String? mobile) {
    if (mobile == null || mobile.isEmpty) return '';

    // Format as: ۰۹۱۲***۳۴۵۶
    if (mobile.length >= 11) {
      return '${mobile.substring(0, 4)}***${mobile.substring(7)}';
    }
    return mobile;
  }
}

/// A template for a screen that includes a custom app bar and bottom navigation bar.
class Template extends ConsumerStatefulWidget {
  /// The child widget to display in the body of the template.
  final Widget child;

  /// The title of the page.
  final String pageTitle;

  /// Whether to show the back button.
  final bool showBackButton;

  /// Whether to show the settings button.
  final bool showSettingsButton;

  /// Whether to show the notification button.
  final bool showNotificationButton;

  /// The background color of the template.
  final Color? backgroundColor;

  /// The primary background gradient color.
  final LinearGradient? primaryBgGColor;

  /// Creates a [Template].
  const Template({
    super.key,
    required this.child,
    required this.pageTitle,
    this.showBackButton = false,
    this.showSettingsButton = false,
    this.showNotificationButton = true,
    this.backgroundColor,
    this.primaryBgGColor,
  });

  @override
  ConsumerState<Template> createState() => _TemplateState();
}

class _TemplateState extends ConsumerState<Template>
    with TickerProviderStateMixin {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final GlobalKey<CurvedNavigationBarState> _bottomNavigationKey = GlobalKey();

  late AnimationController _templateFadeController;
  late Animation<double> _templateFadeAnimation;
  int _selectedIndex = 2;
  bool _isProfileExpanded = false;

  @override
  void initState() {
    super.initState();
    _initializeAnimations();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _syncBottomNavIndex();
    });
  }

  void _initializeAnimations() {
    _templateFadeController = AnimationController(
      duration: _TemplateConstants.animationDuration,
      vsync: this,
    );
    _templateFadeAnimation = CurvedAnimation(
      parent: _templateFadeController,
      curve: Curves.easeInOut,
    );
    _templateFadeController.forward();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _syncBottomNavIndex();
  }

  @override
  void dispose() {
    _templateFadeController.dispose();
    super.dispose();
  }

  void _syncBottomNavIndex() {
    if (!mounted) return;

    final Uri currentUri = GoRouter.of(
      context,
    ).routeInformationProvider.value.uri;
    final String currentPath = currentUri.path;
    final int newIndex = _mapRouteToIndex(currentPath);

    if (_selectedIndex != newIndex) {
      setState(() {
        _selectedIndex = newIndex;
      });
    }
  }

  int _mapRouteToIndex(String? route) {
    if (route == null) {
      return bottomNavigationItems
          .indexWhere((item) => item.routePath == '/apps')
          .clamp(0, bottomNavigationItems.length - 1);
    }

    // First check if current route is a direct child route
    for (int i = 0; i < bottomNavigationItems.length; i++) {
      final item = bottomNavigationItems[i];
      if (item.childRoutes.contains(route)) {
        return i;
      }
    }

    // Then check if route starts with any navigation item path
    final index = bottomNavigationItems.indexWhere(
      (item) => route.startsWith(item.routePath),
    );
    return index >= 0 ? index : _mapRouteToIndex(null);
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final isCompact = constraints.maxWidth < 400;
        final userState = ref.watch(userProviderNotifier);
        final colorScheme = Theme.of(context).colorScheme;

        final Widget menuWidget = _buildActionsSection(
          context,
          userState,
          isCompact,
        );
        final Widget logoWidget = _buildLeadingSection();

        return Scaffold(
          key: _scaffoldKey,
          backgroundColor: widget.primaryBgGColor != null
              ? null
              : (widget.backgroundColor ?? colorScheme.surface),
          extendBody: true,
          extendBodyBehindAppBar: false,
          appBar: PreferredSize(
            preferredSize: const Size.fromHeight(
              _TemplateConstants.appBarHeight,
            ),
            child: Container(
              decoration: BoxDecoration(
                color: Theme.of(context).brightness == Brightness.dark
                    ? colorScheme.surfaceContainer
                    : Colors.white,
                boxShadow: _TemplateConstants.appBarShadow,
              ),
              child: SafeArea(
                child: Container(
                  height: _TemplateConstants.appBarHeight,
                  padding: EdgeInsets.symmetric(horizontal: isCompact ? 8 : 16),
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      // Left menu (physically left)
                      Align(
                        alignment: Alignment.centerLeft,
                        child: Padding(
                          padding: EdgeInsets.only(right: isCompact ? 8 : 16),
                          child: menuWidget,
                        ),
                      ),

                      // Right logo (physically right)
                      Align(
                        alignment: Alignment.centerRight,
                        child: Padding(
                          padding: EdgeInsets.only(left: isCompact ? 8 : 16),
                          child: logoWidget,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          bottomNavigationBar: _buildModernBottomNav(context),
          body: Container(
            decoration: widget.primaryBgGColor != null
                ? BoxDecoration(gradient: widget.primaryBgGColor)
                : null,
            child: FadeTransition(
              opacity: _templateFadeAnimation,
              child: widget.child,
            ),
          ),
        );
      },
    );
  }

  Widget _buildLeadingSection() {
    final colorScheme = Theme.of(context).colorScheme;
    if (widget.showBackButton) {
      return IconButton(
        icon: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: colorScheme.surface,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(
            Icons.arrow_back_ios_new_rounded,
            size: 18,
            color: colorScheme.onSurface,
          ),
        ),
        tooltip: 'بازگشت',
        onPressed: () {
          HapticFeedback.lightImpact();
          final router = GoRouter.of(context);
          if (router.canPop()) {
            router.pop();
          } else {
            // Fallback strategy: if the router cannot pop (e.g., deep linking or page refresh),
            // navigate to the dashboard (home) to ensure the user is not stuck.
            router.goNamed("dashboard");
            AppLogger.log
                .d("Cannot pop further back, defaulting to dashboard.");
          }
        },
      );
    }

    return Hero(
      tag: 'app_logo',
      child: Container(
        width: 45,
        height: 45,
        // padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: colorScheme.surface,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Image.asset(
          'assets/images/logo.png',
          fit: BoxFit.contain,
          semanticLabel: 'لوگوی اپلیکیشن ALC',
        ),
      ),
    );
  }

  Widget _buildActionsSection(
    BuildContext context,
    UserState userState,
    bool isCompactMode,
  ) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: 4,
      children: [
        if (widget.showNotificationButton)
          IconButton(
            icon: const Icon(Icons.notifications_outlined),
            tooltip: 'اعلان‌ها',
            onPressed: () => _navigateToRoute('/notifications'),
          ),
        if (widget.showSettingsButton)
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            tooltip: 'تنظیمات',
            onPressed: () => _navigateToRoute('/settings'),
          ),
        _buildUserProfileMenu(context, userState, isCompactMode),
      ],
    );
  }

  Widget _buildUserProfileMenu(
    BuildContext context,
    UserState userState,
    bool isCompactMode,
  ) {
    final userData = userState.userData;
    final fullName = userData?.name ?? 'کاربر';
    final displayName = _TextUtils.truncateText(
      fullName,
      _TemplateConstants.maxNameLength,
    );
    final userMobile = userData?.mobile;
    final formattedMobile = _TextUtils.formatMobileNumber(userMobile);
    final userAvatar = userData?.avatar != null && userData!.avatar!.isNotEmpty
        ? userData.avatar
        : '';
    final colorScheme = Theme.of(context).colorScheme;

    return Tooltip(
      message:
          fullName.length > _TemplateConstants.maxNameLength ? fullName : '',
      child: PopupMenuButton<String>(
        position: PopupMenuPosition.under,
        offset: const Offset(0, 8),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        elevation: 8,
        onSelected: (value) => _handleMenuSelection(value),
        itemBuilder: (BuildContext context) => _buildMenuItems(fullName),
        child: AnimatedContainer(
          duration: _TemplateConstants.animationDuration,
          constraints: BoxConstraints(
            maxWidth: isCompactMode
                ? _TemplateConstants.minUserProfileWidth
                : _TemplateConstants.maxUserProfileWidth,
          ),
          padding: EdgeInsets.symmetric(
            horizontal: isCompactMode ? 8 : 12,
            vertical: 8,
          ),
          decoration: BoxDecoration(
            color: colorScheme.surface,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: _isProfileExpanded
                  ? _TemplateConstants.accentColor.withValues(alpha: 0.4)
                  : _TemplateConstants.accentColor.withValues(alpha: 0.2),
              width: 1.5,
            ),
          ),
          child: IntrinsicWidth(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                _buildUserAvatar(
                  userAvatar!,
                  userMobile,
                  _TextUtils.getInitials(fullName),
                ),
                if (!isCompactMode) ...[
                  const SizedBox(width: 10),
                  Flexible(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          displayName,
                          style: TextStyle(
                            color: colorScheme.onSurface,
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                          ),
                          overflow: TextOverflow.ellipsis,
                          maxLines: 1,
                        ),
                        if (userMobile != null && userMobile.isNotEmpty)
                          Directionality(
                            textDirection: TextDirection.ltr,
                            child: Text(
                              formattedMobile,
                              style: TextStyle(
                                color: colorScheme.onSurfaceVariant,
                                fontSize: 11,
                              ),
                              overflow: TextOverflow.ellipsis,
                              maxLines: 1,
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 4),
                ],
                Icon(
                  _isProfileExpanded
                      ? Icons.keyboard_arrow_up_rounded
                      : Icons.keyboard_arrow_down_rounded,
                  color: colorScheme.onSurfaceVariant,
                  size: 20,
                ),
              ],
            ),
          ),
        ),
        onOpened: () => setState(() => _isProfileExpanded = true),
        onCanceled: () => setState(() => _isProfileExpanded = false),
      ),
    );
  }

  Widget _buildUserAvatar(
    String avatarUrl,
    String? userMobile,
    String initials,
  ) {
    Widget fallbackAvatar = CircleAvatar(
      radius: _TemplateConstants.avatarRadius,
      backgroundColor: _TemplateConstants.accentColor.withValues(alpha: 0.1),
      child: Text(
        initials,
        style: TextStyle(
          color: _TemplateConstants.accentColor,
          fontSize: 14,
          fontWeight: FontWeight.bold,
        ),
      ),
    );

    if (avatarUrl.isEmpty || userMobile == null || userMobile.isEmpty) {
      return fallbackAvatar;
    }

    // Check if avatarUrl is a local file path (contains file:// or actual file path)
    if (avatarUrl.startsWith('/') || avatarUrl.contains('file://')) {
      // It's a local file path
      final String localPath = avatarUrl.startsWith('file://')
          ? avatarUrl.substring(7) // Remove 'file://' prefix
          : avatarUrl;

      return CircleAvatar(
        radius: _TemplateConstants.avatarRadius,
        backgroundImage: FileImage(File(localPath)),
      );
    } else {
      // It's a network URL, use CachedNetworkImage
      return CachedNetworkImage(
        imageUrl: avatarUrl,
        imageBuilder: (context, imageProvider) => CircleAvatar(
          radius: _TemplateConstants.avatarRadius,
          backgroundImage: imageProvider,
        ),
        placeholder: (context, url) => CircleAvatar(
          radius: _TemplateConstants.avatarRadius,
          backgroundColor: Theme.of(context).colorScheme.surface,
          child: const SizedBox(
            width: 16,
            height: 16,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              valueColor: AlwaysStoppedAnimation<Color>(
                _TemplateConstants.accentColor,
              ),
            ),
          ),
        ),
        errorWidget: (context, url, error) => fallbackAvatar,
      );
    }
  }

  List<PopupMenuEntry<String>> _buildMenuItems(String fullName) {
    final colorScheme = Theme.of(context).colorScheme;
    return [
      // User info header
      PopupMenuItem<String>(
        enabled: false,
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 8),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: colorScheme.onSurfaceVariant.withValues(alpha: 0.2),
              ),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                fullName,
                style: TextStyle(
                  color: colorScheme.onSurface,
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              const SizedBox(height: 4),
              Text(
                'حساب کاربری',
                style: TextStyle(
                  color: colorScheme.onSurfaceVariant,
                  fontSize: 11,
                ),
              ),
            ],
          ),
        ),
      ),
      const PopupMenuDivider(height: 1),
      _buildMenuItem(
        value: 'profile',
        icon: Icons.person_outline_rounded,
        label: 'اطلاعات من',
        color: _TemplateConstants.accentColor,
      ),
      _buildMenuItem(
        value: 'settings',
        icon: Icons.settings_outlined,
        label: 'تنظیمات',
        color: colorScheme.onSurfaceVariant,
      ),
      const PopupMenuDivider(height: 1),
      _buildMenuItem(
        value: 'logout',
        icon: Icons.logout_rounded,
        label: 'خروج',
        color: _TemplateConstants.dangerColor,
      ),
    ];
  }

  PopupMenuItem<String> _buildMenuItem({
    required String value,
    required IconData icon,
    required String label,
    required Color color,
  }) {
    final colorScheme = Theme.of(context).colorScheme;
    return PopupMenuItem<String>(
      value: value,
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(icon, size: 18, color: color),
          ),
          const SizedBox(width: 12),
          Text(
            label,
            style: TextStyle(
              color: colorScheme.onSurface,
              fontSize: 14,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _handleMenuSelection(String value) async {
    setState(() => _isProfileExpanded = false);
    HapticFeedback.lightImpact();

    switch (value) {
      case 'profile':
        _navigateToRoute('/profile');
        break;
      case 'settings':
        _navigateToRoute('/settings');
        break;
      case 'logout':
        await _handleLogout();
        break;
    }
  }

  void _navigateToRoute(String route) {
    final router = ref.read(routerProvider);
    router.go(route);
  }

  Future<void> _handleLogout() async {
    try {
      AppLogger.log.d('Logout initiated');
      await AuthService.deleteToken();
      ref.read(userProviderNotifier.notifier).clearUserData();
      AppLogger.log.d('Token deleted and user data cleared');

      final authNotifier = ref.read(authStateProvider.notifier);
      authNotifier.checkLoginStatus();

      final router = ref.read(routerProvider);
      router.go('/');
    } catch (e) {
      AppLogger.log.e('Logout error: $e');
    } finally {
      if (mounted) {}
    }
  }

  Widget _buildModernBottomNav(BuildContext context) {
    final router = GoRouter.of(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final navItems = bottomNavigationItems.map((item) {
      return Container(
        padding: const EdgeInsets.all(8),
        child: Icon(item.icon, color: Colors.white, size: 24),
      );
    }).toList();

    return Container(
      decoration: BoxDecoration(
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.1),
            blurRadius: 20,
            offset: const Offset(0, -5),
          ),
        ],
      ),
      child: CurvedNavigationBar(
        key: _bottomNavigationKey,
        items: navItems,
        index: _selectedIndex,
        onTap: (index) => _handleNavigation(index, router),
        color: isDark
            ? Colors.grey[850]!
            : _TemplateConstants.primaryNavColorLight,
        backgroundColor: Colors.transparent,
        buttonBackgroundColor: _TemplateConstants.accentColor,
        height: _TemplateConstants.navBarHeight,
        animationCurve: Curves.easeInOutCubic,
        animationDuration: _TemplateConstants.navAnimationDuration,
      ),
    );
  }

  void _handleNavigation(int index, GoRouter router) {
    HapticFeedback.lightImpact();

    if (index >= 0 && index < bottomNavigationItems.length) {
      final targetRoute = bottomNavigationItems[index].routePath;
      final Uri currentUri = router.routeInformationProvider.value.uri;

      if (currentUri.path != targetRoute) {
        setState(() => _selectedIndex = index);
        router.go(targetRoute);
      }
    }
  }
}
