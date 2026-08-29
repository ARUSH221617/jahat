import 'package:jahat/pages/agent/chat.dart';
import 'package:jahat/pages/agent/voice_chat.dart';
import 'package:jahat/pages/exams.dart';
import 'package:jahat/pages/exam/exam_page.dart';
import 'package:jahat/pages/learn/overview.dart';
import 'package:jahat/pages/notifications.dart';
import 'package:jahat/pages/reports.dart';
import 'package:jahat/pages/student/settings.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:jahat/pages/student/profile.dart';
import 'package:jahat/pages/welcome.dart';
import 'package:jahat/pages/login.dart';
import 'package:jahat/pages/dashboard.dart';

/// A global key for the root navigator.
final rootNavigatorKey = GlobalKey<NavigatorState>();

/// A helper function to build pages with a custom slide transition.
///
/// - [child]: The widget to be displayed as the page.
///
/// Returns a [CustomTransitionPage] with a slide transition from left to right.
CustomTransitionPage _buildPage(Widget child) {
  return CustomTransitionPage(
    child: child,
    transitionsBuilder: (context, animation, secondaryAnimation, child) {
      return SlideTransition(
        position: Tween<Offset>(
          begin: const Offset(-1.0, 0.0), // Slide from left (RTL)
          end: Offset.zero,
        ).animate(animation),
        child: child,
      );
    },
  );
}

/// A custom dialog widget to confirm if the user wants to exit the application.
class ExitConfirmationDialog extends StatefulWidget {
  /// Creates an [ExitConfirmationDialog].
  const ExitConfirmationDialog({super.key});

  @override
  State<ExitConfirmationDialog> createState() => _ExitConfirmationDialogState();
}

class _ExitConfirmationDialogState extends State<ExitConfirmationDialog>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _scaleAnimation;
  late Animation<double> _fadeAnimation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      duration: const Duration(milliseconds: 300),
      vsync: this,
    );
    _scaleAnimation = CurvedAnimation(
      parent: _controller,
      curve: Curves.elasticOut,
    );
    _fadeAnimation = CurvedAnimation(parent: _controller, curve: Curves.easeIn);
    _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return ScaleTransition(
      scale: _scaleAnimation,
      child: FadeTransition(
        opacity: _fadeAnimation,
        child: Dialog(
          elevation: 16,
          backgroundColor: Colors.transparent,
          child: Container(
            constraints: const BoxConstraints(maxWidth: 380),
            decoration: BoxDecoration(
              color: isDark ? Colors.grey[900] : Colors.white,
              borderRadius: BorderRadius.circular(28),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.1),
                  blurRadius: 20,
                  offset: const Offset(0, 10),
                ),
              ],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Icon and Title Section
                Container(
                  padding: const EdgeInsets.only(top: 32, bottom: 20),
                  child: Column(
                    children: [
                      // Animated Icon
                      TweenAnimationBuilder<double>(
                        tween: Tween(begin: 0, end: 1),
                        duration: const Duration(milliseconds: 600),
                        builder: (context, value, child) {
                          return Transform.scale(
                            scale: value,
                            child: Container(
                              width: 72,
                              height: 72,
                              decoration: BoxDecoration(
                                color: Colors.red.withValues(alpha: 0.1),
                                shape: BoxShape.circle,
                              ),
                              child: Icon(
                                Icons.logout_rounded,
                                size: 36,
                                color: Colors.red[400],
                              ),
                            ),
                          );
                        },
                      ),
                      const SizedBox(height: 20),
                      // Title
                      Text(
                        'خروج از برنامه',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.bold,
                          color: isDark ? Colors.white : Colors.grey[900],
                        ),
                      ),
                    ],
                  ),
                ),

                // Content
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  child: Text(
                    'آیا مطمئن هستید که می‌خواهید از برنامه خارج شوید؟',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 16,
                      height: 1.5,
                      color: isDark ? Colors.grey[400] : Colors.grey[600],
                    ),
                  ),
                ),

                const SizedBox(height: 32),

                // Action Buttons
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 20,
                    vertical: 20,
                  ),
                  child: Row(
                    children: [
                      // Stay Button
                      Expanded(
                        child: Material(
                          color: Colors.transparent,
                          child: InkWell(
                            onTap: () => Navigator.of(context).pop(false),
                            borderRadius: BorderRadius.circular(16),
                            child: Container(
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              decoration: BoxDecoration(
                                color:
                                    theme.primaryColor.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color:
                                      theme.primaryColor.withValues(alpha: 0.3),
                                  width: 1.5,
                                ),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(
                                    Icons.arrow_back_rounded,
                                    size: 20,
                                    color: theme.primaryColor,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    'ماندن',
                                    style: TextStyle(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w600,
                                      color: theme.primaryColor,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      // Exit Button
                      Expanded(
                        child: Material(
                          color: Colors.transparent,
                          child: InkWell(
                            onTap: () {
                              HapticFeedback.lightImpact();
                              Navigator.of(context).pop(true);
                            },
                            borderRadius: BorderRadius.circular(16),
                            child: Container(
                              padding: const EdgeInsets.symmetric(vertical: 14),
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  colors: [Colors.red[400]!, Colors.red[600]!],
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                ),
                                borderRadius: BorderRadius.circular(16),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.red.withValues(alpha: 0.3),
                                    blurRadius: 8,
                                    offset: const Offset(0, 4),
                                  ),
                                ],
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: const [
                                  Icon(
                                    Icons.exit_to_app_rounded,
                                    size: 20,
                                    color: Colors.white,
                                  ),
                                  SizedBox(width: 8),
                                  Text(
                                    'خروج',
                                    style: TextStyle(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w600,
                                      color: Colors.white,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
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

/// A stateful wrapper for the dashboard page to handle the back button press
/// and show an exit confirmation dialog.
class DashboardPageWrapper extends StatefulWidget {
  /// Creates a [DashboardPageWrapper].
  const DashboardPageWrapper({super.key});

  @override
  State<DashboardPageWrapper> createState() => _DashboardPageWrapperState();
}

class _DashboardPageWrapperState extends State<DashboardPageWrapper> {
  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) async {
        if (didPop) return;

        // Check if the widget is still mounted before using context
        if (!mounted) return;

        try {
          // Use rootNavigatorKey context or verify context is valid
          final navigatorContext = rootNavigatorKey.currentContext ?? context;

          // Verify Navigator exists in context tree
          if (!navigatorContext.mounted) return;

          final navigator = Navigator.maybeOf(navigatorContext);
          if (navigator == null) return;

          final shouldExit = await showGeneralDialog<bool>(
            context: navigatorContext,
            barrierDismissible: true,
            barrierLabel: 'Exit Dialog',
            barrierColor: Colors.black54,
            transitionDuration: const Duration(milliseconds: 200),
            pageBuilder: (context, animation, secondaryAnimation) {
              return const ExitConfirmationDialog();
            },
            transitionBuilder: (context, animation, secondaryAnimation, child) {
              return FadeTransition(opacity: animation, child: child);
            },
          );

          if (shouldExit == true && mounted) {
            SystemNavigator.pop();
          }
        } catch (e) {
          // Fallback: Just exit without dialog if there's an error
          debugPrint('Error showing exit dialog: $e');
          SystemNavigator.pop();
        }
      },
      child: const DashboardPage(),
    );
  }
}

/// A list of all the routes in the application.
List<GoRoute> get routes => [
      GoRoute(
        path: '/',
        name: 'root',
        pageBuilder: (context, state) => _buildPage(const WelcomePage()),
      ),
      GoRoute(
        path: '/login',
        name: 'login',
        pageBuilder: (context, state) => _buildPage(const LoginPage()),
      ),
      GoRoute(
        path: '/dashboard',
        name: 'dashboard',
        pageBuilder: (context, state) =>
            _buildPage(const DashboardPageWrapper()),
      ),
      GoRoute(
        path: '/profile',
        name: 'profile',
        pageBuilder: (context, state) => _buildPage(const StudentProfilePage()),
      ),
      GoRoute(
        path: '/settings',
        name: 'settings',
        pageBuilder: (context, state) => _buildPage(const SettingsPage()),
      ),
      GoRoute(
        path: '/notifications',
        name: 'notifications',
        pageBuilder: (context, state) => _buildPage(const NotificationsPage()),
      ),
      GoRoute(
          path: '/chat',
          name: 'chat',
          pageBuilder: (context, state) => _buildPage(const ChatWithAIPage()),
          routes: [
            GoRoute(
              path: '/voice',
              name: 'voice-chat',
              pageBuilder: (context, state) =>
                  _buildPage(const VoiceChatPage()),
            ),
          ]),
      GoRoute(
        path: '/learn',
        name: 'learn',
        pageBuilder: (context, state) => _buildPage(const LearnOverviewPage()),
      ),
      GoRoute(
        path: '/exams',
        name: 'exams',
        pageBuilder: (context, state) => _buildPage(const ExamsPage()),
      ),
      GoRoute(
        path: '/exam/:examId',
        name: 'exam-detail',
        pageBuilder: (context, state) {
          final examIdRaw = state.pathParameters['examId'];
          final examId = int.tryParse(examIdRaw ?? '');
          if (examId == null) {
            return _buildPage(const NotificationsPage());
          }
          return _buildPage(ExamPage(examId: examId));
        },
      ),
      GoRoute(
        path: '/reports',
        name: 'reports',
        pageBuilder: (context, state) => _buildPage(const ReportsPage()),
      ),
    ];
