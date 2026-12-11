import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:jahat/utils/env.dart';
import 'package:jahat/widgets/duo_3d_action_button.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';
import 'package:url_launcher/url_launcher.dart';

/// Legacy alias for backward compatibility.
typedef HodhodAnimState = HodhodPose;

/// A page that welcomes the user to the application with the Duolingo-inspired
/// interactive rigged Hodhod mascot animation.
class WelcomePage extends StatefulWidget {
  /// Creates a [WelcomePage].
  const WelcomePage({super.key});

  @override
  State<WelcomePage> createState() => _WelcomePageState();
}

class _WelcomePageState extends State<WelcomePage> {
  late final HodhodController _hodhodController;

  @override
  void initState() {
    super.initState();
    _hodhodController = HodhodController(
      initialPose: HodhodPose.wave,
      initialSpeech: HodhodPose.wave.defaultSpeech,
    );
  }

  @override
  void dispose() {
    _hodhodController.dispose();
    super.dispose();
  }

  Future<void> _launchExternalRegister() async {
    final String siteUrl = Env.get('MAIN_SITE_URL');
    if (siteUrl.isNotEmpty) {
      final url = Uri.tryParse('$siteUrl/register');
      if (url != null &&
          (url.isScheme('http') || url.isScheme('https')) &&
          await canLaunchUrl(url)) {
        await launchUrl(url, mode: LaunchMode.externalApplication);
        return;
      }
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'ثبت‌نام وب در دسترس نبود؛ می‌توانید با شماره موبایل همین‌جا ثبت‌نام کنید.',
            style: TextStyle(fontFamily: 'IRANSans'),
          ),
        ),
      );
    }
  }

  Future<void> _handleRegisterTap() async {
    _hodhodController.react(
      speech: 'ایول! ✨ بریم برای ساختن حساب کاربری جدیدت!',
    );

    if (!mounted) return;

    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Container(
            margin: const EdgeInsets.all(16),
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.14),
                  blurRadius: 24,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: SafeArea(
              top: false,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: Colors.black12,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Icon(
                    Icons.person_add_alt_1_rounded,
                    size: 40,
                    color: Color(0xFF4788F2),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'ساخت حساب کاربری جدید',
                    style: TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF0F172A),
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'برای ثبت‌نام سریع نیازی به رمز عبور نیست؛ کافی است شماره موبایل خود را وارد کنید و کد تأیید پیامکی بگیرید.',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 13.5,
                      color: Color(0xFF475569),
                      height: 1.6,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 20),
                  Duo3DActionButton.primary(
                    label: 'ثبت‌نام سریع با شماره موبایل',
                    icon: Icons.phone_android_rounded,
                    onTap: () {
                      Navigator.of(ctx).pop();
                      if (mounted) {
                        context.go('/login');
                      }
                    },
                  ),
                  const SizedBox(height: 10),
                  TextButton.icon(
                    onPressed: () {
                      Navigator.of(ctx).pop();
                      unawaited(_launchExternalRegister());
                    },
                    icon: const Icon(Icons.open_in_new_rounded, size: 18),
                    label: const Text(
                      'ثبت‌نام در وب‌سایت',
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: const Color.fromARGB(255, 244, 245, 249),
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(
                horizontal: 20.0,
                vertical: 16.0,
              ),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 460),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    // 1 & 2. Unified Hodhod Animation Mascot Stage with Speech Bubble
                    HodhodAnimationWidget(
                      controller: _hodhodController,
                      size: 280,
                      showSpeechBubble: true,
                      enableEyeTracking: true,
                      enableTapToTickle: true,
                      tooltip: 'هدهد را لمس کنید',
                      onTap: () {
                        _hodhodController.react(
                          speech: 'هورااا! 🎉 به اپلیکیشن آموزشی خوش آمدی!',
                        );
                      },
                    ),
                    const SizedBox(height: 20),

                    // 3. Welcome Heading & Subtitle
                    const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 8.0),
                      child: Text(
                        'به سوپر اپلیکیشن جهت خوش آمدید',
                        style: TextStyle(
                          fontFamily: 'IRANYekan',
                          fontSize: 22,
                          fontWeight: FontWeight.w900,
                          color: Color(0xFF0F172A),
                          height: 1.35,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 12.0),
                      child: Text(
                        'با جهت، جهت بگیرید.',
                        style: TextStyle(
                          fontFamily: 'IRANSans',
                          fontSize: 13.5,
                          color: Color(0xFF475569),
                          height: 1.6,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                    const SizedBox(height: 22),

                    // 4. Login Button (Duolingo 3D Tactile Primary Button)
                    Duo3DActionButton.primary(
                      label: 'ورود',
                      icon: Icons.login_rounded,
                      onTap: () {
                        HapticFeedback.mediumImpact();
                        context.go('/login');
                      },
                    ),
                    const SizedBox(height: 12),

                    // 5. Register Button (Duolingo 3D Tactile Outline Button)
                    Duo3DActionButton.outline(
                      label: 'ثبت نام',
                      icon: Icons.person_add_alt_1_rounded,
                      onTap: _handleRegisterTap,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
