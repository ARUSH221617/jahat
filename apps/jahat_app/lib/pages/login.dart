import 'dart:async';
import 'package:flutter/material.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/main.dart';
import 'package:jahat/config/providers/auth_state_provider.dart'; // Import authStateProvider
import 'package:jahat/services/api.dart';
import 'package:jahat/services/auth_service.dart';

/// A page that allows users to log in.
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

  // UI state
  bool _isRequestingOtp = false; // true while waiting for OTP request
  bool _isVerifyingOtp = false; // true while verifying OTP
  bool _otpSent = false; // whether OTP was requested successfully
  String? _errorMessage;

  Timer? _timer;
  int _secondsRemaining = 120;
  bool _canResendOtp = false;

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
    if (_mobileController.text.isEmpty) {
      setState(() {
        _errorMessage = 'لطفاً شماره موبایل را وارد کنید.';
      });
      return;
    }

    setState(() {
      _isRequestingOtp = true;
      _errorMessage = null;
    });

    try {
      await ref.read(apiServiceProvider).requestOtp(_mobileController.text);
      // API may return {"message": "otp sent"} or similar. We only need to know it's ok.
      if (!mounted) return;
      setState(() {
        _otpSent = true;
      });
      _startOtpTimer();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorMessage = 'خطا در ارسال کد. دوباره تلاش کنید.';
      });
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
      return;
    }

    if (_otpController.text.isEmpty) {
      setState(() {
        _errorMessage = 'لطفاً کد ارسالی را وارد کنید.';
      });
      return;
    }

    setState(() {
      _isVerifyingOtp = true;
      _errorMessage = null;
    });

    try {
      final otpInt = int.tryParse(_otpController.text);
      if (otpInt == null) throw Exception('Invalid OTP');

      final response = await ref.read(apiServiceProvider).verifyOtp(
            _mobileController.text,
            otpInt,
          );

      // Response may contain either 'token' (JWT) or 'exchange_token'.
      final token = response['token'] ??
          response['access_token'] ??
          response['exchange_token'];

      if (token != null && token is String && token.isNotEmpty) {
        // If it's an exchange token, other parts of the app expect exchange flow
        // but AuthService.storeToken expects final token. To be safe, store whatever
        // token we receive — deep links and other code will call exchangeToken when needed.
        await AuthService.storeToken(token);

        final authNotifier = ref.read(authStateProvider.notifier);
        authNotifier.checkLoginStatus();
        final router = ref.read(routerProvider);
        router.go('/dashboard');
      } else {
        setState(() {
          _errorMessage = 'کد نامعتبر است یا خطایی رخ داده.';
        });
      }
    } catch (e) {
      setState(() {
        _errorMessage = 'تایید کد با خطا مواجه شد. دوباره تلاش کنید.';
      });
    } finally {
      setState(() {
        _isVerifyingOtp = false;
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _mobileController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color.fromARGB(255, 244, 245, 249),
      body: SafeArea(
        child: SingleChildScrollView(
          child: Padding(
            padding: const EdgeInsets.all(16.0),
            // child: SingleChildScrollView(
              child: Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Image.asset(
                      'assets/images/login.png',
                      width: 480,
                      height: 270,
                    ),
                    const Text(
                      'ورود به پنل کاربری',
                      style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 12),
                    if (_errorMessage != null)
                      Text(
                        _errorMessage!,
                        style: const TextStyle(color: Colors.red, fontSize: 14),
                      ),
                    const SizedBox(height: 12),
                    Form(
                      key: _formKey,
                      child: Column(
                        children: [
                          // Mobile input
                          TextFormField(
                            controller: _mobileController,
                            decoration: const InputDecoration(
                              labelText: 'شماره موبایل',
                              border: OutlineInputBorder(),
                            ),
                            keyboardType: TextInputType.phone,
                          ),
                          const SizedBox(height: 12),
          
                          // If OTP was sent, show OTP input
                          if (_otpSent) ...[
                            TextFormField(
                              controller: _otpController,
                              decoration: const InputDecoration(
                                labelText: 'کد تأیید',
                                border: OutlineInputBorder(),
                              ),
                              keyboardType: TextInputType.number,
                            ),
                            const SizedBox(height: 12),
                          ],
          
                          const SizedBox(height: 4),
          
                          ElevatedButton(
                            onPressed: _otpSent
                                ? (_isVerifyingOtp ? null : _verifyOtp)
                                : (_isRequestingOtp ? null : _requestOtp),
                            style: ElevatedButton.styleFrom(
                              minimumSize: const Size(double.infinity, 50),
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
                            child: (_isRequestingOtp || _isVerifyingOtp)
                                ? const CircularProgressIndicator(
                                    color: Colors.white,
                                  )
                                : Text(
                                    _otpSent ? 'تایید کد' : 'ارسال کد',
                                    style: const TextStyle(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w700,
                                      color: Colors.white,
                                    ),
                                  ),
                          ),

                          if (_otpSent) ...[
                            const SizedBox(height: 16),
                            // ponytail: static 120s countdown; upgrade to server-sent ttl when api returns expiry duration.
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
            // ),
          ),
        ),
      ),
    );
  }
}
