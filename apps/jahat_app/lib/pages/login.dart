import 'dart:async';

import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/main.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';
import 'package:jahat/widgets/duo_3d_action_button.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';

/// A page that allows users to log in with interactive rigged Hodhod mascot animations.
class LoginPage extends ConsumerStatefulWidget {
  /// Creates a [LoginPage].
  const LoginPage({super.key});

  @override
  LoginPageState createState() => LoginPageState();
}

/// The state for the [LoginPage].
class LoginPageState extends ConsumerState<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _mobileController = TextEditingController();
  final _otpController = TextEditingController();

  late final HodhodController _hodhodController;

  // UI state
  bool _isRequestingOtp = false; // true while waiting for OTP request
  bool _isVerifyingOtp = false; // true while verifying OTP
  bool _otpSent = false; // whether OTP was requested successfully
  String? _errorMessage;

  Timer? _timer;
  int _secondsRemaining = 120;
  bool _canResendOtp = false;

  /// Normalizes Persian and Arabic digits to standard ASCII digits.
  String _normalizeDigits(String input) {
    const persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    const arabic = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    String result = input;
    for (int i = 0; i < 10; i++) {
      result = result.replaceAll(persian[i], '$i').replaceAll(arabic[i], '$i');
    }
    return result;
  }

  @override
  void initState() {
    super.initState();
    _hodhodController = HodhodController(
      initialPose: HodhodPose.wave,
      initialSpeech: 'سلام رفیق! شماره موبایلت رو وارد کن تا وارد بشیم 👋',
    );
  }

  void _startOtpTimer() {
    _timer?.cancel();
    setState(() {
      _secondsRemaining = 120;
      _canResendOtp = false;
    });

    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_secondsRemaining > 1) {
        setState(() {
          _secondsRemaining--;
        });
      } else {
        timer.cancel();
        setState(() {
          _secondsRemaining = 0;
          _canResendOtp = true;
          _errorMessage = 'کد تأیید منقضی شد. لطفاً کد جدید دریافت کنید.';
        });
        _hodhodController.setPose(
          HodhodPose.curious,
          speech: 'کد تأیید منقضی شد! دکمه ارسال مجدد رو بزن 🤔',
        );
      }
    });
  }

  String get _timerString {
    final minutes = (_secondsRemaining ~/ 60).toString().padLeft(2, '0');
    final seconds = (_secondsRemaining % 60).toString().padLeft(2, '0');
    return '$minutes:$seconds';
  }

  Future<void> _resendOtp() async {
    _otpController.clear();
    await _requestOtp();
  }

  /// Requests an OTP for the provided mobile number.
  Future<void> _requestOtp() async {
    final phone = _normalizeDigits(_mobileController.text.trim());
    if (phone.isEmpty) {
      setState(() {
        _errorMessage = 'لطفاً شماره موبایل را وارد کنید.';
      });
      _hodhodController.setPose(
        HodhodPose.curious,
        speech: 'لطفاً شماره موبایلت رو وارد کن! 🤔',
      );
      return;
    }

    if (!RegExp(r'^09\d{9}$').hasMatch(phone)) {
      setState(() {
        _errorMessage =
            'لطفاً شماره موبایل معتبر ۱۱ رقمی وارد کنید (مثال: 09123456789).';
      });
      _hodhodController.setPose(
        HodhodPose.curious,
        speech: 'شماره موبایل وارد شده معتبر نیست! 🤔',
      );
      return;
    }

    setState(() {
      _isRequestingOtp = true;
      _errorMessage = null;
    });
    _hodhodController.setPose(
      HodhodPose.talk,
      speech: 'در حال ارسال کد تأیید برای شماره شما... 💬',
    );

    try {
      await ref.read(apiServiceProvider).requestOtp(phone);
      if (!mounted) return;
      setState(() {
        _otpSent = true;
      });
      _startOtpTimer();
      _hodhodController.setPose(
        HodhodPose.point,
        speech: 'کد ۶ رقمی پیامک شد! اینجا واردش کن 👉',
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorMessage = 'خطا در ارسال کد. دوباره تلاش کنید.';
      });
      _hodhodController.tickle(
        speech: 'ارسال کد با خطا مواجه شد. لطفاً دوباره تلاش کنید! ❓',
      );
    } finally {
      if (mounted) {
        setState(() {
          _isRequestingOtp = false;
        });
      }
    }
  }

  /// Verifies the OTP and stores the token.
  Future<void> _verifyOtp() async {
    if (_canResendOtp || _secondsRemaining <= 0) {
      setState(() {
        _errorMessage = 'کد تأیید منقضی شده است. لطفاً کد جدید دریافت کنید.';
      });
      _hodhodController.setPose(
        HodhodPose.curious,
        speech: 'کد تأیید منقضی شده، لطفاً کد جدید دریافت کن! 🤔',
      );
      return;
    }

    final phone = _normalizeDigits(_mobileController.text.trim());
    final otpStr = _normalizeDigits(_otpController.text.trim());

    if (otpStr.isEmpty) {
      setState(() {
        _errorMessage = 'لطفاً کد ارسالی را وارد کنید.';
      });
      _hodhodController.setPose(
        HodhodPose.point,
        speech: 'لطفاً کد ارسالی را وارد کن 👉',
      );
      return;
    }

    if (!RegExp(r'^\d{4,6}$').hasMatch(otpStr)) {
      setState(() {
        _errorMessage = 'کد تأیید باید ۴ تا ۶ رقم عددی باشد.';
      });
      _hodhodController.setPose(
        HodhodPose.curious,
        speech: 'کد تأیید باید ۴ تا ۶ رقم باشد! 🤔',
      );
      return;
    }

    setState(() {
      _isVerifyingOtp = true;
      _errorMessage = null;
    });
    _hodhodController.setPose(
      HodhodPose.reading,
      speech: 'دارم کد ارسالی رو با سیستم بررسی می‌کنم... 🤓',
    );

    try {
      final response = await ref
          .read(apiServiceProvider)
          .verifyOtp(phone, otpStr);

      final token =
          response['token'] ??
          response['access_token'] ??
          response['exchange_token'];

      if (token != null && token is String && token.isNotEmpty) {
        _hodhodController.celebrate(
          speech: 'ایول! ورود با موفقیت انجام شد! خوش آمدی 🎉',
        );

        await AuthService.storeToken(token);
        final authNotifier = ref.read(authStateProvider.notifier);
        await authNotifier.checkLoginStatus();

        await Future.delayed(const Duration(milliseconds: 650));
        if (!mounted) return;

        final router = ref.read(routerProvider);
        router.go('/dashboard');
      } else {
        if (!mounted) return;
        setState(() {
          _errorMessage = 'کد نامعتبر است یا خطایی رخ داده.';
        });
        _hodhodController.tickle(
          speech: 'کد نامعتبره! دوباره با دقت واردش کن! ❓',
        );
      }
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorMessage = 'تایید کد با خطا مواجه شد. دوباره تلاش کنید.';
      });
      _hodhodController.tickle(
        speech: 'تایید کد با خطا مواجه شد، دوباره امتحان کن! ❓',
      );
    } finally {
      if (mounted) {
        setState(() {
          _isVerifyingOtp = false;
        });
      }
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _mobileController.dispose();
    _otpController.dispose();
    _hodhodController.dispose();
    super.dispose();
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
                constraints: const BoxConstraints(maxWidth: 420),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    // Interactive Rigged Hodhod Mascot Animation
                    HodhodAnimationWidget(
                      controller: _hodhodController,
                      size: 210,
                      showSpeechBubble: true,
                      enableEyeTracking: true,
                      enableTapToTickle: true,
                      tooltip: 'هدهد را لمس کنید',
                      onTap: () {
                        _hodhodController.tickle(speech: 'هههه قلقلکم اومد! ✨');
                      },
                    ),
                    const SizedBox(height: 16),

                    const Text(
                      'ورود به پنل کاربری',
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const SizedBox(height: 12),
                    if (_errorMessage != null)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 12.0),
                        child: Text(
                          _errorMessage!,
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            color: Colors.red,
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                          ),
                          textAlign: TextAlign.center,
                        ),
                      ),
                    Form(
                      key: _formKey,
                      child: Column(
                        children: [
                          // Mobile input
                          TextFormField(
                            controller: _mobileController,
                            decoration: const InputDecoration(
                              labelText: 'شماره موبایل',
                              hintText: '09xxxxxxxxx',
                              prefixIcon: Icon(Icons.phone_android_rounded),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.all(
                                  Radius.circular(14),
                                ),
                              ),
                            ),
                            keyboardType: TextInputType.phone,
                          ),
                          const SizedBox(height: 14),

                          // If OTP was sent, show OTP input
                          if (_otpSent) ...[
                            TextFormField(
                              controller: _otpController,
                              decoration: const InputDecoration(
                                labelText: 'کد تأیید',
                                hintText: 'کد ۶ رقمی پیامک شده',
                                prefixIcon: Icon(Icons.lock_clock_rounded),
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.all(
                                    Radius.circular(14),
                                  ),
                                ),
                              ),
                              keyboardType: TextInputType.number,
                            ),
                            const SizedBox(height: 14),
                          ],

                          // Primary Duolingo 3D Tactile Action Button
                          Duo3DActionButton.primary(
                            label: _otpSent ? 'تایید کد' : 'ارسال کد',
                            icon: _otpSent
                                ? Icons.check_circle_outline_rounded
                                : Icons.login_rounded,
                            isLoading: _isRequestingOtp || _isVerifyingOtp,
                            onTap: (_isRequestingOtp || _isVerifyingOtp)
                                ? null
                                : (_otpSent ? _verifyOtp : _requestOtp),
                          ),
                          const SizedBox(height: 12),

                          // Secondary Duolingo 3D Tactile Outline Button
                          Duo3DActionButton.outline(
                            label: _otpSent ? 'تغییر شماره موبایل' : 'بازگشت',
                            icon: _otpSent
                                ? Icons.edit_rounded
                                : Icons.arrow_back_rounded,
                            onTap: () {
                              if (_otpSent) {
                                _timer?.cancel();
                                setState(() {
                                  _otpSent = false;
                                  _otpController.clear();
                                  _canResendOtp = false;
                                  _errorMessage = null;
                                  _secondsRemaining = 120;
                                });
                                _hodhodController.setPose(
                                  HodhodPose.wave,
                                  speech: 'شماره موبایلت رو ویرایش کن 👋',
                                );
                              } else {
                                final router = ref.read(routerProvider);
                                router.go('/welcome');
                              }
                            },
                          ),

                          if (_otpSent) ...[
                            const SizedBox(height: 16),
                            if (!_canResendOtp)
                              Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  const Icon(
                                    Icons.timer_outlined,
                                    size: 16,
                                    color: Colors.grey,
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    'ارسال مجدد کد تا $_timerString',
                                    style: const TextStyle(
                                      fontFamily: 'IRANSans',
                                      fontSize: 13,
                                      color: Colors.grey,
                                    ),
                                  ),
                                ],
                              )
                            else
                              TextButton(
                                onPressed: _isRequestingOtp ? null : _resendOtp,
                                child: const Text(
                                  'ارسال مجدد کد',
                                  style: TextStyle(
                                    fontFamily: 'IRANYekan',
                                    fontSize: 14,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF4788F2),
                                  ),
                                ),
                              ),
                          ],
                        ],
                      ),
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
