import 'dart:async' show Timer, unawaited;
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/provider/connectivity_provider.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/pet_agent_provider.dart';
import 'package:jahat/provider/pet_provider.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/gamification/sanctuary_widgets.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/offline_banner.dart';
import 'package:jahat/widgets/template.dart';

/// Interactive Hodhod sanctuary (`هدهد — نسخه تعاملی کلاسیک`).
///
/// Shares the exact same AI voice agent logic ([petAgentProvider]) as the
/// global cross-platform Pet Agent overlay, while presenting the dedicated
/// full-page Sanctuary UI with [SanctuarySpeechBubble] and
/// [HodhodAnimationWidget].
class PetSanctuaryPage extends ConsumerStatefulWidget {
  const PetSanctuaryPage({super.key});

  @override
  ConsumerState<PetSanctuaryPage> createState() => _PetSanctuaryPageState();
}

class _PetSanctuaryPageState extends ConsumerState<PetSanctuaryPage>
    with SingleTickerProviderStateMixin {
  late final HodhodController _hodhod;
  late final AnimationController _feedbackController;

  final math.Random _rng = math.Random();
  Timer? _localSpeechTimer;

  static const _defaultGreeting =
      'سلام رفیق! امروز چه مبحثی رو با هم فتح کنیم؟';

  String? _overrideSpeech;
  SanctuaryOrbMode? _localOrbMode;
  String? _feedbackText;
  Color _feedbackColor = JahatColors.primary;
  bool _isBusy = false;

  static const _speechPool = <String, List<String>>{
    'study': [
      'عالیه! بریم یه مبحث تازه رو با تمرکز کامل فتح کنیم!',
      'آمادهٔ تست‌زنی هستی؟ هر سؤال تو رو یک قدم به استاد شدن نزدیک‌تر می‌کنه!',
    ],
    'pomodoro': [
      'تایمر ۲۵ دقیقه‌ای پومودورو روشن شد! با هم بی‌وقفه پیش می‌ریم!',
      'یک راند پومودورو بزنیم؛ من کنارت پرواز می‌کنم و زمان رو نگه می‌دارم!',
    ],
    'learn': [
      'وقت یادگیریِ عمیقه! بیا نکات کلیدی امروز رو مرور کنیم!',
      'هر مفهوم جدید که یاد می‌گیری، بال‌های دانایی‌مون قوی‌تر می‌شه!',
    ],
    'focus': [
      'حالت تمرکز کامل فعال شد! همه‌چیز آرام و آمادهٔ پیشرفت توئه!',
      'نفس عمیق بکش؛ الان فقط تو و هدفت در اوج تمرکز هستید!',
    ],
  };

  @override
  void initState() {
    super.initState();
    _hodhod = HodhodController(
      initialPose: HodhodPose.idle,
      initialSpeech: _defaultGreeting,
    );
    _feedbackController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1500),
    );

    Future.microtask(() => ref.read(petProvider.notifier).loadPet());
  }

  @override
  void dispose() {
    _localSpeechTimer?.cancel();
    _hodhod.dispose();
    _feedbackController.dispose();
    super.dispose();
  }

  SanctuaryOrbMode _deriveOrbMode(PetAgentState agent) {
    if (agent.isRecording) return SanctuaryOrbMode.listening;
    if (agent.isStreaming) return SanctuaryOrbMode.processing;
    if (agent.isTtsPlaying) return SanctuaryOrbMode.speaking;
    return _localOrbMode ?? SanctuaryOrbMode.ready;
  }

  String _deriveSpeech(PetAgentState agent) {
    if (agent.isRecording) {
      return agent.partialTranscript.isNotEmpty
          ? agent.partialTranscript
          : 'هدهد با دقت به صدای شما گوش می‌دهد...';
    }
    if (agent.isFinalizingTranscript) {
      return agent.partialTranscript.isNotEmpty
          ? agent.partialTranscript
          : 'در حال تبدیل گفتار به متن...';
    }
    if (agent.isStreaming) {
      final streamingText = agent.lastAssistantMessage?.text.trim() ?? '';
      return streamingText.isNotEmpty
          ? streamingText
          : 'در حال آماده کردن پاسخ...';
    }
    if (agent.isTtsPlaying) {
      final reply = agent.lastAssistantMessage?.text.trim() ?? '';
      if (reply.isNotEmpty) return reply;
    }
    if (_overrideSpeech != null) {
      return _overrideSpeech!;
    }
    if (agent.voiceFallbackNotice != null &&
        agent.voiceFallbackNotice!.trim().isNotEmpty) {
      return agent.voiceFallbackNotice!.trim();
    }
    final lastReply = agent.lastAssistantMessage?.text.trim() ?? '';
    if (lastReply.isNotEmpty) return lastReply;
    return _defaultGreeting;
  }

  void _syncHodhodToAgent(PetAgentState? prev, PetAgentState next) {
    final wasRecording = prev?.isRecording ?? false;
    final wasStreaming = prev?.isStreaming ?? false;
    final wasPlaying = prev?.isTtsPlaying ?? false;

    if (next.isRecording && !wasRecording) {
      _localSpeechTimer?.cancel();
      _hodhod.setPose(
        HodhodPose.curious,
        speech: 'هدهد با دقت به صدای شما گوش می‌دهد...',
      );
      return;
    }

    if (next.isStreaming && !wasStreaming) {
      _localSpeechTimer?.cancel();
      _hodhod.setPose(HodhodPose.curious, speech: 'در حال آماده کردن پاسخ...');
      return;
    }

    if (!next.isStreaming && wasStreaming) {
      final reply = next.lastAssistantMessage?.text.trim() ?? '';
      _hodhod.setPose(
        HodhodPose.thumbsup,
        speech: reply.isNotEmpty ? reply : null,
      );
      return;
    }

    if (next.isTtsPlaying && !wasPlaying) {
      _hodhod.setPose(HodhodPose.thumbsup);
      return;
    }

    if (!next.isRecording &&
        !next.isStreaming &&
        !next.isTtsPlaying &&
        (wasRecording || wasStreaming || wasPlaying)) {
      _hodhod.setPose(HodhodPose.idle);
    }
  }

  void _say(String text, {HodhodPose? pose}) {
    setState(() => _overrideSpeech = text);
    if (pose != null) {
      _hodhod.setPose(pose, speech: text);
    } else {
      _hodhod.speak(text);
    }
  }

  void _spawnFeedback(String text, Color color) {
    setState(() {
      _feedbackText = text;
      _feedbackColor = color;
    });
    _feedbackController.forward(from: 0);
  }

  void _setLocalOrbState(
    SanctuaryOrbMode mode, {
    String? speech,
    HodhodPose? pose,
    Duration? autoResetAfter,
  }) {
    _localSpeechTimer?.cancel();
    if (!mounted) return;
    setState(() {
      _localOrbMode = mode;
      if (speech != null) _overrideSpeech = speech;
    });
    if (speech != null) {
      if (pose != null) {
        _hodhod.setPose(pose, speech: speech);
      } else {
        _hodhod.speak(speech);
      }
    }
    if (autoResetAfter != null) {
      _localSpeechTimer = Timer(autoResetAfter, () {
        if (!mounted) return;
        setState(() {
          _localOrbMode = null;
          _overrideSpeech = null;
        });
        final agent = ref.read(petAgentProvider);
        if (!agent.isRecording && !agent.isStreaming && !agent.isTtsPlaying) {
          _hodhod.setPose(HodhodPose.idle);
        }
      });
    }
  }

  void _onTapHodhod() {
    final agent = ref.read(petAgentProvider);
    final agentNotifier = ref.read(petAgentProvider.notifier);

    if (agent.isRecording) {
      unawaited(agentNotifier.cancelVoiceRecording());
      return;
    }
    if (agent.isStreaming) {
      agentNotifier.stopAiRequest();
      return;
    }
    if (agent.isTtsPlaying) {
      agentNotifier.stopTts();
      return;
    }

    unawaited(HapticFeedback.lightImpact());
    _hodhod.tickle();
    ref.read(petProvider.notifier).addBond(1);
    _setLocalOrbState(
      SanctuaryOrbMode.speaking,
      speech: 'قلقلک نده! 😆 آماده‌ام با هم درس بعدی رو شروع کنیم.',
      autoResetAfter: const Duration(milliseconds: 2600),
    );
  }

  void _onTapSpeechBubble() {
    final agent = ref.read(petAgentProvider);
    final agentNotifier = ref.read(petAgentProvider.notifier);
    if (agent.isTtsPlaying) {
      agentNotifier.stopTts();
    } else if (agent.isStreaming) {
      agentNotifier.stopAiRequest();
    } else if (agent.voiceFallbackNotice != null) {
      agentNotifier.clearVoiceFallbackNotice();
    }
  }

  void _startHoldToTalk() {
    final agent = ref.read(petAgentProvider);
    final agentNotifier = ref.read(petAgentProvider.notifier);
    if (agent.isRecording || agent.isStreaming) {
      return;
    }
    if (agent.isTtsPlaying) {
      agentNotifier.stopTts();
    }
    _localSpeechTimer?.cancel();
    setState(() {
      _localOrbMode = null;
      _overrideSpeech = null;
    });
    unawaited(HapticFeedback.mediumImpact());
    unawaited(agentNotifier.startRecording());
  }

  void _stopHoldToTalk() {
    final agent = ref.read(petAgentProvider);
    if (!agent.isRecording) return;
    unawaited(ref.read(petAgentProvider.notifier).stopRecordingAndSend());
  }

  Future<void> _triggerAction(String action) async {
    if (_isBusy) return;
    setState(() => _isBusy = true);
    unawaited(HapticFeedback.lightImpact());

    final lines = _speechPool[action]!;
    final chosenLine = lines[_rng.nextInt(lines.length)];
    final notifier = ref.read(petProvider.notifier);
    final before = ref.read(petProvider).stage;

    HodhodPose pose;
    String feedback;
    Color feedbackColor;

    switch (action) {
      case 'study':
        pose = HodhodPose.reading;
        feedback = '+۵۰ امتیاز دانایی';
        feedbackColor = JahatColors.primary;
        await notifier.train();
      case 'pomodoro':
        pose = HodhodPose.thumbsup;
        feedback = 'پومودورو ۲۵:۰۰ • +۳۵ امتیاز';
        feedbackColor = const Color(0xFFD9A600);
        await notifier.feed();
      case 'learn':
        pose = HodhodPose.wave;
        feedback = '+۴۰ امتیاز و +۳٪ پیوند';
        feedbackColor = const Color(0xFFBE185D);
        notifier.addBond(3);
        await notifier.setMood(PetMood.happy);
      default: // focus
        pose = HodhodPose.neutral;
        feedback = 'تمرکز عمیق • +۱۰٪ انرژی';
        feedbackColor = const Color(0xFF4338CA);
        notifier.addBond(2);
        await notifier.sleep();
    }

    if (!mounted) return;

    final after = ref.read(petProvider).stage;
    if (after.index > before.index) {
      final evolveText =
          'وااای! تکامل یافتم! از این به بعد ${after.titleFa} هستم 🎉';
      _say(evolveText, pose: HodhodPose.jump);
      _hodhod.celebrate(speech: evolveText);
      unawaited(HapticFeedback.heavyImpact());
    } else {
      _setLocalOrbState(
        SanctuaryOrbMode.speaking,
        speech: chosenLine,
        pose: pose,
        autoResetAfter: const Duration(milliseconds: 2800),
      );
    }

    _spawnFeedback(feedback, feedbackColor);
    setState(() => _isBusy = false);
  }

  void _showStatHint(String stat, GamificationSummary summary) {
    final pct = (summary.levelProgressPercent * 100).round().clamp(0, 100);
    final remaining = (summary.levelMaxXp - summary.totalXp).clamp(
      0,
      summary.levelMaxXp,
    );
    final message = switch (stat) {
      'gems' => 'الان ${fa(summary.gems)} جم داری که می‌تونی باهاش پوسته بخری!',
      'streak' =>
        'آفرین! ${fa(summary.streakDays)} روز متوالی بدون وقفه درس خوندی!',
      _ =>
        'در سطح ${fa(summary.currentLevel)} هستی و ${fa(pct)}٪ تا سطح بعدی پیشرفت کردی (${fa(remaining)} امتیاز باقی مانده)!',
    };
    _setLocalOrbState(
      SanctuaryOrbMode.speaking,
      speech: message,
      autoResetAfter: const Duration(milliseconds: 2800),
    );
  }

  @override
  Widget build(BuildContext context) {
    final pet = ref.watch(petProvider);
    final agentState = ref.watch(petAgentProvider);
    final summary = ref.watch(gamificationProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final hasLink = ref.watch(connectivityProvider);
    final isOffline = !hasLink || ref.read(petProvider.notifier).isOffline;

    ref.listen<bool>(connectivityProvider, (previous, next) {
      if (next && previous == false) {
        unawaited(ref.read(petProvider.notifier).loadPet());
      }
    });

    ref.listen<PetAgentState>(petAgentProvider, (previous, next) {
      _syncHodhodToAgent(previous, next);
    });

    return MoodScope(
      mood: JahatMood.world,
      child: Template(
        pageTitle: 'پناهگاه هدهد',
        showBackButton: false,
        child: Scaffold(
          // Keyboard only lifts the rename dialog; the stage stays put instead of
          // compacting the whole page when viewInsets change.
          resizeToAvoidBottomInset: false,
          backgroundColor: isDark
              ? JahatColors.backgroundDark
              : JahatColors.background,
          body: Column(
            children: [
              if (isOffline)
                OfflineBanner(
                  onRetry: () => ref.read(petProvider.notifier).loadPet(),
                ),
              Expanded(
                child: _buildBody(pet, agentState, summary, isDark, isOffline),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBody(
    PetModel pet,
    PetAgentState agentState,
    GamificationSummary summary,
    bool isDark,
    bool isOffline,
  ) {
    if (!pet.isLoaded) {
      return isOffline
          ? ErrorState(
              error: 'اینترنت قطع است.',
              onRetry: () => ref.read(petProvider.notifier).loadPet(),
            )
          : const SanctuarySkeleton();
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.space16,
        AppDimensions.space12,
        AppDimensions.space16,
        AppDimensions.space24,
      ),
      child: Column(
        children: [
          _buildHeaderPills(summary, isDark),
          Expanded(child: _buildInteractiveStage(pet, agentState, isDark)),
          _buildActionPills(isDark),
        ],
      ),
    );
  }

  Widget _buildHeaderPills(GamificationSummary summary, bool isDark) {
    return Row(
      children: [
        Expanded(
          child: SanctuaryStatPill(
            icon: Icons.diamond_rounded,
            color: JahatColors.gems,
            label: 'جم',
            value: summary.gems,
            isDark: isDark,
            onTap: () => _showStatHint('gems', summary),
          ),
        ),
        const SizedBox(width: AppDimensions.space8),
        Expanded(
          child: SanctuaryStatPill(
            icon: Icons.local_fire_department_rounded,
            color: JahatColors.streakFlame,
            label: 'استمرار',
            value: summary.streakDays,
            isDark: isDark,
            onTap: () => _showStatHint('streak', summary),
          ),
        ),
        const SizedBox(width: AppDimensions.space8),
        Expanded(
          child: SanctuaryLevelRingPill(
            level: summary.currentLevel,
            progress: summary.levelProgressPercent,
            isDark: isDark,
            onTap: () => _showStatHint('level', summary),
          ),
        ),
      ],
    );
  }

  Widget _buildInteractiveStage(
    PetModel pet,
    PetAgentState agentState,
    bool isDark,
  ) {
    final orbMode = _deriveOrbMode(agentState);
    final speech = _deriveSpeech(agentState);
    final showWave =
        orbMode == SanctuaryOrbMode.listening ||
        orbMode == SanctuaryOrbMode.speaking;
    final waveColor = orbMode == SanctuaryOrbMode.speaking
        ? const Color(0xFFD9A600)
        : JahatColors.primary;

    return Stack(
      alignment: Alignment.center,
      clipBehavior: Clip.none,
      children: [
        Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            // Preserved existing message bubble with hold-to-rename name badge
            SanctuarySpeechBubble(
              text: speech,
              isDark: isDark,
              onTap: _onTapSpeechBubble,
              badgeLabel: pet.name,
              onBadgeTap: () => _showRenameDialog(pet, isDark),
            ),
            const SizedBox(height: AppDimensions.space12),

            // Living aura orb + preserved existing Hodhod character
            Flexible(
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final orbSize = math
                      .min(constraints.maxWidth, constraints.maxHeight)
                      .clamp(220.0, 320.0);
                  final mascotSize = orbSize * 0.72;

                  final hitSize = orbSize * 0.86;

                  return SizedBox(
                    width: orbSize,
                    height: orbSize,
                    child: Stack(
                      alignment: Alignment.center,
                      clipBehavior: Clip.none,
                      children: [
                        // Unclipped visual smoke aura (ignores pointer events)
                        SanctuaryOrbAura(
                          mode: orbMode,
                          isDark: isDark,
                          size: orbSize,
                        ),
                        // Circular hit-test target strictly covering smoke & Hodhod
                        Semantics(
                          button: true,
                          label: 'هاله تعاملی هدهد',
                          child: ClipOval(
                            child: SizedBox(
                              width: hitSize,
                              height: hitSize,
                              child: GestureDetector(
                                behavior: HitTestBehavior.opaque,
                                onTap: _onTapHodhod,
                                onLongPressStart: (_) => _startHoldToTalk(),
                                onLongPressEnd: (_) => _stopHoldToTalk(),
                                onLongPressCancel: _stopHoldToTalk,
                                child: Center(
                                  child: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      HodhodAnimationWidget(
                                        controller: _hodhod,
                                        size: mascotSize,
                                        showSpeechBubble: false,
                                        showGlow: false,
                                        enableEyeTracking: true,
                                        enableTapToTickle: false,
                                      ),
                                      const SizedBox(height: 4),
                                      SanctuaryWaveBars(
                                        color: waveColor,
                                        visible: showWave,
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
          ],
        ),

        // Floating feedback badge layer
        Positioned(
          top: 8,
          left: 0,
          right: 0,
          child: IgnorePointer(
            child: Center(
              child: AnimatedBuilder(
                animation: _feedbackController,
                builder: (context, child) {
                  final t = _feedbackController.value;
                  if (_feedbackText == null || t == 0 || t >= 1) {
                    return const SizedBox.shrink();
                  }
                  final double opacity;
                  if (t < 0.2) {
                    opacity = t / 0.2;
                  } else if (t > 0.8) {
                    opacity = (1 - t) / 0.2;
                  } else {
                    opacity = 1.0;
                  }
                  final dy = 8 - (40 * Curves.easeOut.transform(t));
                  return Opacity(
                    opacity: opacity.clamp(0.0, 1.0),
                    child: Transform.translate(
                      offset: Offset(0, dy),
                      child: child,
                    ),
                  );
                },
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: AppDimensions.space12,
                    vertical: AppDimensions.space4,
                  ),
                  decoration: BoxDecoration(
                    color: isDark ? JahatColors.cardDark : JahatColors.card,
                    borderRadius: BorderRadius.circular(
                      AppDimensions.radiusPill,
                    ),
                    border: Border.all(
                      color: isDark
                          ? JahatColors.borderDark
                          : JahatColors.border,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(
                          alpha: isDark ? 0.35 : 0.12,
                        ),
                        blurRadius: 10,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Text(
                    _feedbackText ?? '',
                    style: TextStyle(
                      fontFamily: 'IRANSans',
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: _feedbackColor,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Future<void> _showRenameDialog(PetModel pet, bool isDark) async {
    var draft = pet.name;
    final result = await showDialog<String>(
      context: context,
      builder: (ctx) {
        return AlertDialog(
          backgroundColor: isDark ? JahatColors.cardDark : JahatColors.card,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          title: Text(
            'نام‌گذاری همراه',
            style: TextStyle(
              fontFamily: 'IRANYekan',
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: isDark
                  ? JahatColors.foregroundDark
                  : JahatColors.foreground,
            ),
          ),
          content: TextFormField(
            initialValue: pet.name,
            autofocus: true,
            maxLength: 24,
            textInputAction: TextInputAction.done,
            decoration: const InputDecoration(
              hintText: 'مثلاً: سیمرغ زرین',
              border: OutlineInputBorder(),
            ),
            onChanged: (value) => draft = value,
            onFieldSubmitted: (value) {
              final trimmed = value.trim();
              if (trimmed.isNotEmpty) Navigator.pop(ctx, trimmed);
            },
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text(
                'انصراف',
                style: TextStyle(fontFamily: 'IRANSans'),
              ),
            ),
            FilledButton(
              onPressed: () {
                final trimmed = draft.trim();
                if (trimmed.isNotEmpty) Navigator.pop(ctx, trimmed);
              },
              child: const Text(
                'ذخیره',
                style: TextStyle(
                  fontFamily: 'IRANYekan',
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        );
      },
    );

    if (!mounted || result == null || result == pet.name) return;

    unawaited(HapticFeedback.selectionClick());
    final ok = await ref.read(petProvider.notifier).rename(result);
    if (!mounted) return;
    if (!ok) {
      _setLocalOrbState(
        SanctuaryOrbMode.speaking,
        speech: 'الان نتوونستم نام رو ذخیره کنم؛ دوباره امتحان کن.',
        pose: HodhodPose.neutral,
        autoResetAfter: const Duration(milliseconds: 2800),
      );
      return;
    }
    _setLocalOrbState(
      SanctuaryOrbMode.speaking,
      speech: 'ایول! از این به بعد من رو $result صدا بزن!',
      pose: HodhodPose.thumbsup,
      autoResetAfter: const Duration(milliseconds: 2800),
    );
  }

  Widget _buildActionPills(bool isDark) {
    return Row(
      children: [
        Expanded(
          child: SanctuaryPillActionButton(
            label: 'مطالعه',
            icon: Icons.school_rounded,
            borderColor: JahatColors.primary,
            iconColor: isDark ? JahatColors.primaryDark : JahatColors.primary,
            textColor: isDark ? JahatColors.primaryDark : JahatColors.primary,
            isDark: isDark,
            onTap: () => _triggerAction('study'),
          ),
        ),
        const SizedBox(width: 6),
        Expanded(
          child: SanctuaryPillActionButton(
            label: 'پومودورو',
            icon: Icons.timer_rounded,
            borderColor: JahatWorldColors.xp,
            iconColor: const Color(0xFFD9A600),
            textColor: isDark
                ? JahatWorldColors.xpDark
                : const Color(0xFF241A00),
            isDark: isDark,
            onTap: () => _triggerAction('pomodoro'),
          ),
        ),
        const SizedBox(width: 6),
        Expanded(
          child: SanctuaryPillActionButton(
            label: 'یادگیری',
            icon: Icons.auto_stories_rounded,
            borderColor: const Color(0xFFEC4899),
            iconColor: isDark
                ? const Color(0xFFF472B6)
                : const Color(0xFFBE185D),
            textColor: isDark
                ? const Color(0xFFF472B6)
                : const Color(0xFFBE185D),
            isDark: isDark,
            onTap: () => _triggerAction('learn'),
          ),
        ),
        const SizedBox(width: 6),
        Expanded(
          child: SanctuaryPillActionButton(
            label: 'تمرکز',
            icon: Icons.center_focus_strong_rounded,
            borderColor: const Color(0xFF6366F1),
            iconColor: isDark
                ? const Color(0xFF818CF8)
                : const Color(0xFF4338CA),
            textColor: isDark
                ? const Color(0xFF818CF8)
                : const Color(0xFF4338CA),
            isDark: isDark,
            onTap: () => _triggerAction('focus'),
          ),
        ),
      ],
    );
  }
}
