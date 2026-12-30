import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:jahat/pages/agent/pet_voice_overlay_page.dart';
import 'package:jahat/pages/agent/voice_chat.dart';
import 'package:jahat/pages/ai/remedial_dashboard_page.dart';
import 'package:jahat/pages/chat/chat_list_page.dart';
import 'package:jahat/pages/chat/chat_room_page.dart';
import 'package:jahat/pages/chat/chat_settings_page.dart';
import 'package:jahat/pages/dashboard.dart';
import 'package:jahat/pages/developer/crash_reports_page.dart';
import 'package:jahat/pages/developer/developer_settings_page.dart';
import 'package:jahat/pages/developer/logs_page.dart';
import 'package:jahat/pages/developer/network_monitor_page.dart';
import 'package:jahat/pages/developer/network_sync_page.dart';
import 'package:jahat/pages/exam/boss_battle_screen.dart';
import 'package:jahat/pages/exam/exam_page.dart';
import 'package:jahat/pages/exam/exam_result_report_page.dart';
import 'package:jahat/pages/exams.dart';
import 'package:jahat/pages/gamification/leaderboard_page.dart';
import 'package:jahat/pages/gamification/pet_sanctuary_page.dart';
import 'package:jahat/pages/login.dart';
import 'package:jahat/pages/notifications.dart';
import 'package:jahat/pages/player/interactive_player_page.dart';
import 'package:jahat/pages/reports.dart';
import 'package:jahat/pages/roadmap/roadmap_page.dart';
import 'package:jahat/pages/settings/ai_customization_page.dart';
import 'package:jahat/pages/student/downloads_page.dart';
import 'package:jahat/pages/student/edit_profile_page.dart';
import 'package:jahat/pages/student/profile.dart';
import 'package:jahat/pages/student/settings.dart';
import 'package:jahat/pages/welcome.dart';

import 'developer_routes.dart';

/// A global key for the root navigator.
final rootNavigatorKey = GlobalKey<NavigatorState>();

/// A helper function to build pages with a custom slide transition tailored for RTL.
CustomTransitionPage<dynamic> _buildPage(Widget child, [String? routeName]) {
  return CustomTransitionPage(
    name: routeName,
    child: child,
    transitionsBuilder: (context, animation, secondaryAnimation, child) {
      return SlideTransition(
        position:
            Tween<Offset>(
              begin: const Offset(-1.0, 0.0), // Slide from start (RTL)
              end: Offset.zero,
            ).animate(
              CurvedAnimation(parent: animation, curve: Curves.easeOutCubic),
            ),
        child: FadeTransition(opacity: animation, child: child),
      );
    },
  );
}

/// A custom dialog widget to confirm if the user wants to exit the application.
class ExitConfirmationDialog extends StatefulWidget {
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
      duration: const Duration(milliseconds: 250),
      vsync: this,
    );
    _scaleAnimation = CurvedAnimation(
      parent: _controller,
      curve: Curves.easeOutBack,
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
            constraints: const BoxConstraints(maxWidth: 360),
            decoration: BoxDecoration(
              color: isDark ? const Color(0xFF1E293B) : Colors.white,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const SizedBox(height: 28),
                const Icon(
                  Icons.logout_rounded,
                  size: 48,
                  color: Colors.redAccent,
                ),
                const SizedBox(height: 16),
                const Text(
                  'خروج از برنامه',
                  style: TextStyle(
                    fontFamily: 'IRANYekan',
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 12),
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 24),
                  child: Text(
                    'آیا مطمئن هستید که می‌خواهید از برنامه خارج شوید؟',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontFamily: 'IRANSans', fontSize: 14),
                  ),
                ),
                const SizedBox(height: 28),
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 20,
                    vertical: 16,
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () => Navigator.of(context).pop(false),
                          child: const Text('ماندن'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: ElevatedButton(
                          onPressed: () {
                            HapticFeedback.lightImpact();
                            Navigator.of(context).pop(true);
                          },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.redAccent,
                          ),
                          child: const Text('خروج'),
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

/// A stateful wrapper for the dashboard page to handle the back button press.
class DashboardPageWrapper extends StatefulWidget {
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
        if (!mounted) return;

        try {
          final navigatorContext = rootNavigatorKey.currentContext ?? context;
          if (!navigatorContext.mounted) return;

          final shouldExit = await showGeneralDialog<bool>(
            context: navigatorContext,
            barrierDismissible: true,
            barrierLabel: 'Exit Dialog',
            barrierColor: Colors.black54,
            transitionDuration: const Duration(milliseconds: 200),
            pageBuilder: (context, animation, secondaryAnimation) {
              return const ExitConfirmationDialog();
            },
          );

          if (shouldExit == true && mounted) {
            await SystemNavigator.pop();
          }
        } catch (_) {
          await SystemNavigator.pop();
        }
      },
      child: const DashboardPage(),
    );
  }
}

/// Central GoRouter configuration matching the modern user flow.
List<GoRoute> get routes => [
  // Splash / Welcome
  GoRoute(
    path: '/',
    name: 'root',
    pageBuilder: (context, state) =>
        _buildPage(const WelcomePage(), state.matchedLocation),
  ),
  // Login OTP
  GoRoute(
    path: '/login',
    name: 'login',
    pageBuilder: (context, state) =>
        _buildPage(const LoginPage(), state.matchedLocation),
  ),
  // Dashboard with Gamification & Pet
  GoRoute(
    path: '/dashboard',
    name: 'dashboard',
    pageBuilder: (context, state) =>
        _buildPage(const DashboardPageWrapper(), state.matchedLocation),
  ),

  // Duolingo-style Roadmap
  GoRoute(
    path: '/roadmap',
    name: 'roadmap',
    pageBuilder: (context, state) =>
        _buildPage(const RoadmapPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/roadmap/:courseId',
    name: 'course-roadmap',
    pageBuilder: (context, state) {
      final courseId = state.pathParameters['courseId'];
      return _buildPage(RoadmapPage(courseId: courseId), state.matchedLocation);
    },
  ),
  // Legacy Learn URL redirects to Roadmap
  GoRoute(
    path: '/learn',
    name: 'learn',
    pageBuilder: (context, state) =>
        _buildPage(const RoadmapPage(), state.matchedLocation),
  ),

  // Interactive Video Player with chapters & quizzes
  GoRoute(
    path: '/player/:lessonId',
    name: 'interactive-player',
    pageBuilder: (context, state) {
      final lessonId = state.pathParameters['lessonId'] ?? '';
      final extra = state.extra as Map<String, dynamic>?;
      return _buildPage(
        InteractivePlayerPage(
          lessonId: lessonId,
          videoUrl: extra?['videoUrl'] as String?,
          startSeconds: extra?['startSeconds'] as int?,
          endSeconds: extra?['endSeconds'] as int?,
          courseId: extra?['courseId'] as String?,
          courseTitle: extra?['courseTitle'] as String?,
        ),
        state.matchedLocation,
      );
    },
  ),

  // Telegram-style Multi-Channel Chat
  GoRoute(
    path: '/chat',
    name: 'chat',
    pageBuilder: (context, state) =>
        _buildPage(const ChatListPage(), state.matchedLocation),
    routes: [
      GoRoute(
        path: ':roomId',
        name: 'chat-room',
        pageBuilder: (context, state) {
          final roomId = state.pathParameters['roomId'] ?? '';
          return _buildPage(
            ChatRoomPage(roomId: roomId),
            state.matchedLocation,
          );
        },
      ),
    ],
  ),

  // AI Voice Conversation
  GoRoute(
    path: '/voice-chat',
    name: 'voice-chat',
    pageBuilder: (context, state) =>
        _buildPage(const VoiceChatPage(), state.matchedLocation),
  ),

  // Pet Voice Overlay (Triggered when app is closed / in background)
  GoRoute(
    path: '/voice-overlay',
    name: 'voice-overlay',
    pageBuilder: (context, state) => CustomTransitionPage(
      name: state.matchedLocation,
      opaque: false,
      barrierColor: Colors.transparent,
      child: const PetVoiceOverlayPage(),
      transitionsBuilder: (context, animation, secondaryAnimation, child) {
        return FadeTransition(opacity: animation, child: child);
      },
    ),
  ),

  // Exams & Boss Battle Arena
  GoRoute(
    path: '/exams',
    name: 'exams',
    pageBuilder: (context, state) =>
        _buildPage(const ExamsPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/exam/boss/:examId',
    name: 'exam-boss',
    pageBuilder: (context, state) {
      final examId = state.pathParameters['examId'] ?? '';
      return _buildPage(
        BossBattleScreen(examId: examId),
        state.matchedLocation,
      );
    },
  ),
  GoRoute(
    path: '/exam/result/:submissionId',
    name: 'exam-result-report',
    pageBuilder: (context, state) {
      final subId = state.pathParameters['submissionId'] ?? '';
      return _buildPage(
        ExamResultReportPage(submissionId: subId),
        state.matchedLocation,
      );
    },
  ),
  GoRoute(
    path: '/exam/:examId',
    name: 'exam-detail',
    pageBuilder: (context, state) {
      final examId = state.pathParameters['examId'] ?? '';
      if (examId.isEmpty) {
        return _buildPage(const ExamsPage(), state.matchedLocation);
      }
      return _buildPage(ExamPage(examId: examId), state.matchedLocation);
    },
  ),

  // Gamification Hub (Pet Sanctuary, Leaderboard)
  GoRoute(
    path: '/gamification',
    name: 'gamification',
    pageBuilder: (context, state) =>
        _buildPage(const PetSanctuaryPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/gamification/leaderboard',
    name: 'leaderboard',
    pageBuilder: (context, state) =>
        _buildPage(const LeaderboardPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/gamification/pet',
    name: 'pet-sanctuary',
    pageBuilder: (context, state) =>
        _buildPage(const PetSanctuaryPage(), state.matchedLocation),
  ),

  // Profile & Settings
  GoRoute(
    path: '/profile',
    name: 'profile',
    pageBuilder: (context, state) =>
        _buildPage(const StudentProfilePage(), state.matchedLocation),
    routes: [
      GoRoute(
        path: 'edit',
        name: 'profile-edit',
        pageBuilder: (context, state) =>
            _buildPage(const EditProfilePage(), state.matchedLocation),
      ),
    ],
  ),
  GoRoute(
    path: '/settings',
    name: 'settings',
    pageBuilder: (context, state) =>
        _buildPage(const SettingsPage(), state.matchedLocation),
    routes: [
      GoRoute(
        path: developerPath.substring('/settings/'.length),
        name: 'developer-settings',
        pageBuilder: (context, state) =>
            _buildPage(const DeveloperSettingsPage(), state.matchedLocation),
        routes: [
          GoRoute(
            path: developerLogsPath.substring(developerRoutePrefix.length),
            name: 'developer-logs',
            pageBuilder: (context, state) =>
                _buildPage(const DeveloperLogsPage(), state.matchedLocation),
          ),
          GoRoute(
            path: developerNetworkPath.substring(developerRoutePrefix.length),
            name: 'developer-network',
            pageBuilder: (context, state) =>
                _buildPage(const NetworkMonitorPage(), state.matchedLocation),
          ),
          GoRoute(
            path: developerStatusPath.substring(developerRoutePrefix.length),
            name: 'developer-status',
            pageBuilder: (context, state) =>
                _buildPage(const NetworkSyncPage(), state.matchedLocation),
          ),
          GoRoute(
            path: developerCrashReportsPath.substring(
              developerRoutePrefix.length,
            ),
            name: 'developer-crash-reports',
            pageBuilder: (context, state) =>
                _buildPage(const CrashReportsPage(), state.matchedLocation),
          ),
        ],
      ),
    ],
  ),
  GoRoute(
    path: '/setting/chat',
    name: 'setting-chat',
    pageBuilder: (context, state) =>
        _buildPage(const ChatSettingsPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/settings/chat',
    name: 'settings-chat',
    pageBuilder: (context, state) =>
        _buildPage(const ChatSettingsPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/settings/ai',
    name: 'settings-ai',
    pageBuilder: (context, state) =>
        _buildPage(const AiCustomizationPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/downloads',
    name: 'downloads',
    pageBuilder: (context, state) =>
        _buildPage(const DownloadsPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/notifications',
    name: 'notifications',
    pageBuilder: (context, state) =>
        _buildPage(const NotificationsPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/reports',
    name: 'reports',
    pageBuilder: (context, state) =>
        _buildPage(const ReportsPage(), state.matchedLocation),
  ),

  // AI Remedial Dashboard & Intervention Cards
  GoRoute(
    path: '/remedial',
    name: 'remedial',
    pageBuilder: (context, state) =>
        _buildPage(const RemedialDashboardPage(), state.matchedLocation),
  ),
  GoRoute(
    path: '/remedial/:submissionId',
    name: 'remedial-submission',
    pageBuilder: (context, state) {
      final subId = state.pathParameters['submissionId'];
      return _buildPage(
        RemedialDashboardPage(submissionId: subId),
        state.matchedLocation,
      );
    },
  ),
];
