import 'package:jahat/utils/env.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:go_router/go_router.dart';

/// A page that welcomes the user to the application.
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
              Image.asset(
                'assets/images/welcome.png',
                width: 300,
                height: 300,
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
                  style: TextStyle(
                    fontSize: 14,
                    color: Colors.black54,
                  ),
                  textAlign: TextAlign.center,
                ),
              ),
              const SizedBox(height: 10),
              // Sign Up Button
              ElevatedButton(
                onPressed: () async {
                  context.go('/login');
                  final String siteUrl = Env.get('MAIN_SITE_URL');
                  // ورود به صفحه ورود وب
                  final url = Uri.parse('$siteUrl/auth/login');
                  if (await canLaunchUrl(url)) {
                    await launchUrl(url);
                  } else {
                    throw 'عدم امکان باز کردن $url';
                  }
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF4788F2),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 80, vertical: 14),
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
              // Log In Button
              TextButton(
                onPressed: () async {
                  // ورود به صفحه ورود وب
                  final String siteUrl = Env.get('MAIN_SITE_URL');
                  final url = Uri.parse('$siteUrl/auth/register');
                  if (await canLaunchUrl(url)) {
                    await launchUrl(url);
                  } else {
                    throw 'عدم امکان باز کردن $url';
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
