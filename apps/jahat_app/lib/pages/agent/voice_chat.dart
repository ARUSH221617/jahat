import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:jahat/services/voice/wake_word_service.dart';

import 'dart:async';
import 'dart:math';

import 'package:simple_animations/simple_animations.dart';

// --- UI Constants ---
class _UITheme {
  // Colors
  /// The background color of the voice chat page.
  static const Color background = Color(0xFFFFFFFF);

  /// The primary text color.
  static const Color primaryText = Color(0xFF222222);

  /// The secondary text color.
  static const Color secondaryText = Color(0xFF8A8A8E);

  /// The accent red color.
  static const Color accentRed = Color(0xFFFF3B30);

  /// The icon color.
  static const Color iconColor = Color(0xFF333333);

  /// The border color of the orb.
  static const Color orbBorder = Color(0xFFEFEFEF);

  // Gradient Colors
  /// The gradient colors for the listening state.
  static const List<Color> listeningColors = [
    Color(0xFF8E95FF),
    Color(0xFFA5A9FF),
  ];

  /// The gradient colors for the thinking state.
  static const List<Color> thinkingColors = [
    Color(0xFFC48EFF),
    Color(0xFFB8A0FF),
  ];

  /// The gradient colors for the speaking state.
  static const List<Color> speakingColors = [
    Color(0xFF8EC5FF),
    Color(0xFF9ABFFF),
  ];

  // Typography
  /// The text style for the status.
  static const TextStyle statusTextStyle = TextStyle(
    fontSize: 16,
    fontWeight: FontWeight.w500,
    color: primaryText,
    fontFamily: 'Inter',
  );

  /// The text style for the watermark.
  static const TextStyle watermarkTextStyle = TextStyle(
    fontSize: 12,
    fontWeight: FontWeight.w400,
    color: secondaryText,
    fontFamily: 'Inter',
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

  /// Creates a [VoiceChatState].
  VoiceChatState({
    this.status = VoiceChatStatus.connecting,
    this.errorMessage,
    this.audioLevel = 0.0,
  });

  /// Creates a copy of the [VoiceChatState] with the given fields replaced with the new values.
  VoiceChatState copyWith({
    VoiceChatStatus? status,
    String? errorMessage,
    double? audioLevel,
  }) {
    return VoiceChatState(
      status: status ?? this.status,
      errorMessage: errorMessage ?? this.errorMessage,
      audioLevel: audioLevel ?? this.audioLevel,
    );
  }
}

/// A notifier for the voice chat state.
class VoiceChatNotifier extends AppNotifier<VoiceChatState> {
  Timer? _audioLevelTimer;

  /// Creates a [VoiceChatNotifier].
  VoiceChatNotifier();

  @override
  VoiceChatState build() {
    try {
      ref.onDispose(() {
        _audioLevelTimer?.cancel();
      });
    } catch (_) {}
    _simulateConnection();
    return VoiceChatState();
  }

  void _simulateConnection() async {
    state = state.copyWith(status: VoiceChatStatus.connecting, audioLevel: 0.0);
    await Future.delayed(const Duration(milliseconds: 1000));
    state = state.copyWith(status: VoiceChatStatus.listening);
    _startAudioSimulation();
  }

  /// Starts listening for audio.
  void startListening() {
    if (state.status == VoiceChatStatus.idle) {
      state = state.copyWith(status: VoiceChatStatus.listening);
      _startAudioSimulation();
    }
  }

  /// Stops listening and processes the audio.
  void stopListeningAndProcess() async {
    if (state.status == VoiceChatStatus.listening) {
      _stopAudioSimulation();
      state = state.copyWith(status: VoiceChatStatus.thinking, audioLevel: 0.0);
      await Future.delayed(const Duration(seconds: 3));
      _simulateAISpeaking();
    }
  }

  void _simulateAISpeaking() async {
    state = state.copyWith(status: VoiceChatStatus.speaking);
    _startAudioSimulation();
    await Future.delayed(const Duration(seconds: 4));
    _stopAudioSimulation();
    state = state.copyWith(status: VoiceChatStatus.idle, audioLevel: 0.0);
  }

  void _startAudioSimulation() {
    _audioLevelTimer?.cancel();
    _audioLevelTimer = Timer.periodic(const Duration(milliseconds: 100), (_) {
      final random = Random().nextDouble() * 0.7 + 0.1;
      state = state.copyWith(audioLevel: random);
    });
  }

  void _stopAudioSimulation() {
    _audioLevelTimer?.cancel();
    state = state.copyWith(audioLevel: 0.0);
  }

  /// Ends the current session.
  void endSession() {
    _stopAudioSimulation();
    _simulateConnection();
  }

  void dispose() {
    _audioLevelTimer?.cancel();
  }
}

/// A provider for the voice chat notifier.
final voiceChatProvider = NotifierProvider<VoiceChatNotifier, VoiceChatState>(
  VoiceChatNotifier.new,
);

/// The main page for the voice chat.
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

    return const Scaffold(
      backgroundColor: _UITheme.background,
      body: SafeArea(
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [SizedBox(), _AICore(), _ControlPanel()],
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

    return RotationTransition(
      turns: _controller,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 500),
        width: widget.size,
        height: widget.size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: _UITheme.orbBorder, width: 2),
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

/// A widget that displays the current status of the voice chat.
class _StatusIndicator extends StatelessWidget {
  /// The current status of the voice chat.
  final VoiceChatStatus status;

  /// Creates a [_StatusIndicator].
  const _StatusIndicator({required this.status});

  String _getTextForStatus() {
    switch (status) {
      case VoiceChatStatus.connecting:
        return "Connecting";
      case VoiceChatStatus.listening:
        return "Listening...";
      case VoiceChatStatus.thinking:
        return "Thinking...";
      case VoiceChatStatus.speaking:
        return "AI is speaking...";
      case VoiceChatStatus.idle:
        return "Tap the mic to start";
      case VoiceChatStatus.error:
        return "Connection Error";
    }
  }

  @override
  Widget build(BuildContext context) {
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
          Text(_getTextForStatus(), style: _UITheme.statusTextStyle),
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
                  context.goNamed("dashboard");
                }
              },
            ),
            _ControlButton(
              icon: Icons.close_rounded,
              iconColor: _UITheme.accentRed,
              onTap: () {
                HapticFeedback.heavyImpact();
                notifier.endSession();
                if (context.canPop()) {
                  context.pop();
                } else {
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
                } else if (status == VoiceChatStatus.idle) {
                  notifier.startListening();
                }
              },
            ),
          ],
        ),
        const SizedBox(height: 8),
        const Text("Powered By Gemini", style: _UITheme.watermarkTextStyle),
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
            border: Border.all(color: _UITheme.orbBorder, width: 1.5),
          ),
          child: Icon(icon, color: iconColor ?? _UITheme.iconColor, size: 28),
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
                child: const CircleAvatar(
                  radius: 3,
                  backgroundColor: _UITheme.secondaryText,
                ),
              );
            }),
          );
        },
      ),
    );
  }
}
