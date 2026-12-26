import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter_native_splash/flutter_native_splash.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/provider/user_provider.dart';

import 'package:jahat/provider/theme_provider.dart';
import 'package:jahat/utils/env.dart';
import 'package:jahat/utils/xor_cipher.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:rive/rive.dart' as rive;
import 'package:jahat/config/theme/app_colors.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/logger/app_log_buffer.dart';
import 'package:jahat/services/logger/logger.dart';
import 'package:jahat/hooks/configurators/use_deep_linking.dart';
import 'package:jahat/config/routes/app_routes.dart';
import 'package:jahat/config/routes/developer_routes.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/models/world/biome.dart';
import 'package:jahat/services/world/terrain_cache.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:jahat/config/theme.dart'
    as theme_provider; // Import theme provider

import 'package:flutter_hooks/flutter_hooks.dart';
import 'package:jahat/services/notification_service.dart';
import 'package:jahat/services/avatar_service.dart';
import 'package:jahat/services/voice/app_lifecycle_tracker.dart';
import 'package:jahat/services/voice/wake_word_background_task.dart';
import 'package:jahat/services/screen_guard_service.dart';
import 'package:jahat/services/logger/startup_audit_service.dart';
import 'package:jahat/services/push_notification_router.dart';
import 'package:jahat/provider/pet_agent_provider.dart';
import 'package:jahat/widgets/roadmap/global_pet_agent_overlay.dart';

String? _initialWebRoute;

/// The main entry point of the application.
Future<void> main(List<String> rawArgs) async {
  final startupAudit = StartupAuditService();
  startupAudit.phaseStarted('logger_init');
  AppLogger.initialize(true);
  startupAudit.phasePassed('logger_init');

  await AppLogger.runZoned(() async {
    final widgetsBinding = WidgetsFlutterBinding.ensureInitialized();
    if (kIsWeb) {
      SemanticsBinding.instance.ensureSemantics();
      final defaultRoute =
          WidgetsBinding.instance.platformDispatcher.defaultRouteName;
      if (defaultRoute.isNotEmpty && defaultRoute != '/') {
        _initialWebRoute = defaultRoute;
      }
    }
    GoRouter.optionURLReflectsImperativeAPIs = true;
    if (kIsWeb || !Platform.environment.containsKey('FLUTTER_TEST')) {
      try {
        await rive.RiveNative.init();
      } catch (e) {
        AppLogger.log.w('RiveNative.init failed: $e');
      }
    }
    try {
      FlutterNativeSplash.preserve(widgetsBinding: widgetsBinding);
    } catch (_) {}
    AppLifecycleTracker.instance.init();
    SystemChrome.setSystemUIOverlayStyle(
      const SystemUiOverlayStyle(
        statusBarColor: JahatColors.background,
        statusBarIconBrightness: Brightness.dark,
        statusBarBrightness: Brightness.light,
        systemNavigationBarColor: JahatColors.background,
        systemNavigationBarIconBrightness: Brightness.dark,
      ),
    );

    runApp(
      ProviderScope(
        observers: const [AppLoggerProviderObserver()],
        overrides: [hasGlobalPetAgentProvider.overrideWithValue(true)],
        child: StartupGate(
          initializeAppFn: initializeApp,
          initialLink: parseInitialLink(rawArgs),
          startupAudit: startupAudit,
        ),
      ),
    );
  });
}

/// Parses the initial link from the command line arguments.
String? parseInitialLink(List<String> args) {
  if (args.isEmpty) return null;
  for (final arg in args) {
    if (arg.startsWith('jahat://') || arg.startsWith('https://jahat.ir')) {
      return arg;
    }
  }
  return null;
}

/// Navigator observer that notifies on route transitions.
class AppRouteObserver extends NavigatorObserver {
  final void Function(String routePath) onRouteChanged;

  AppRouteObserver(this.onRouteChanged);

  void _notify(Route<dynamic>? route) {
    if (route == null) return;
    final name = route.settings.name;
    if (name != null && name.isNotEmpty) {
      String path = name.startsWith('/') ? name : '/$name';
      if (path == '/interactive-player') {
        path = '/player';
      } else if (path == '/course-roadmap' || path == '/learn') {
        path = '/roadmap';
      } else if (path.startsWith('/exam-')) {
        path = path
            .replaceAll('-detail', '')
            .replaceAll('-boss', '/boss')
            .replaceAll('-result-report', '/result');
      }
      Future.microtask(() {
        onRouteChanged(path);
      });
    }
  }

  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) {
    super.didPush(route, previousRoute);
    _notify(route);
  }

  @override
  void didReplace({Route<dynamic>? newRoute, Route<dynamic>? oldRoute}) {
    super.didReplace(newRoute: newRoute, oldRoute: oldRoute);
    _notify(newRoute);
  }

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) {
    super.didPop(route, previousRoute);
    _notify(previousRoute);
  }
}

GoRouter _createAppRouter(Ref ref) {
  final authNotifier = ref.read(authStateProvider);
  final String initialLocation = () {
    if (kIsWeb) {
      final candidate =
          _initialWebRoute ??
          WidgetsBinding.instance.platformDispatcher.defaultRouteName;
      if (candidate.isNotEmpty && candidate != '/') {
        final uri = Uri.tryParse(candidate);
        final path = uri?.path ?? candidate;
        if (authNotifier.isLoggedIn && path != '/login') {
          return candidate;
        }
        if (!authNotifier.isLoggedIn &&
            (path == '/login' || path == '/voice-overlay')) {
          return candidate;
        }
      }
    }
    return authNotifier.isLoggedIn ? '/dashboard' : '/';
  }();

  final router = GoRouter(
    navigatorKey: rootNavigatorKey,
    initialLocation: initialLocation,
    refreshListenable: authNotifier,
    observers: [
      AppRouteObserver((routePath) {
        final screen = switch (routePath) {
          '/' => 'welcome',
          developerPath => 'developer settings',
          developerLogsPath => 'developer logs',
          developerNetworkPath => 'network monitor',
          developerStatusPath => 'network and sync status',
          developerCrashReportsPath => 'crash reports',
          _ => routePath.split('/')[1],
        };
        AppLogger.diagnostics.record(
          AppLogSource.navigation,
          'Opened $screen',
        );
        ref.read(currentRoutePathProvider.notifier).state = routePath;
      }),
    ],
    redirect: (context, state) {
      final isLoggedIn = authNotifier.isLoggedIn;
      final location = state.matchedLocation;

      // Public routes
      if (!isLoggedIn &&
          location != '/' &&
          location != '/login' &&
          location != '/voice-overlay') {
        return '/';
      }

      // Authenticated routes
      if (isLoggedIn && (location == '/' || location == '/login')) {
        return '/dashboard';
      }

      if ((location == developerPath ||
              location.startsWith(developerRoutePrefix)) &&
          !authNotifier.hasLocalDeveloperBadge) {
        return '/settings';
      }

      return null;
    },
    routes: routes,
  );

  // Sync initial route path and observe GoRouter configuration changes so
  // currentRoutePathProvider stays accurate across reload, push, pop, and go.
  Future.microtask(() {
    try {
      final path = router.routerDelegate.currentConfiguration.uri.path;
      if (path.isNotEmpty) {
        ref.read(currentRoutePathProvider.notifier).state = path;
      }
    } catch (_) {}
  });

  router.routerDelegate.addListener(() {
    try {
      final path = router.routerDelegate.currentConfiguration.uri.path;
      if (path.isNotEmpty) {
        Future.microtask(() {
          ref.read(currentRoutePathProvider.notifier).state = path;
        });
      }
    } catch (_) {}
  });

  return router;
}

/// A provider for the [GoRouter].
final routerProvider = Provider<GoRouter>(
  (ref) => _createAppRouter(ref),
  dependencies: [authStateProvider],
);

/// A provider for the initial authentication state.
final initialAuthProvider = Provider<bool>((ref) => false);

/// The root widget of the application.
class ALC extends HookConsumerWidget {
  /// The initial deep link, if any.
  final String? initialLink;

  /// Creates an [ALC] widget.
  const ALC({super.key, this.initialLink});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);

    useDeepLinking(context, ref, router, initialLink);

    useEffect(() {
      unawaited(PushNotificationRouter.instance.initialize(router: router));
      return null;
    }, [router]);

    useEffect(() {
      PushNotificationRouter.instance.tryHandlePending(router);
      return null;
    }, [router]);

    useEffect(() {
      final listener = AppLifecycleListener(
        onDetach: () => TerrainCache.dispose(),
      );
      return listener.dispose;
    }, const []);

    final themeMode = ref.watch(themeProvider);

    useEffect(() {
      final isDark = themeMode == ThemeMode.dark;
      final statusBarColor = isDark
          ? JahatColors.backgroundDark
          : JahatColors.background;
      SystemChrome.setSystemUIOverlayStyle(
        SystemUiOverlayStyle(
          statusBarColor: statusBarColor,
          statusBarIconBrightness: isDark ? Brightness.light : Brightness.dark,
          statusBarBrightness: isDark ? Brightness.dark : Brightness.light,
          systemNavigationBarColor: statusBarColor,
          systemNavigationBarIconBrightness: isDark
              ? Brightness.light
              : Brightness.dark,
        ),
      );
      return null;
    }, [themeMode]);

    return MaterialApp.router(
      title: 'جهت',
      routerConfig: router,
      builder: (context, child) {
        final theme = Theme.of(context);
        final isDark = theme.brightness == Brightness.dark;
        final statusBarColor = theme.scaffoldBackgroundColor;
        final overlayStyle = SystemUiOverlayStyle(
          statusBarColor: statusBarColor,
          statusBarIconBrightness: isDark ? Brightness.light : Brightness.dark,
          statusBarBrightness: isDark ? Brightness.dark : Brightness.light,
          systemNavigationBarColor: statusBarColor,
          systemNavigationBarIconBrightness: isDark
              ? Brightness.light
              : Brightness.dark,
        );

        return AnnotatedRegion<SystemUiOverlayStyle>(
          value: overlayStyle,
          child: ColoredBox(
            color: statusBarColor,
            child: SafeArea(
              child: Stack(
                children: [
                  child ?? const SizedBox.shrink(),
                  const Positioned.fill(child: GlobalPetAgentOverlay()),
                ],
              ),
            ),
          ),
        );
      },
      theme: theme_provider.lightTheme,
      darkTheme: theme_provider.darkTheme,
      themeMode: themeMode,
      debugShowCheckedModeBanner: false,
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      supportedLocales: const [Locale('fa', 'IR'), Locale('en', 'US')],
      locale: const Locale('fa', 'IR'),
    );
  }
}

class StartupGate extends HookConsumerWidget {
  final String? initialLink;
  final StartupAuditService startupAudit;
  final Future<StartupResult> Function(
    StartupAuditService startupAudit, {
    StartupDependencies? dependencies,
    WidgetRef? ref,
  })
  initializeAppFn;
  final Widget Function(String? initialLink) appBuilder;
  final Duration minBootDuration;

  static bool get _isFlutterTest =>
      !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');

  const StartupGate({
    super.key,
    this.initialLink,
    required this.startupAudit,
    required this.initializeAppFn,
    this.appBuilder = _defaultAppBuilder,
    this.minBootDuration = const Duration(milliseconds: 1400),
  });

  static Widget _defaultAppBuilder(String? initialLink) =>
      ALC(initialLink: initialLink);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final retryKey = useState(0);
    final continueAnyway = useState(false);
    final isMinDurationPassed = useState(_isFlutterTest);
    final isManualSkipped = useState(false);

    useEffect(() {
      if (_isFlutterTest) {
        isMinDurationPassed.value = true;
        return null;
      }
      final timer = Timer(minBootDuration, () {
        isMinDurationPassed.value = true;
      });
      return timer.cancel;
    }, [retryKey.value]);

    final startupFuture = useMemoized(
      () => initializeAppFn(startupAudit, ref: ref),
      [retryKey.value],
    );
    final snapshot = useFuture(startupFuture);

    final isStartupDone = snapshot.connectionState == ConnectionState.done;
    final isBootWindowDone = isMinDurationPassed.value || isManualSkipped.value;

    if (continueAnyway.value || (isStartupDone && isBootWindowDone)) {
      final result = snapshot.data ?? const StartupResult(errors: ['Unknown']);
      if (result.errors.isNotEmpty && !continueAnyway.value) {
        return _StartupScreen(
          title: 'خطا در راه‌اندازی برنامه',
          subtitle: result.errors.join('\n'),
          showRetry: true,
          onRetry: () {
            isMinDurationPassed.value = _isFlutterTest;
            isManualSkipped.value = false;
            retryKey.value++;
          },
          onContinue: () => continueAnyway.value = true,
        );
      }

      return ProviderScope(
        overrides: [
          initialAuthProvider.overrideWithValue(result.isAuthenticated),
          authStateProvider.overrideWith(
            (ref) => AuthStateNotifier(
              initialAuthStatus: result.isAuthenticated,
              ref: ref,
            ),
          ),
          routerProvider.overrideWith((ref) => _createAppRouter(ref)),
        ],
        child: appBuilder(initialLink),
      );
    }

    return _StartupScreen(
      title: 'جهت',
      subtitle: 'مسیر تسلط بر مفاهیم',
      showRetry: false,
      onRetry: null,
      onContinue: null,
      onSkip: isStartupDone ? () => isManualSkipped.value = true : null,
    );
  }
}

class StartupDependencies {
  final Future<void> Function() loadEnv;
  final Future<void> Function() initializeXorCipher;
  final Future<void> Function() initializeNotifications;
  final Future<void> Function() initializeDatabase;
  final Future<void> Function() initializeScreenGuard;
  final Future<bool> Function() checkServerHealth;
  final Future<void> Function() initializeTerrainCache;
  final Future<void> Function() initializeAvatarCache;
  final Future<bool> Function() checkAuthStatus;

  const StartupDependencies({
    required this.loadEnv,
    required this.initializeNotifications,
    required this.initializeXorCipher,
    required this.initializeDatabase,
    required this.initializeScreenGuard,
    required this.checkServerHealth,
    this.initializeTerrainCache = _defaultTerrainCache,
    this.initializeAvatarCache = _defaultAvatarCache,
    this.checkAuthStatus = _defaultAuthStatus,
  });

  static Future<void> _defaultTerrainCache() async {}
  static Future<void> _defaultAvatarCache() async {}
  static Future<bool> _defaultAuthStatus() async => false;

  factory StartupDependencies.production({
    WidgetRef? ref,
    ProviderContainer? container,
  }) {
    return StartupDependencies(
      checkAuthStatus: () async {
        try {
          final token = await AuthService.getToken();
          if (token == null || token.isEmpty) return false;
          final isTimedOut = await AuthService.checkTokenTimeOut();
          if (isTimedOut) return false;
          if (ref != null) {
            final api = ref.read(apiServiceProvider);
            await api.verifyToken();
            await ref.read(userProviderNotifier.notifier).fetchUserData();
            return true;
          }
          if (container != null) {
            final api = container.read(apiServiceProvider);
            await api.verifyToken();
            await container.read(userProviderNotifier.notifier).fetchUserData();
            return true;
          }
          return await AuthService.isAuthenticated();
        } catch (e) {
          AppLogger.log.w('checkAuthStatus in startup failed: $e');
          return false;
        }
      },
      loadEnv: () async {
        const preferredFile = String.fromEnvironment(
          'ENV_FILE',
          defaultValue: kReleaseMode ? '.env.production' : '.env.development',
        );
        try {
          await dotenv.load(fileName: preferredFile);
        } catch (_) {
          try {
            await dotenv.load(fileName: '.env');
          } catch (_) {
            // Fallback to built-in environment defaults
          }
        }
      },
      initializeXorCipher: () async {
        final key = Env.get('XOR_CIPHER_KEY');
        XorCipher.instance = await XorCipher.initialize(key);
      },
      initializeNotifications: () async {
        await NotificationService().initialize();
        await WakeWordBackgroundService.init();
      },
      initializeDatabase: () async {
        await DatabaseService().database;
      },
      initializeScreenGuard: () async {
        final enabled = Env.isScreenGuardEnabled;
        await ScreenGuardService.instance.initialize(autoEnable: enabled);
      },
      initializeTerrainCache: () async {
        await TerrainCache.warm(Biome.valley);
      },
      initializeAvatarCache: () async {
        try {
          await DatabaseService().database;
          final user = await DatabaseService().userDao.getUser();
          if (user != null && user.avatar != null && user.avatar!.isNotEmpty) {
            final userId = user.id?.toString() ?? 'current';
            await AvatarService().ensureAvatarCached(
              avatarUrl: user.avatar!,
              userId: userId,
            );
          }
        } catch (e) {
          AppLogger.log.d('initializeAvatarCache: non-blocking note: $e');
        }
      },
      checkServerHealth: () async {
        if (ref != null) {
          try {
            final api = ref.read(apiServiceProvider);
            return await api.checkHealth();
          } catch (e) {
            AppLogger.log.w('checkServerHealth via ref failed: $e');
            return false;
          }
        }
        if (container != null) {
          try {
            final api = container.read(apiServiceProvider);
            return await api.checkHealth();
          } catch (e) {
            AppLogger.log.w('checkServerHealth via container failed: $e');
            return false;
          }
        }
        try {
          final api = ApiService.forTesting();
          return await api.checkHealth();
        } catch (e) {
          AppLogger.log.w('checkServerHealth direct failed: $e');
          return false;
        }
      },
    );
  }
}

Future<StartupResult> initializeApp(
  StartupAuditService startupAudit, {
  StartupDependencies? dependencies,
  WidgetRef? ref,
}) async {
  final startupDependencies =
      dependencies ?? StartupDependencies.production(ref: ref);
  final errors = <String>[];
  bool isAuthenticated = false;

  // 1. Sequential prerequisite: Load environment variables
  await _safeInit(
    startupAudit: startupAudit,
    label: 'Env',
    phase: 'env_load',
    userSafeError: 'تنظیمات برنامه بارگذاری نشد. لطفاً مجدداً تلاش کنید.',
    errors: errors,
    action: () async {
      await startupDependencies.loadEnv();
    },
  );

  // 2. Parallel initialization: Core independent subsystems
  await Future.wait([
    _safeInit(
      startupAudit: startupAudit,
      label: 'ScreenGuard',
      phase: 'screenguard_init',
      userSafeError: 'سرویس محافظت از صفحه آماده نشد.',
      errors: errors,
      action: () async {
        await startupDependencies.initializeScreenGuard();
      },
    ),
    _safeInit(
      startupAudit: startupAudit,
      label: 'XorCipher',
      phase: 'xor_cipher_init',
      userSafeError:
          'سرویس رمزگذاری آماده نشد. برخی فایل ها ممکن است قابل نمایش نباشند.',
      errors: errors,
      action: () async {
        await startupDependencies.initializeXorCipher();
      },
    ),
    _safeInit(
      startupAudit: startupAudit,
      label: 'Notifications',
      phase: 'notifications_init',
      userSafeError:
          'سرویس اعلان‌ها آماده نشد. برخی اعلان‌ها ممکن است فعال نباشند.',
      errors: errors,
      action: () async {
        await startupDependencies.initializeNotifications();
      },
    ),
    _safeInit(
      startupAudit: startupAudit,
      label: 'Database',
      phase: 'database_init',
      userSafeError:
          'پایگاه داده محلی آماده نشد. لطفاً برنامه را دوباره اجرا کنید.',
      errors: errors,
      action: () async {
        await startupDependencies.initializeDatabase();
      },
    ),
    _safeInit(
      startupAudit: startupAudit,
      label: 'Terrain Cache',
      phase: 'terrain_cache_init',
      userSafeError: 'بارگذاری بافت‌های نقشه با خطا مواجه شد.',
      errors: errors,
      action: () async {
        await startupDependencies.initializeTerrainCache();
      },
    ),
    _safeInit(
      startupAudit: startupAudit,
      label: 'Avatar Cache',
      phase: 'avatar_cache_init',
      userSafeError: 'بارگذاری کش تصویر پروفایل با خطا مواجه شد.',
      errors: errors,
      action: () async {
        await startupDependencies.initializeAvatarCache();
      },
    ),
    _safeInit(
      startupAudit: startupAudit,
      label: 'Auth Check',
      phase: 'auth_check_init',
      userSafeError: 'بررسی نشست کاربری ناموفق بود.',
      errors: errors,
      action: () async {
        isAuthenticated = await startupDependencies.checkAuthStatus();
      },
    ),
  ]);

  // 3. Server health gate: Non-blocking check with graceful offline degradation
  startupAudit.phaseStarted(
    'server_health_gate',
    context: {'label': 'Server health gate'},
  );
  bool isHealthy = false;
  try {
    isHealthy = await startupDependencies.checkServerHealth().timeout(
      const Duration(seconds: 5),
    );
  } catch (e) {
    AppLogger.log.w(
      'Server health check encountered an error: $e. Operating in offline mode.',
    );
    isHealthy = false;
  }

  if (!isHealthy) {
    AppLogger.log.w(
      'Server health gate reported unreachable or unhealthy. Operating in offline mode.',
    );
    startupAudit.phasePassed(
      'server_health_gate',
      context: {'status': 'offline'},
    );
  } else {
    startupAudit.phasePassed(
      'server_health_gate',
      context: {'status': 'healthy'},
    );
  }

  return StartupResult(errors: errors, isAuthenticated: isAuthenticated);
}

Future<void> _safeInit({
  required StartupAuditService startupAudit,
  required String label,
  required String phase,
  required String userSafeError,
  required List<String> errors,
  required Future<void> Function() action,
  Duration timeout = const Duration(seconds: 20),
}) async {
  startupAudit.phaseStarted(phase, context: {'label': label});
  try {
    await action().timeout(timeout);
    startupAudit.phasePassed(phase, context: {'label': label});
  } catch (e, st) {
    await startupAudit.phaseFailed(
      phase,
      error: e,
      stackTrace: st,
      context: {'label': label},
      reasonCode: '${phase}_failed',
    );
    errors.add('$label: $userSafeError');
  }
}

class StartupResult {
  final List<String> errors;
  final bool isAuthenticated;

  const StartupResult({required this.errors, this.isAuthenticated = false});
}

class _StartupScreen extends StatelessWidget {
  final String title;
  final String subtitle;
  final bool showRetry;
  final VoidCallback? onRetry;
  final VoidCallback? onContinue;
  final VoidCallback? onSkip;

  const _StartupScreen({
    required this.title,
    required this.subtitle,
    required this.showRetry,
    required this.onRetry,
    required this.onContinue,
    this.onSkip,
  });

  @override
  Widget build(BuildContext context) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      try {
        FlutterNativeSplash.remove();
      } catch (_) {}
    });

    return MaterialApp(
      theme: theme_provider.lightTheme,
      darkTheme: theme_provider.darkTheme,
      debugShowCheckedModeBanner: false,
      builder: (context, child) {
        final theme = Theme.of(context);
        final isDark = theme.brightness == Brightness.dark;
        final statusBarColor = theme.scaffoldBackgroundColor;
        final overlayStyle = SystemUiOverlayStyle(
          statusBarColor: statusBarColor,
          statusBarIconBrightness: isDark ? Brightness.light : Brightness.dark,
          statusBarBrightness: isDark ? Brightness.dark : Brightness.light,
          systemNavigationBarColor: statusBarColor,
          systemNavigationBarIconBrightness: isDark
              ? Brightness.light
              : Brightness.dark,
        );

        return AnnotatedRegion<SystemUiOverlayStyle>(
          value: overlayStyle,
          child: ColoredBox(
            color: statusBarColor,
            child: SafeArea(child: child ?? const SizedBox.shrink()),
          ),
        );
      },
      home: Scaffold(
        backgroundColor: JahatColors.background,
        body: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onSkip,
          child: Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (!showRetry) ...[
                    Image.asset(
                      'assets/images/logo-icon-jahat.png',
                      width: 96,
                      height: 96,
                      fit: BoxFit.contain,
                      errorBuilder: (_, _, _) => const Icon(
                        Icons.school_rounded,
                        size: 72,
                        color: JahatColors.primary,
                      ),
                    ),
                    const SizedBox(height: 20),
                    const Text(
                      'جهت',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 26,
                        fontWeight: FontWeight.bold,
                        color: JahatColors.primary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'مسیر تسلط بر مفاهیم',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 14,
                        color: JahatColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 32),
                    SizedBox(
                      width: 140,
                      height: 3.5,
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusPill,
                        ),
                        child: const LinearProgressIndicator(
                          backgroundColor: JahatColors.border,
                          valueColor: AlwaysStoppedAnimation<Color>(
                            JahatColors.primary,
                          ),
                        ),
                      ),
                    ),
                  ] else ...[
                    const Icon(
                      Icons.error_outline_rounded,
                      size: 64,
                      color: JahatColors.destructive,
                    ),
                    const SizedBox(height: 16),
                    Text(
                      title,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    if (subtitle.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      Text(
                        subtitle,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontFamily: 'IRANSans',
                          color: JahatColors.textSecondary,
                        ),
                      ),
                    ],
                    const SizedBox(height: 24),
                    ElevatedButton(
                      onPressed: onRetry,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: JahatColors.primary,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(
                            AppDimensions.radiusMd,
                          ),
                        ),
                      ),
                      child: const Text('تلاش مجدد'),
                    ),
                    const SizedBox(height: 12),
                    TextButton(
                      onPressed: onContinue,
                      child: const Text('ادامه با محدودیت (حالت آفلاین)'),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
