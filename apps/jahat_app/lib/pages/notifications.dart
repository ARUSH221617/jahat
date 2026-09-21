import 'package:jahat/models/notification.dart' as model;
import 'package:jahat/services/api.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/widgets/template.dart';
import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme.dart' as theme_provider;
import 'package:jahat/utils/notification_date_formatter.dart';

/// A provider for the notification state.
final notificationProvider =
    StateNotifierProvider<NotificationNotifier, NotificationState>(
  (ref) => NotificationNotifier(ref),
);

/// The state of the notification page.
class NotificationState {
  /// Whether the notifications are being loaded.
  final bool isLoading;

  /// The list of notifications.
  final List<model.Notification> notifications;

  /// An error message, if any.
  final String? error;

  /// Creates a [NotificationState].
  const NotificationState({
    this.isLoading = false,
    this.notifications = const [],
    this.error,
  });

  /// Creates a copy of the [NotificationState] with the given fields replaced with the new values.
  NotificationState copyWith({
    bool? isLoading,
    List<model.Notification>? notifications,
    String? error,
  }) {
    return NotificationState(
      isLoading: isLoading ?? this.isLoading,
      notifications: notifications ?? this.notifications,
      error: error ?? this.error,
    );
  }
}

/// A notifier for the notification state.
class NotificationNotifier extends StateNotifier<NotificationState> {
  final Ref _ref;

  /// Creates a [NotificationNotifier].
  NotificationNotifier(this._ref) : super(const NotificationState());

  /// Fetches the notifications for the authenticated user.
  Future<void> fetchNotifications() async {
    try {
      state = state.copyWith(isLoading: true, error: null);

      final api = _ref.read(apiServiceProvider);
      final response = await api.getNotifications();

      final List<dynamic> responseList = response;
      final notifications = responseList
          .map((item) =>
              model.Notification.fromJson(item as Map<String, dynamic>))
          .toList();

      state = state.copyWith(notifications: notifications, isLoading: false);
    } catch (e) {
      state = state.copyWith(error: e.toString(), isLoading: false);
    }
  }

  /// Marks a notification as read.
  Future<void> markAsRead(dynamic notificationId) async {
    try {
      final api = _ref.read(apiServiceProvider);
      await api.markNotificationAsRead(notificationId);

      // Update local state after successful API call
      final updatedNotifications = state.notifications.map((notification) {
        if (notification.id == notificationId) {
          return notification.copyWith(isRead: true);
        }
        return notification;
      }).toList();

      state = state.copyWith(notifications: updatedNotifications);
    } catch (e) {
      AppLogger.log.e('Failed to mark notification as read: $e');
      // Optionally show an error message to the user
      rethrow;
    }
  }

  /// Marks all notifications as read.
  Future<void> markAllAsRead() async {
    try {
      final api = _ref.read(apiServiceProvider);
      await api.markAllNotificationsAsRead();

      // Update local state after successful API call
      final updatedNotifications = state.notifications.map((notification) {
        return notification.copyWith(isRead: true);
      }).toList();

      state = state.copyWith(notifications: updatedNotifications);
    } catch (e) {
      AppLogger.log.e('Failed to mark all notifications as read: $e');
      // Optionally show an error message to the user
      rethrow;
    }
  }
}

/// A page that displays the user's notifications.
class NotificationsPage extends ConsumerStatefulWidget {
  /// Creates a [NotificationsPage].
  const NotificationsPage({super.key});

  @override
  ConsumerState<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends ConsumerState<NotificationsPage>
    with SingleTickerProviderStateMixin {
  late AnimationController _animationController;
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 600),
      vsync: this,
    )..forward();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(notificationProvider.notifier).fetchNotifications();
    });
  }

  @override
  void dispose() {
    _animationController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final notificationState = ref.watch(notificationProvider);
    final size = MediaQuery.of(context).size;
    final isDesktop = size.width > 900;

    return Template(
      pageTitle: 'اعلان‌ها',
      showBackButton: true,
      showNotificationButton: false,
      child: Scaffold(
        backgroundColor: Theme.of(context).colorScheme.surface,
        body: notificationState.isLoading &&
                notificationState.notifications.isEmpty
            ? const Center(child: CircularProgressIndicator())
            : Padding(
                padding: EdgeInsets.symmetric(
                  horizontal: isDesktop ? 24 : 16,
                  vertical: 16,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildHeader(context, notificationState),
                    const SizedBox(height: 24),
                    if (notificationState.error != null)
                      _buildErrorView(context, notificationState.error!)
                    else if (notificationState.notifications.isEmpty)
                      _buildEmptyView(context)
                    else
                      Expanded(
                        child: ListView.builder(
                          controller: _scrollController,
                          itemCount: notificationState.notifications.length,
                          itemBuilder: (context, index) {
                            final notification =
                                notificationState.notifications[index];
                            return FadeTransition(
                              opacity: _animationController,
                              child: SlideTransition(
                                position: Tween<Offset>(
                                  begin: const Offset(0, 0.1),
                                  end: Offset.zero,
                                ).animate(
                                  CurvedAnimation(
                                    parent: _animationController,
                                    curve: Interval(
                                      (1 /
                                              notificationState
                                                  .notifications.length) *
                                          index,
                                      1.0,
                                      curve: Curves.easeOutCubic,
                                    ),
                                  ),
                                ),
                                child: _NotificationItem(
                                  notification: notification,
                                  onMarkAsRead: () {
                                    ref
                                        .read(notificationProvider.notifier)
                                        .markAsRead(notification.id);
                                  },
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

  Widget _buildHeader(BuildContext context, NotificationState state) {
    final unreadCount = state.notifications.where((n) => !n.isRead).length;
    final size = MediaQuery.of(context).size;
    final isMobile = size.width < 600;

    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'اعلان‌ها',
                style: isMobile
                    ? Theme.of(context)
                        .textTheme
                        .headlineSmall!
                        .copyWith(fontFamily: 'IRANYekan')
                    : Theme.of(context)
                        .textTheme
                        .headlineMedium!
                        .copyWith(fontFamily: 'IRANYekan'),
              ),
              const SizedBox(height: 4),
              Text(
                isMobile ? 'اعلان‌های شما' : 'همه اعلان‌های شما',
                style: isMobile
                    ? Theme.of(context)
                        .textTheme
                        .bodySmall!
                        .copyWith(fontFamily: 'IRANSans')
                    : Theme.of(context)
                        .textTheme
                        .bodyMedium!
                        .copyWith(fontFamily: 'IRANSans'),
              ),
            ],
          ),
        ),
        if (unreadCount > 0)
          TextButton(
            onPressed: () {
              ref.read(notificationProvider.notifier).markAllAsRead();
            },
            child: Text(
              isMobile ? 'خوانده شد' : 'علامت همه به عنوان خوانده شده',
              style: Theme.of(context).textTheme.labelLarge!.copyWith(
                    color: Theme.of(context).colorScheme.primary,
                    fontFamily: 'IRANSans',
                  ),
            ),
          ),
        const SizedBox(width: 8),
        Container(
          padding: EdgeInsets.symmetric(
            horizontal: isMobile ? 8 : 12,
            vertical: isMobile ? 4 : 6,
          ),
          decoration: BoxDecoration(
            color: unreadCount > 0
                ? Theme.of(context).colorScheme.primaryContainer
                : Theme.of(context).colorScheme.surfaceContainer,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Text(
            '$unreadCount',
            style: isMobile
                ? Theme.of(context).textTheme.bodySmall!.copyWith(
                      color: unreadCount > 0
                          ? Theme.of(context).colorScheme.primary
                          : Theme.of(context).colorScheme.onSurfaceVariant,
                    )
                : Theme.of(context).textTheme.bodyMedium!.copyWith(
                      color: unreadCount > 0
                          ? Theme.of(context).colorScheme.primary
                          : Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
          ),
        ),
      ],
    );
  }

  Widget _buildErrorView(BuildContext context, String error) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(
            Icons.error_outline,
            size: 64,
            color: Colors.red,
          ),
          const SizedBox(height: 16),
          Text(
            'خطا در بارگذاری اعلان‌ها',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 8),
          Text(
            error,
            style: Theme.of(context).textTheme.bodyMedium,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          FilledButton.icon(
            onPressed: () {
              ref.read(notificationProvider.notifier).fetchNotifications();
            },
            icon: const Icon(Icons.refresh),
            label: const Text('تلاش مجدد'),
            style: FilledButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.primary,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyView(BuildContext context) {
    return Expanded(
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.notifications_none_outlined,
              size: 80,
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
            const SizedBox(height: 24),
            Text(
              'هیچ اعلانی وجود ندارد',
              style: Theme.of(context)
                  .textTheme
                  .titleLarge!
                  .copyWith(fontFamily: 'IRANYekan'),
            ),
            const SizedBox(height: 8),
            Text(
              'اعلان‌های جدید شما در اینجا نمایش داده خواهند شد',
              style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                    fontFamily: 'IRANSans',
                  ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

/// A widget that displays a single notification.
class _NotificationItem extends StatelessWidget {
  /// The notification to display.
  final model.Notification notification;

  /// Called when the notification is marked as read.
  final VoidCallback? onMarkAsRead;

  /// Creates a [_NotificationItem].
  const _NotificationItem({
    required this.notification,
    this.onMarkAsRead,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colorScheme = theme.colorScheme;
    final textTheme = theme.textTheme;

    Color getNotificationColor() {
      switch (notification.type) {
        case 'info':
          return colorScheme.primary;
        case 'warning':
          return theme_provider.M3Theme.warning;
        case 'error':
          return colorScheme.error;
        case 'success':
          return colorScheme.primary;
        default:
          return colorScheme.primary;
      }
    }

    IconData getNotificationIcon() {
      switch (notification.type) {
        case 'info':
          return Icons.info_outlined;
        case 'warning':
          return Icons.warning_amber_outlined;
        case 'error':
          return Icons.error_outline;
        case 'success':
          return Icons.check_circle_outline;
        default:
          return Icons.notifications_outlined;
      }
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: notification.isRead
            ? colorScheme.surfaceContainer
            : getNotificationColor().withValues(alpha: 0.05),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: notification.isRead
              ? colorScheme.outlineVariant
              : getNotificationColor().withValues(alpha: 0.2),
          width: 1,
        ),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: notification.isRead ? null : onMarkAsRead,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                // Notification type indicator
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: getNotificationColor().withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Icon(
                    getNotificationIcon(),
                    color: getNotificationColor(),
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
                // Notification content
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              notification.title,
                              style: textTheme.bodyLarge!.copyWith(
                                fontWeight: notification.isRead
                                    ? FontWeight.w400
                                    : FontWeight.w600,
                                fontFamily: 'IRANSans',
                              ),
                            ),
                          ),
                          if (!notification.isRead)
                            Container(
                              width: 8,
                              height: 8,
                              margin: const EdgeInsets.only(left: 8),
                              decoration: BoxDecoration(
                                color: getNotificationColor(),
                                shape: BoxShape.circle,
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        notification.message,
                        style: textTheme.bodyMedium!.copyWith(
                          color: notification.isRead
                              ? colorScheme.onSurfaceVariant
                              : colorScheme.onSurface,
                          fontFamily: 'IRANSans',
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        NotificationDateFormatter.format(
                            notification.createdAt),
                        style: textTheme.labelSmall!.copyWith(
                          color: colorScheme.onSurfaceVariant,
                        ),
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
}
