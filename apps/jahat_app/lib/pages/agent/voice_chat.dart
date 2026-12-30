import 'dart:async';
import 'dart:math';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/voice/wake_word_service.dart';
import 'package:jahat/widgets/ai/tinyasr_download_sheet.dart';
import 'package:simple_animations/simple_animations.dart';

// --- UI Constants ---
class _UITheme {
  static Color getBackground(bool isDark) =>
      isDark ? JahatColors.backgroundDark : JahatColors.background;

  static Color getPrimaryText(bool isDark) =>
      isDark ? JahatColors.foregroundDark : JahatColors.foreground;

  static Color getSecondaryText(bool isDark) =>
      isDark ? JahatColors.mutedForegroundDark : JahatColors.mutedForeground;

  static Color getAccentRed(bool isDark) =>
      isDark ? JahatColors.destructiveDark : JahatColors.destructive;

  static Color getIconColor(bool isDark) =>
      isDark ? JahatColors.foregroundDark : JahatColors.foreground;

  static Color getOrbBorder(bool isDark) =>
      isDark ? JahatColors.borderDark : JahatColors.border;

  // Gradient Colors
  static const List<Color> listeningColors = [
    Color(0xFF8E95FF),
    Color(0xFFA5A9FF),
  ];

  static const List<Color> thinkingColors = [
    Color(0xFFC48EFF),
    Color(0xFFB8A0FF),
  ];

  static const List<Color> speakingColors = [
    Color(0xFF8EC5FF),
    Color(0xFF9ABFFF),
  ];

  // Typography - uses default theme app font (IRANYekanXFaNum)
  static TextStyle getStatusTextStyle(bool isDark) => TextStyle(
    fontSize: 16,
    fontWeight: FontWeight.w600,
    color: getPrimaryText(isDark),
  );

  static TextStyle getWatermarkTextStyle(bool isDark) => TextStyle(
    fontSize: 12,
    fontWeight: FontWeight.w400,
    color: getSecondaryText(isDark),
  );
}

/// The status of the voice chat.
enum VoiceChatStatus { connecting, listening, thinking, speaking, idle, error }

/// Represents the state of the voice chat.
class VoiceChatState {
  /// The current status of the voice chat.
  final VoiceChatStatus status;

  /// The error message, if any.
  final String? errorMessage;

  /// The audio level for the visualizer.
  final double audioLevel; // Value from 0.0 to 1.0 for visualizer

  /// The transcribed user speech text.
  final String? recognizedText;

  /// Live partial transcript emitted while listening on-device.
  final String? partialText;

  /// Non-null when TinyASR requires a language pack download before STT.
  final String? pendingModelDownloadLang;

  /// The AI assistant response text.
  final String? aiResponse;

  /// Creates a [VoiceChatState].
  VoiceChatState({
    this.status = VoiceChatStatus.connecting,
    this.errorMessage,
    this.audioLevel = 0.0,
    this.recognizedText,
    this.partialText,
    this.pendingModelDownloadLang,
    this.aiResponse,
  });

  /// Creates a copy of the [VoiceChatState] with the given fields replaced with the new values.
  VoiceChatState copyWith({
    VoiceChatStatus? status,
    String? errorMessage,
    double? audioLevel,
    String? recognizedText,
    String? partialText,
    bool clearPartialText = false,
    String? pendingModelDownloadLang,
    bool clearPendingModelDownload = false,
    String? aiResponse,
  }) {
    return VoiceChatState(
      status: status ?? this.status,
      errorMessage: errorMessage ?? this.errorMessage,
      audioLevel: audioLevel ?? this.audioLevel,
      recognizedText: recognizedText ?? this.recognizedText,
      partialText: clearPartialText ? null : (partialText ?? this.partialText),
      pendingModelDownloadLang: clearPendingModelDownload
          ? null
          : (pendingModelDownloadLang ?? this.pendingModelDownloadLang),
      aiResponse: aiResponse ?? this.aiResponse,
    );
  }
}

/// A notifier for the voice chat state wired to real STT, TTS, and AI services.
class VoiceChatNotifier extends AppNotifier<VoiceChatState> {
  Timer? _audioLevelTimer;
  VoidCallback? _ttsListener;
  StreamSubscription<double>? _micLevelSubscription;
  SttService? _stt;
  Future<void>? _startup;
  int _generation = 0;

  /// Creates a [VoiceChatNotifier].
  VoiceChatNotifier();

  @override
  VoiceChatState build() {
    try {
      ref.onDispose(() {
        _generation++;
        _cleanup();
        unawaited(_stt?.cancelListening(owner: this));
      });
    } catch (_) {}
    Future.microtask(_initConnection);
    return VoiceChatState(status: VoiceChatStatus.connecting);
  }

  void _cleanup() {
    _audioLevelTimer?.cancel();
    _audioLevelTimer = null;
    unawaited(_micLevelSubscription?.cancel());
    _micLevelSubscription = null;
    _detachTtsListener();
  }

  void _detachTtsListener() {
    if (_ttsListener != null) {
      try {
        ref.read(ttsServiceProvider).state.removeListener(_ttsListener!);
      } catch (_) {}
      _ttsListener = null;
    }
  }

  void _initConnection() async {
    await Future.delayed(const Duration(milliseconds: 500));
    if (mounted && state.status == VoiceChatStatus.connecting) {
      state = state.copyWith(status: VoiceChatStatus.idle, audioLevel: 0.0);
    }
  }

  /// Clears any pending TinyASR model download prompt language code.
  void clearPendingModelDownload() {
    state = state.copyWith(clearPendingModelDownload: true);
  }

  /// Starts listening for audio through the real microphone stream.
  Future<void> startListening() async {
    if (state.status == VoiceChatStatus.listening ||
        state.status == VoiceChatStatus.thinking) {
      return;
    }

    final generation = ++_generation;
    final stt = ref.read(sttServiceProvider);
    _stt = stt;
    state = state.copyWith(
      status: VoiceChatStatus.listening,
      errorMessage: null,
      clearPartialText: true,
      clearPendingModelDownload: true,
      recognizedText: '',
      audioLevel: 0.0,
    );

    try {
      final startup = _startMicrophone(stt, generation);
      _startup = startup;
      await startup;
      if (_generation != generation ||
          state.status != VoiceChatStatus.listening) {
        return;
      }
      _micLevelSubscription = stt
          .watchAmplitude(const Duration(milliseconds: 80))
          .map((amp) => ((amp.current + 60) / 60).clamp(0.0, 1.0))
          .listen(
            (level) {
              if (_generation == generation &&
                  state.status == VoiceChatStatus.listening) {
                state = state.copyWith(audioLevel: level);
              }
            },
            onError: (Object error) {
              debugPrint(
                '[VoiceChatNotifier] Microphone level unavailable: $error',
              );
            },
          );
    } on TinyAsrModelRequiredException catch (e) {
      if (_generation != generation ||
          state.status != VoiceChatStatus.listening) {
        return;
      }
      _resumeWakeWord();
      debugPrint(
        '[VoiceChatNotifier] TinyASR model required: ${e.suggestedLanguage}',
      );
      _stopAudioLevelPulsing();
      state = state.copyWith(
        status: VoiceChatStatus.idle,
        clearPartialText: true,
        pendingModelDownloadLang: e.suggestedLanguage,
        audioLevel: 0.0,
      );
    } catch (e) {
      if (_generation != generation ||
          state.status != VoiceChatStatus.listening) {
        return;
      }
      _resumeWakeWord();
      debugPrint('[VoiceChatNotifier] startListening error: $e');
      _stopAudioLevelPulsing();
      state = state.copyWith(
        status: VoiceChatStatus.error,
        clearPartialText: true,
        errorMessage: 'خطا در دسترسی به میکروفون',
        audioLevel: 0.0,
      );
    }
  }

  Future<void> _startMicrophone(SttService stt, int generation) async {
    try {
      await ref
          .read(wakeWordProvider.notifier)
          .pauseListening(reason: 'voice_chat');
    } catch (_) {}
    if (_generation != generation) return;
    try {
      await ref.read(ttsServiceProvider).stop();
    } catch (_) {}
    if (_generation != generation) return;
    await stt.startListening(
      owner: this,
      onPartialResult: (partial) {
        if (_generation == generation &&
            state.status == VoiceChatStatus.listening) {
          state = state.copyWith(partialText: partial.trim());
        }
      },
    );
  }

  void _resumeWakeWord() {
    if (_stt?.hasActiveLiveSession ?? false) return;
    try {
      ref.read(wakeWordProvider.notifier).resumeListening();
    } catch (_) {}
  }

  /// Stops listening, transcribes audio, queries AI, and reads response via TTS.
  Future<void> stopListeningAndProcess() async {
    if (state.status != VoiceChatStatus.listening) return;

    final generation = _generation;
    unawaited(_micLevelSubscription?.cancel());
    _micLevelSubscription = null;
    _stopAudioLevelPulsing();
    state = state.copyWith(status: VoiceChatStatus.thinking, audioLevel: 0.0);

    try {
      await _startup;
      if (_generation != generation) return;
      final sttResult = await _stt?.stopListening(owner: this);
      if (_generation != generation) return;
      final userText = sttResult?.text.trim() ?? '';

      if (userText.isEmpty) {
        state = state.copyWith(
          status: VoiceChatStatus.idle,
          clearPartialText: true,
          audioLevel: 0.0,
        );
        _resumeWakeWord();
        return;
      }

      state = state.copyWith(recognizedText: userText, clearPartialText: true);

      // Query AI Tutor service
      final aiApi = ref.read(aiApiProvider);
      final responseBuffer = StringBuffer();

      await aiApi.streamChat(
        messages: [
          {
            'role': 'system',
            'content': 'شما جهت‌یار هستید، دستیار هوشمند و صمیمی آموزشی پلتفرم جهت. پاسخ کوتاه، روان و حداکثر در ۲ جمله به زبان فارسی بدهید تا به صورت صوت خوانده شود.',
          },
          {'role': 'user', 'content': userText},
        ],
        onChunk: (chunk) => responseBuffer.write(chunk),
        onError: (err) => debugPrint('[VoiceChatNotifier] stream error: $err'),
      );

      if (_generation != generation) return;
      final reply = responseBuffer.toString().trim();
      final effectiveReply = reply.isNotEmpty
          ? reply
          : 'پیام شما را دریافت کردم. چطور می‌توانم در یادگیری به شما کمک کنم؟';

      state = state.copyWith(
        status: VoiceChatStatus.speaking,
        aiResponse: effectiveReply,
      );

      _startAudioLevelPulsing();

      _detachTtsListener();
      final tts = ref.read(ttsServiceProvider);
      void onTtsStateChanged() {
        if (tts.state.value == TtsPlaybackState.idle ||
            tts.state.value == TtsPlaybackState.error) {
          _detachTtsListener();
          _stopAudioLevelPulsing();
          state = state.copyWith(status: VoiceChatStatus.idle, audioLevel: 0.0);
          _resumeWakeWord();
        }
      }

      _ttsListener = onTtsStateChanged;
      tts.state.addListener(onTtsStateChanged);
      await tts.speak(effectiveReply);
    } on TinyAsrModelRequiredException catch (e) {
      if (_generation != generation) return;
      _resumeWakeWord();
      debugPrint(
        '[VoiceChatNotifier] TinyASR model required: ${e.suggestedLanguage}',
      );
      _detachTtsListener();
      _stopAudioLevelPulsing();
      state = state.copyWith(
        status: VoiceChatStatus.idle,
        clearPartialText: true,
        pendingModelDownloadLang: e.suggestedLanguage,
        audioLevel: 0.0,
      );
    } catch (e) {
      if (_generation != generation) return;
      _resumeWakeWord();
      debugPrint('[VoiceChatNotifier] process error: $e');
      _detachTtsListener();
      _stopAudioLevelPulsing();
      state = state.copyWith(
        status: VoiceChatStatus.error,
        clearPartialText: true,
        errorMessage: 'خطا در برقراری ارتباط با هوش مصنوعی',
        audioLevel: 0.0,
      );
    }
  }

  void _startAudioLevelPulsing() {
    _audioLevelTimer?.cancel();
    _audioLevelTimer = Timer.periodic(const Duration(milliseconds: 100), (
      timer,
    ) {
      final wave = (sin(timer.tick * 0.3) * 0.4 + 0.5).clamp(0.1, 0.9);
      state = state.copyWith(audioLevel: wave);
    });
  }

  void _stopAudioLevelPulsing() {
    _audioLevelTimer?.cancel();
    _audioLevelTimer = null;
    state = state.copyWith(audioLevel: 0.0);
  }

  /// Ends the current session and releases audio/mic pipelines.
  Future<void> endSession() async {
    final generation = ++_generation;
    _cleanup();
    final tts = ref.read(ttsServiceProvider);
    final cancel = _stt?.cancelListening(owner: this);
    state = state.copyWith(
      status: VoiceChatStatus.idle,
      audioLevel: 0.0,
      errorMessage: null,
      clearPartialText: true,
      clearPendingModelDownload: true,
    );
    try {
      await tts.stop();
    } catch (_) {}
    await cancel;
    if (_generation == generation) _resumeWakeWord();
  }
}

/// A provider for the voice chat notifier.
final voiceChatProvider = NotifierProvider<VoiceChatNotifier, VoiceChatState>(
  VoiceChatNotifier.new,
);

/// The main page for the voice chat with Persian RTL strings and adaptive tokens.
class VoiceChatPage extends ConsumerWidget {
  /// Creates a [VoiceChatPage].
  const VoiceChatPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen<WakeWordState>(wakeWordProvider, (previous, next) {
      if (next.isTriggered && !(previous?.isTriggered ?? false)) {
        ref.read(voiceChatProvider.notifier).startListening();
      }
    });

    ref.listen<String?>(
      voiceChatProvider.select((s) => s.pendingModelDownloadLang),
      (previous, next) {
        if (next != null && next.isNotEmpty) {
          ref.read(voiceChatProvider.notifier).clearPendingModelDownload();
          unawaited(showTinyAsrDownloadSheet(context, suggestedLanguage: next));
        }
      },
    );

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final notifier = ref.read(voiceChatProvider.notifier);

    return PopScope(
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) unawaited(notifier.endSession());
      },
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: Scaffold(
          backgroundColor: _UITheme.getBackground(isDark),
          body: SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: const [SizedBox(), _AICore(), _ControlPanel()],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The core UI of the AI, including the status orb and indicator.
class _AICore extends ConsumerWidget {
  /// Creates an [_AICore].
  const _AICore();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(voiceChatProvider.select((s) => s.status));
    final audioLevel = ref.watch(voiceChatProvider.select((s) => s.audioLevel));
    final transcript = ref.watch(
      voiceChatProvider.select((s) => s.partialText ?? s.recognizedText ?? ''),
    );
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final size = MediaQuery.of(context).size;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        _AIStatusOrb(
          status: status,
          audioLevel: audioLevel,
          size: size.width * 0.5,
        ),
        const SizedBox(height: 32),
        _StatusIndicator(status: status),
        if ((status == VoiceChatStatus.listening ||
                status == VoiceChatStatus.thinking ||
                status == VoiceChatStatus.speaking) &&
            transcript.isNotEmpty) ...[
          const SizedBox(height: 16),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 320),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: isDark
                    ? Colors.white.withValues(alpha: 0.08)
                    : Colors.black.withValues(alpha: 0.05),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: _UITheme.getOrbBorder(isDark)),
              ),
              child: Text(
                transcript,
                textAlign: TextAlign.center,
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 14,
                  height: 1.45,
                  color: _UITheme.getPrimaryText(isDark),
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// The animated orb that represents the AI's status.
class _AIStatusOrb extends ConsumerStatefulWidget {
  /// The current status of the voice chat.
  final VoiceChatStatus status;

  /// The audio level for the visualizer.
  final double audioLevel;

  /// The size of the orb.
  final double size;

  /// Creates an [_AIStatusOrb].
  const _AIStatusOrb({
    required this.status,
    required this.audioLevel,
    required this.size,
  });

  @override
  ConsumerState<_AIStatusOrb> createState() => _AIStatusOrbState();
}

class _AIStatusOrbState extends ConsumerState<_AIStatusOrb>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 10),
    )..repeat();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  List<Color> _getColorsForStatus(VoiceChatStatus status) {
    switch (status) {
      case VoiceChatStatus.listening:
        return _UITheme.listeningColors;
      case VoiceChatStatus.thinking:
        return _UITheme.thinkingColors;
      case VoiceChatStatus.speaking:
        return _UITheme.speakingColors;
      default:
        return _UITheme.listeningColors;
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = _getColorsForStatus(widget.status);
    final isVisualizerActive =
        widget.status == VoiceChatStatus.listening ||
        widget.status == VoiceChatStatus.speaking;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return RotationTransition(
      turns: _controller,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 500),
        width: widget.size,
        height: widget.size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: _UITheme.getOrbBorder(isDark), width: 2),
          gradient: SweepGradient(
            colors: colors,
            transform: const GradientRotation(pi / 2),
          ),
        ),
        child: ClipOval(
          child: CustomPaint(
            painter: AudioVisualizerPainter(
              animationValue: _controller.value,
              amplitude: isVisualizerActive ? widget.audioLevel : 0.0,
              color: colors.last.withValues(alpha: 0.5),
            ),
          ),
        ),
      ),
    );
  }
}

/// A custom painter for the audio visualizer.
class AudioVisualizerPainter extends CustomPainter {
  /// The animation value.
  final double animationValue;

  /// The amplitude of the audio.
  final double amplitude;

  /// The color of the visualizer.
  final Color color;

  /// Creates an [AudioVisualizerPainter].
  AudioVisualizerPainter({
    required this.animationValue,
    required this.amplitude,
    required this.color,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.fill;

    final path = Path();
    final radius = size.width / 2;
    final waveAmplitude = radius * 0.2 * amplitude;

    path.moveTo(radius, radius);

    for (double i = 0; i <= 360; i++) {
      final angle = (i * pi / 180);
      final waveOffset =
          sin((angle + animationValue * 2 * pi) * 5) * waveAmplitude;
      final r = radius + waveOffset;
      final x = r * cos(angle) + radius;
      final y = r * sin(angle) + radius;

      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    path.close();

    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant AudioVisualizerPainter oldDelegate) {
    return oldDelegate.animationValue != animationValue ||
        oldDelegate.amplitude != amplitude;
  }
}

/// A widget that displays the current status of the voice chat with Persian strings.
class _StatusIndicator extends StatelessWidget {
  /// The current status of the voice chat.
  final VoiceChatStatus status;

  /// Creates a [_StatusIndicator].
  const _StatusIndicator({required this.status});

  String _getTextForStatus() {
    switch (status) {
      case VoiceChatStatus.connecting:
        return 'در حال اتصال...';
      case VoiceChatStatus.listening:
        return 'در حال گوش دادن...';
      case VoiceChatStatus.thinking:
        return 'در حال پردازش...';
      case VoiceChatStatus.speaking:
        return 'در حال پاسخ‌گویی...';
      case VoiceChatStatus.idle:
        return 'برای شروع روی میکروفون بزنید';
      case VoiceChatStatus.error:
        return 'خطا در برقراری ارتباط';
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 300),
      transitionBuilder: (child, animation) =>
          FadeTransition(opacity: animation, child: child),
      child: Row(
        key: ValueKey(status),
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (status == VoiceChatStatus.connecting ||
              status == VoiceChatStatus.thinking) ...[
            const _LoadingDots(),
            const SizedBox(width: 8),
          ],
          Text(_getTextForStatus(), style: _UITheme.getStatusTextStyle(isDark)),
        ],
      ),
    );
  }
}

/// The control panel for the voice chat.
class _ControlPanel extends ConsumerWidget {
  /// Creates a [_ControlPanel].
  const _ControlPanel();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final notifier = ref.read(voiceChatProvider.notifier);
    final status = ref.watch(voiceChatProvider.select((s) => s.status));
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
          children: [
            _ControlButton(
              icon: Icons.home_rounded,
              onTap: () {
                if (context.canPop()) {
                  context.pop();
                } else {
                  unawaited(notifier.endSession());
                  context.goNamed('dashboard');
                }
              },
            ),
            _ControlButton(
              icon: Icons.close_rounded,
              iconColor: _UITheme.getAccentRed(isDark),
              onTap: () {
                HapticFeedback.heavyImpact();
                if (context.canPop()) {
                  context.pop();
                } else {
                  unawaited(notifier.endSession());
                  context.go('/roadmap');
                }
              },
            ),
            _ControlButton(
              icon: status == VoiceChatStatus.listening
                  ? Icons.stop_rounded
                  : Icons.mic_none_rounded,
              onTap: () {
                HapticFeedback.lightImpact();
                if (status == VoiceChatStatus.listening) {
                  notifier.stopListeningAndProcess();
                } else if (status == VoiceChatStatus.idle ||
                    status == VoiceChatStatus.error) {
                  notifier.startListening();
                }
              },
            ),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          'قدرت‌گرفته از هوش مصنوعی جهت',
          style: _UITheme.getWatermarkTextStyle(isDark),
        ),
      ],
    );
  }
}

/// A button for the control panel.
class _ControlButton extends StatelessWidget {
  /// The icon to display on the button.
  final IconData icon;

  /// The callback to call when the button is tapped.
  final VoidCallback onTap;

  /// The color of the icon.
  final Color? iconColor;

  /// Creates a [_ControlButton].
  const _ControlButton({
    required this.icon,
    required this.onTap,
    this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(30),
        onTap: onTap,
        child: Container(
          width: 60,
          height: 60,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(
              color: _UITheme.getOrbBorder(isDark),
              width: 1.5,
            ),
          ),
          child: Icon(
            icon,
            color: iconColor ?? _UITheme.getIconColor(isDark),
            size: 28,
          ),
        ),
      ),
    );
  }
}

/// A widget that displays loading dots.
class _LoadingDots extends StatelessWidget {
  /// Creates a [_LoadingDots].
  const _LoadingDots();

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return SizedBox(
      width: 40,
      child: PlayAnimationBuilder<double>(
        tween: Tween(begin: 0.0, end: 1.0),
        duration: const Duration(milliseconds: 1200),
        builder: (context, value, child) {
          return Row(
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: List.generate(3, (index) {
              final delay = index * 0.2;
              final dotValue = (value > delay)
                  ? (value - delay) / (1 - delay)
                  : 0.0;
              return Opacity(
                opacity: 0.5 + (dotValue * 0.5),
                child: CircleAvatar(
                  radius: 3,
                  backgroundColor: _UITheme.getSecondaryText(isDark),
                ),
              );
            }),
          );
        },
      ),
    );
  }
}
