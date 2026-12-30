import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:material_ui/material_ui.dart' show WidgetsBinding;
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

/// Provider for controlling whether WakeWordNotifier operates in simulated test mode.
final wakeWordTestModeProvider = Provider<bool>((ref) => false);

/// Provider to override Windows platform detection in tests.
final wakeWordWindowsOverrideProvider = Provider<bool?>((ref) => null);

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

  /// Global default test mode flag that can be set for test suites.
  static bool defaultTestMode = false;

  final SpeechToText _speech;
  final void Function(String prompt)? _onWakeCallback;
  final bool? _testModeOverride;
  final bool? _isWindowsOverride;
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
    bool? isTestMode,
    bool? isWindows,
  }) : _speech = speech ?? SpeechToText(),
       _onWakeCallback = onWake,
       _testModeOverride = isTestMode,
       _isWindowsOverride = isWindows {
    if (flutterWakeWordDetector != null) {
      _flutterWakeWordDetector = flutterWakeWordDetector;
    }
  }

  bool get isTestMode {
    if (_testModeOverride != null) return _testModeOverride;
    try {
      final fromRef = refOrNull?.read(wakeWordTestModeProvider);
      if (fromRef != null && fromRef) return true;
    } catch (_) {}
    if (defaultTestMode) return true;
    try {
      return WidgetsBinding.instance.runtimeType.toString().contains('Test');
    } catch (_) {
      return false;
    }
  }

  bool get isWindows {
    if (_isWindowsOverride != null) return _isWindowsOverride;
    try {
      final fromRef = refOrNull?.read(wakeWordWindowsOverrideProvider);
      if (fromRef != null) return fromRef;
    } catch (_) {}
    if (isTestMode) return false;
    return !kIsWeb && Platform.isWindows;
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
  Future<void> pauseListening({String? reason}) async {
    _isPaused = true;
    _rearmTimer?.cancel();
    _triggerResetTimer?.cancel();
    state = state.copyWith(isPaused: true, isListening: false);
    await _stopListening();
    await _flutterWakeWordDetector
        ?.pauseDetection(stopMic: true)
        .catchError((_) => false);
    if (_isPaused) {
      await _flutterWakeWordDetector
          ?.setTTSActive(true)
          .catchError((_) => false);
    }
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
      unawaited(
        _flutterWakeWordDetector?.startForegroundService().catchError((_) {}),
      );
    } else {
      _isPaused = false;
      await _stopListening();
      await WakeWordBackgroundService.stop();
      unawaited(
        _flutterWakeWordDetector?.stopForegroundService().catchError((_) {}),
      );
    }
  }

  Future<void> _startListening() async {
    // Wakeup is disabled on Windows for now
    if (isWindows) return;

    if (!state.isEnabled || _isPaused || state.isTriggered) return;

    if (isTestMode) {
      state = state.copyWith(isListening: true, error: null);
      return;
    }

    // On mobile platforms (Android/iOS), prioritize flutter_wake_word for keyword detection.
    // Do NOT start flutter_wake_word AND speech_to_text simultaneously to avoid audio focus contention.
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
        state = state.copyWith(isListening: true, error: null);
        return; // Prioritize flutter_wake_word exclusively on mobile
      } catch (e) {
        // Fallback to speech_to_text if native wake-word engine failed to start
      }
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
    unawaited(HapticFeedback.heavyImpact());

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
      if (isWindows && !isTestMode) {
        try {
          unawaited(WindowToFront.activate().catchError((_) {}));
        } catch (_) {}
        try {
          unawaited(
            NotificationService()
                .showNotification(
                  title: 'جهت‌یار هوشمند',
                  body: 'جهت‌یار بیدار شد! در حال گوش دادن به شما...',
                )
                .catchError((_) {}),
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

    // Transition to listening mode for dictation if no remainder prompt was included with the wake word
    if (match.remainderText.trim().isEmpty &&
        !kIsWeb &&
        !isWindows &&
        !isTestMode) {
      _startPostWakeDictation();
    }

    // Safety timeout: if pet agent is never consumed within 20s, resume and rearm wake-word detector
    _triggerResetTimer = Timer(const Duration(seconds: 20), () {
      if (_isPaused && state.isTriggered) {
        _stopDictationAndRearm();
      }
    });
  }

  void _startPostWakeDictation() async {
    try {
      if (!_isInitialized) {
        _isInitialized = await _speech.initialize();
      }
      if (!_isInitialized) return;

      await _speech.listen(
        onResult: (result) {
          final words = result.recognizedWords.trim();
          if (words.isNotEmpty) {
            state = state.copyWith(lastPrompt: words);
            _onWakeCallback?.call(words);
          }
          if (result.finalResult) {
            _stopDictationAndRearm();
          }
        },
        listenOptions: SpeechListenOptions(
          localeId: 'fa_IR',
          listenMode: ListenMode.dictation,
          pauseFor: const Duration(seconds: 4),
          listenFor: const Duration(seconds: 10),
          cancelOnError: true,
          partialResults: true,
        ),
      );
    } catch (_) {
      _stopDictationAndRearm();
    }
  }

  void _stopDictationAndRearm() {
    try {
      _speech.stop();
    } catch (_) {}
    if (_isPaused && state.isTriggered) {
      consumeTrigger();
      resumeListening();
    }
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
