import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter_wake_word/flutter_wake_word.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:speech_to_text/speech_recognition_result.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:window_to_front/window_to_front.dart';

export 'package:flutter_wake_word/flutter_wake_word.dart';

import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/config/routes/app_routes.dart';
import 'package:jahat/services/ai/ai_speech_service.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/services/notification_service.dart';
import 'package:jahat/services/voice/app_lifecycle_tracker.dart';
import 'package:jahat/services/voice/wake_word_background_task.dart';
import 'package:jahat/services/voice/wake_word_matcher.dart';

/// State of wake word detection service.
class WakeWordState {
  final bool isEnabled;
  final bool isListening;
  final bool isTriggered;
  final bool isPaused;
  final String? lastDetectedPhrase;
  final String? lastPrompt;
  final String? lastNavigationTarget;
  final String? error;

  const WakeWordState({
    this.isEnabled = false,
    this.isListening = false,
    this.isTriggered = false,
    this.isPaused = false,
    this.lastDetectedPhrase,
    this.lastPrompt,
    this.lastNavigationTarget,
    this.error,
  });

  WakeWordState copyWith({
    bool? isEnabled,
    bool? isListening,
    bool? isTriggered,
    bool? isPaused,
    String? lastDetectedPhrase,
    String? lastPrompt,
    String? lastNavigationTarget,
    String? error,
  }) {
    return WakeWordState(
      isEnabled: isEnabled ?? this.isEnabled,
      isListening: isListening ?? this.isListening,
      isTriggered: isTriggered ?? this.isTriggered,
      isPaused: isPaused ?? this.isPaused,
      lastDetectedPhrase: lastDetectedPhrase ?? this.lastDetectedPhrase,
      lastPrompt: lastPrompt ?? this.lastPrompt,
      lastNavigationTarget: lastNavigationTarget ?? this.lastNavigationTarget,
      error: error,
    );
  }
}

/// Controller continuously listening for "جهت بیدار" wake phrase.
// ponytail: local native speech_to_text loop, custom Vosk acoustic model fallback added when offline pack supported
class WakeWordNotifier extends AppNotifier<WakeWordState> {
  static const String prefKey = 'jahat_wake_word_enabled';
  static const String legacyPrefKey = 'rami_wake_word_enabled';

  static bool get isWindows =>
      !kIsWeb &&
      Platform.isWindows &&
      !Platform.environment.containsKey('FLUTTER_TEST');

  final SpeechToText _speech;
  final void Function(String prompt)? _onWakeCallback;
  KeyWordFlutterPC? _flutterWakeWordDetector;
  StreamSubscription<Map<String, dynamic>>? _flutterWakeWordSub;

  bool _isInitialized = false;
  bool _isPaused = false;
  Timer? _rearmTimer;
  Timer? _triggerResetTimer;
  final StreamController<WakeWordMatchResult> _wakeEventController =
      StreamController<WakeWordMatchResult>.broadcast();

  WakeWordNotifier({
    SpeechToText? speech,
    KeyWordFlutterPC? flutterWakeWordDetector,
    void Function(String prompt)? onWake,
  }) : _speech = speech ?? SpeechToText(),
       _onWakeCallback = onWake {
    if (flutterWakeWordDetector != null) {
      _flutterWakeWordDetector = flutterWakeWordDetector;
    }
  }

  Stream<WakeWordMatchResult> get wakeEvents => _wakeEventController.stream;
  bool get isPaused => _isPaused;
  KeyWordFlutterPC? get flutterWakeWordDetector => _flutterWakeWordDetector;

  @override
  WakeWordState build() {
    try {
      ref.onDispose(() {
        _rearmTimer?.cancel();
        _triggerResetTimer?.cancel();
        _wakeEventController.close();
        _flutterWakeWordSub?.cancel();
        _flutterWakeWordDetector?.destroyInstance().catchError((_) {});
        _stopListening();
      });
    } catch (_) {}

    if (!isWindows) {
      _loadInitialPreference();
    }
    return const WakeWordState();
  }

  Future<void> _loadInitialPreference() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final enabled =
          prefs.getBool(prefKey) ?? prefs.getBool(legacyPrefKey) ?? false;
      if (enabled) {
        await setEnabled(true);
      }
    } catch (_) {}
  }

  /// Sets native audio session TTS active state in flutter_wake_word.
  void setTtsActive(bool active) {
    _flutterWakeWordDetector?.setTTSActive(active).catchError((_) => false);
  }

  /// Temporarily pauses wake-word listening (e.g. while voice recording is active).
  void pauseListening({String? reason}) {
    _isPaused = true;
    _rearmTimer?.cancel();
    _triggerResetTimer?.cancel();
    unawaited(_stopListening());
    _flutterWakeWordDetector
        ?.pauseDetection(stopMic: true)
        .catchError((_) => false);
    _flutterWakeWordDetector?.setTTSActive(true).catchError((_) => false);
    state = state.copyWith(isPaused: true, isListening: false);
  }

  /// Resumes wake-word listening once voice recording / pet interaction ends.
  void resumeListening() {
    _isPaused = false;
    state = state.copyWith(isPaused: false);
    _flutterWakeWordDetector?.unPauseDetection().catchError((_) => false);
    _flutterWakeWordDetector?.setTTSActive(false).catchError((_) => false);
    if (!isWindows && state.isEnabled && !state.isTriggered) {
      _scheduleRearm(delayMs: 1500);
    }
  }

  /// Consumes active trigger so UI components don't repeatedly re-react.
  void consumeTrigger() {
    _triggerResetTimer?.cancel();
    state = state.copyWith(isTriggered: false);
  }

  /// Toggles wake-word listening on or off.
  Future<void> setEnabled(bool enabled) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(prefKey, enabled);
    } catch (_) {}

    state = state.copyWith(isEnabled: enabled);

    if (isWindows) {
      // Wakeup disabled on Windows for now
      return;
    }

    if (enabled) {
      _isPaused = false;
      await _startListening();
      await WakeWordBackgroundService.start();
      _flutterWakeWordDetector?.startForegroundService().catchError((_) {});
    } else {
      _isPaused = false;
      await _stopListening();
      await WakeWordBackgroundService.stop();
      _flutterWakeWordDetector?.stopForegroundService().catchError((_) {});
    }
  }

  Future<void> _startListening() async {
    // Wakeup is disabled on Windows for now
    if (isWindows) return;

    if (!state.isEnabled || _isPaused || state.isTriggered) return;

    // Initialize and run native flutter_wake_word on supported platforms
    if (!kIsWeb && (Platform.isAndroid || Platform.isIOS)) {
      try {
        _flutterWakeWordDetector ??= createKeyWordFlutterPCInstance(
          'jahat_bidar',
          isSticky: true,
        );
        _flutterWakeWordSub ??= _flutterWakeWordDetector!
            .onKeywordDetectionEvent()
            .listen((event) {
              if (_isPaused || state.isTriggered) return;
              final phrase = (event['phrase'] ?? event['model'] ?? 'جهت بیدار')
                  .toString();
              final match = WakeWordMatcher.match(phrase, allowShortName: true);
              if (match.isMatched) {
                _onWakeWordDetected(match);
              } else {
                _onWakeWordDetected(
                  WakeWordMatchResult(
                    isMatched: true,
                    matchedPhrase: phrase,
                    remainderText: '',
                  ),
                );
              }
            });
        await _flutterWakeWordDetector?.startKeywordDetection(
          'jahat_bidar',
          0.7,
        );
      } catch (_) {}
    }

    if (!kIsWeb && Platform.environment.containsKey('FLUTTER_TEST')) {
      state = state.copyWith(isListening: true, error: null);
      return;
    }

    try {
      if (!_isInitialized) {
        _isInitialized = await _speech.initialize(
          onError: (error) {
            state = state.copyWith(error: error.errorMsg, isListening: false);
            if (!_isPaused && state.isEnabled && !state.isTriggered) {
              _scheduleRearm(delayMs: 4000);
            }
          },
          onStatus: (status) {
            if (status == 'notListening' || status == 'done') {
              state = state.copyWith(isListening: false);
              if (!_isPaused && state.isEnabled && !state.isTriggered) {
                _scheduleRearm(delayMs: 2500);
              }
            } else if (status == 'listening') {
              state = state.copyWith(isListening: true);
            }
          },
        );
      }

      if (!_isInitialized) {
        state = state.copyWith(
          error: 'Speech recognition initialization failed',
          isListening: false,
        );
        return;
      }

      if (_isPaused || !state.isEnabled || state.isTriggered) return;

      state = state.copyWith(isListening: true, error: null);

      String localeId = 'fa_IR';
      if (!kIsWeb && Platform.isWindows) {
        try {
          final locales = await _speech.locales();
          final hasFa = locales.any(
            (l) => l.localeId.toLowerCase().startsWith('fa'),
          );
          if (!hasFa && locales.isNotEmpty) {
            final sys = await _speech.systemLocale();
            localeId = sys?.localeId ?? locales.first.localeId;
          }
        } catch (_) {}
      }

      await _speech.listen(
        onResult: _handleSpeechResult,
        listenOptions: SpeechListenOptions(
          localeId: localeId,
          listenMode: ListenMode.dictation,
          pauseFor: const Duration(seconds: 30),
          listenFor: const Duration(hours: 1),
          cancelOnError: false,
          partialResults: true,
        ),
      );
    } catch (e) {
      state = state.copyWith(isListening: false, error: e.toString());
      if (!_isPaused && state.isEnabled && !state.isTriggered) {
        _scheduleRearm(delayMs: 4000);
      }
    }
  }

  void _handleSpeechResult(SpeechRecognitionResult result) {
    if (_isPaused || state.isTriggered) return;
    final words = result.recognizedWords;
    if (words.trim().isNotEmpty) {
      final match = WakeWordMatcher.match(words, allowShortName: true);
      if (match.isMatched) {
        _onWakeWordDetected(match);
        return;
      }
    }

    for (final alt in result.alternates) {
      final altWords = alt.recognizedWords;
      if (altWords.trim().isNotEmpty) {
        final altMatch = WakeWordMatcher.match(altWords, allowShortName: true);
        if (altMatch.isMatched) {
          _onWakeWordDetected(altMatch);
          return;
        }
      }
    }
  }

  /// Triggered when "جهت بیدار" is detected.
  Future<void> _onWakeWordDetected(WakeWordMatchResult match) async {
    HapticFeedback.heavyImpact();

    // Immediately pause so speech_to_text releases mic for pet agent!
    _isPaused = true;
    _rearmTimer?.cancel();
    _triggerResetTimer?.cancel();

    final isAppOpened = AppLifecycleTracker.instance.isForeground;
    final targetRoute = isAppOpened ? '/roadmap' : '/voice-overlay';

    state = state.copyWith(
      isTriggered: true,
      isPaused: true,
      isListening: false,
      lastDetectedPhrase: match.matchedPhrase,
      lastPrompt: match.remainderText,
      lastNavigationTarget: targetRoute,
    );

    _wakeEventController.add(match);

    // Stop active listening to fully release audio device
    await _stopListening();
    try {
      await _flutterWakeWordDetector
          ?.pauseDetection(stopMic: true)
          .catchError((_) => false);
    } catch (_) {}

    // If app is closed / in background, bring window to front
    if (!isAppOpened) {
      if (!kIsWeb &&
          Platform.isWindows &&
          !Platform.environment.containsKey('FLUTTER_TEST')) {
        try {
          unawaited(WindowToFront.activate());
          unawaited(
            NotificationService().showNotification(
              title: 'جهت‌یار هوشمند',
              body: 'جهت‌یار بیدار شد! در حال گوش دادن به شما...',
            ),
          );
        } catch (_) {}
      }
    }

    // Direct navigation:
    try {
      final navContext = rootNavigatorKey.currentContext;
      if (navContext != null && navContext.mounted) {
        GoRouter.of(navContext).go(targetRoute);
      }
    } catch (_) {}

    // Wake up Mascot if mounted in Riverpod container
    try {
      final mascot = refOrNull?.read(mascotControllerProvider.notifier);
      mascot?.react(
        MascotState.greeting,
        speechText: 'بیدارم رفیق! بگو گوش می‌دم...',
        autoExitDuration: const Duration(seconds: 4),
      );
    } catch (_) {}

    // Play wake greeting voice
    try {
      final tts = refOrNull?.read(ttsServiceProvider);
      unawaited(tts?.speak('بیدارم رفیق!'));
    } catch (_) {}

    // Notify registered callback
    _onWakeCallback?.call(match.remainderText);

    // Safety timeout: if pet agent is never consumed within 20s, resume
    _triggerResetTimer = Timer(const Duration(seconds: 20), () {
      if (_isPaused && state.isTriggered) {
        consumeTrigger();
        resumeListening();
      }
    });
  }

  void _scheduleRearm({int delayMs = 2500}) {
    if (!state.isEnabled || _isPaused || state.isTriggered) return;
    _rearmTimer?.cancel();
    _rearmTimer = Timer(Duration(milliseconds: delayMs), () {
      if (state.isEnabled &&
          !_isPaused &&
          !state.isListening &&
          !state.isTriggered) {
        _startListening();
      }
    });
  }

  Future<void> _stopListening() async {
    _rearmTimer?.cancel();
    try {
      await _speech.stop();
      await _speech.cancel();
    } catch (_) {}
    try {
      await _flutterWakeWordDetector
          ?.stopKeywordDetection('jahat_bidar')
          .catchError((_) => false);
    } catch (_) {}
    state = state.copyWith(isListening: false);
  }

  /// For testing or manual triggers
  Future<void> triggerManualWake([String prompt = '']) async {
    await _onWakeWordDetected(
      WakeWordMatchResult(
        isMatched: true,
        matchedPhrase: 'جهت بیدار',
        remainderText: prompt,
      ),
    );
  }
}

/// Riverpod provider for [WakeWordNotifier].
final wakeWordProvider = NotifierProvider<WakeWordNotifier, WakeWordState>(
  WakeWordNotifier.new,
);
