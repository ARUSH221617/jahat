import 'package:jahat/services/logger/logger.dart';
import 'package:flutter/material.dart';
import 'package:flutter_hooks/flutter_hooks.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:app_links/app_links.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/services/api.dart'; // Import ApiService
import 'package:jahat/services/auth_service.dart';

/// Verifies a token by exchanging it for an actual token.
///
/// - [token]: The token to be verified.
///
/// Returns the actual token if the verification is successful, otherwise `null`.
Future<String?> verifyToken(String token, WidgetRef ref) async {
  final apiService = ref.read(apiServiceProvider);
  try {
    // the first token is exchange token that most send it to api and give actual token
    final responseData = await apiService.exchangeToken(token);

    // Check both the response structure and user existence
    final hasUser = responseData['user'] != null;
    AppLogger.log.d('Token validity: $hasUser');

    return hasUser ? responseData['token'] as String? : null;
  } on ApiException catch (e) {
    AppLogger.log.e('Token verification failed: ${e.message}');
    return null;
  } catch (e) {
    AppLogger.log.e('Token verification error: $e');
    return null;
  }
}

/// A hook that handles deep linking.
///
/// - [context]: The build context.
/// - [ref]: The widget ref.
/// - [router]: The go router.
/// - [initialLink]: The initial link.
void useDeepLinking(
  BuildContext context,
  WidgetRef ref,
  GoRouter router,
  String? initialLink,
) {
  final appLinks = useState<AppLinks?>(null);

  // Handle initial link from both cold start and normal execution
  useEffect(() {
    void handleInitialLinks() async {
      final links = AppLinks();
      appLinks.value = links;

      // Check for initial link from native platform
      final initialUri = await links.getInitialAppLink();
      if (initialUri != null) {
        AppLogger.log.d('AppLinks initial URI: $initialUri');
        if (context.mounted) await handleUri(initialUri, router, ref, context);
      }
      // Check for CLI initial link (desktop)
      else if (initialLink != null) {
        AppLogger.log.d('Processing CLI initial link: $initialLink');
        final uri = Uri.parse(initialLink);
        if (context.mounted) await handleUri(uri, router, ref, context);
      }
    }

    handleInitialLinks();
    return null;
  }, [initialLink]);

  // Setup app links listener for subsequent links
  useEffect(() {
    final links = appLinks.value;
    if (links == null) return null;

    final subscription = links.uriLinkStream.listen((uri) {
      AppLogger.log.d('AppLinks stream received: $uri');
      if (context.mounted) handleUri(uri, router, ref, context);
    });

    return () {
      subscription.cancel();
      appLinks.value = null;
    };
  }, []);
}

/// Handles the deep link URI.
///
/// - [uriObj]: The URI object.
/// - [router]: The go router.
/// - [ref]: The widget ref.
/// - [context]: The build context.
Future<void> handleUri(
  Uri uriObj,
  GoRouter router,
  WidgetRef ref,
  BuildContext context,
) async {
  AppLogger.log.d('Handling URI: ${uriObj.toString()}');

  if (uriObj.scheme != 'arush' || uriObj.host != 'jahat') {
    AppLogger.log.w('[DeepLink] Unsupported scheme or host: $uriObj');
    return;
  }

  AppLogger.log.d("path: ${uriObj.path}");
  switch (uriObj.path) {
    case '/login':
      await _login(uriObj, router, ref, context);
      break;
    default:
      AppLogger.log.w("Unsupported deeplink route");
      break;
  }
}

Future<void> _login(
  Uri uriObj,
  GoRouter router,
  WidgetRef ref,
  BuildContext context,
) async {
  try {
    final tokenParam = uriObj.queryParameters['token'];
    if (tokenParam == null) {
      AppLogger.log.w('No token found in deep link');
      // ScaffoldMessenger.of(context).showSnackBar(
      //   SnackBar(
      //     content: Text("توکن موقت یافت نشد."),
      //     behavior: SnackBarBehavior.floating,
      //     showCloseIcon: true,
      //   ),
      // );
      router.go('/login');
      return;
    }

    if (await AuthService.isAuthenticated()) {
      // ScaffoldMessenger.of(context).showSnackBar(
      //   SnackBar(
      //     content: Text("شما قبلا وارد شدید."),
      //     behavior: SnackBarBehavior.floating,
      //     showCloseIcon: true,
      //   ),
      // );
      return;
    }

    // Verify/exchange token in background
    final exchangedToken = await verifyToken(tokenParam, ref);

    // Ensure navigation happens on main thread, after the current frame is built
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _navigateToRoute(exchangedToken, router, ref);
    });
  } catch (e) {
    AppLogger.log.e('Error handling deep link: $e');
    // if (context.mounted) {
    //   ScaffoldMessenger.of(context).showSnackBar(
    //     SnackBar(
    //       content: Text("ورود از طریق سایت ناموفق بود."),
    //       behavior: SnackBarBehavior.floating,
    //       showCloseIcon: true,
    //     ),
    //   );
    // }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      router.go('/login');
    });
  }
}

/// Navigates to the appropriate route based on the token.
///
/// - [token]: The token.
/// - [router]: The go router.
/// - [ref]: The widget ref.
Future<void> _navigateToRoute(
  String? token,
  GoRouter router,
  WidgetRef ref,
) async {
  if (token != null && token.isNotEmpty) {
    // Store token securely using AuthService
    await AuthService.storeToken(token);

    AppLogger.log.d('DeepLink: Navigating to dashboard');
    final authNotifier = ref.read(authStateProvider.notifier);
    authNotifier.checkLoginStatus(); // Update auth state
    router.go('/dashboard');
  } else {
    AppLogger.log.w('DeepLink: Navigating to login due to invalid token');
    // Optionally clear invalid token
    await AuthService.deleteToken();
    router.go('/login');
  }
}
