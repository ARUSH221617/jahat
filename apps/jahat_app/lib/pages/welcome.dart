import 'package:jahat/utils/env.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:go_router/go_router.dart';
import 'package:rive/rive.dart';

/// A page that welcomes the user to the application with the Hodhod mascot animation.
class WelcomePage extends StatelessWidget {
  /// Creates a [WelcomePage].
  const WelcomePage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color.fromARGB(255, 244, 245, 249),
      body: SafeArea(
        child: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              SizedBox(
                width: 300,
                height: 300,
                child: RiveWidgetBuilder(
                  fileLoader: FileLoader.fromAsset(
                    'assets/images/hodhod_welcome.riv',
                    riveFactory: Factory.flutter,
                  ),
                  stateMachineSelector: const StateMachineNamed(
                    'State Machine 1',
                  ),
                  builder: (context, state) => switch (state) {
                    RiveLoaded(:final controller) => GestureDetector(
                      onTap: () {
                        // ignore: deprecated_member_use
                        controller.stateMachine.trigger('wave')?.fire();
                      },
                      child: Tooltip(
                        message: 'هدهد را لمس کنید',
                        child: RiveWidget(
                          controller: controller,
                          fit: Fit.contain,
                        ),
                      ),
                    ),
                    RiveLoading() => Image.asset(
                      'assets/images/welcome.png',
                      width: 300,
                      height: 300,
                    ),
                    RiveFailed() => Image.asset(
                      'assets/images/welcome.png',
                      width: 300,
                      height: 300,
                    ),
                  },
                ),
              ),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 16.0),
                child: Text(
                  'به اپلیکیشن مرکز تخصصی زبان آمنه خوش آمدید',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                    color: Colors.black87,
                  ),
                  textAlign: TextAlign.center,
                ),
              ),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: 16.0),
                child: Text(
                  'با این برنامه می‌توانید برنامه کلاسی خود را مشاهده کنید، با معلمان خود گفتگو کنید و از سایر خدمات بهره‌مند شوید.',
                  style: TextStyle(fontSize: 14, color: Colors.black54),
                  textAlign: TextAlign.center,
                ),
              ),
              const SizedBox(height: 10),
              // Login Button
              ElevatedButton(
                onPressed: () {
                  context.go('/login');
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF4788F2),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 80,
                    vertical: 14,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  elevation: 0,
                ),
                child: const Text(
                  'ورود',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: Colors.white,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              // Register Button
              TextButton(
                onPressed: () async {
                  final String siteUrl = Env.get('MAIN_SITE_URL');
                  if (siteUrl.isNotEmpty) {
                    final url = Uri.tryParse('$siteUrl/register');
                    if (url != null &&
                        (url.isScheme('http') || url.isScheme('https')) &&
                        await canLaunchUrl(url)) {
                      await launchUrl(
                        url,
                        mode: LaunchMode.externalApplication,
                      );
                      return;
                    }
                  }
                  if (context.mounted) {
                    context.go('/login');
                  }
                },
                style: ButtonStyle(
                  backgroundColor: WidgetStateProperty.all(Colors.transparent),
                  overlayColor: WidgetStateProperty.all(Colors.transparent),
                  elevation: WidgetStateProperty.all(0),
                ),
                child: const Text(
                  'ثبت نام',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w300,
                    color: Color(0xFF4788F2),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
