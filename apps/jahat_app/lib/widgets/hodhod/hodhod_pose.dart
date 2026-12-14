import 'package:jahat/services/mascot/mascot_priority.dart';

/// All 9 canonical animation poses for the Hodhod mascot (§2 in docs/hodhod-animations.md),
/// backed by the unified Rive character state machine (`assets/images/hodhod.riv`).
enum HodhodPose {
  wave(
    id: 'wave',
    emoji: '👋',
    label: 'سلام و خوش‌آمد',
    defaultSpeech:
        'سلام رفیق! من هدهد هستم! 👋 به اپلیکیشن آموزشی جهت خوش آمدی!',
    durationMs: 950,
    isReverseLoop: true,
  ),
  jump(
    id: 'jump',
    emoji: '🎉',
    label: 'جشن و پیروزی',
    defaultSpeech: 'هورااا! 🎉 آماده‌ای امروز یک رکورد جدید ثبت کنیم؟',
    durationMs: 1350,
    isReverseLoop: false,
  ),
  talk(
    id: 'talk',
    emoji: '🗣️',
    label: 'گفتگو و تدریس',
    defaultSpeech:
        'هُدهُد خبر خوش داره! 🗣️ توی هر درس با راهنمایی‌های تصویری کنارتم!',
    durationMs: 550,
    isReverseLoop: true,
  ),
  curious(
    id: 'curious',
    emoji: '🤔',
    label: 'تفکر و چالش',
    defaultSpeech:
        'به‌به! 🤔 بگو ببینم امروز دوست داری از کدوم مبحث شروع کنیم؟',
    durationMs: 1800,
    isReverseLoop: true,
  ),
  reading(
    id: 'reading',
    emoji: '🤓',
    label: 'مطالعه و پژوهش',
    defaultSpeech:
        'عینک مطالعه‌م رو زدم! 🤓 بیا برنامه کلاسی و درس‌ها رو بررسی کنیم.',
    durationMs: 1400,
    isReverseLoop: true,
  ),
  point(
    id: 'point',
    emoji: '👉',
    label: 'راهنمایی و فوکوس',
    defaultSpeech:
        'اینجا رو ببین! 👉 با دکمه «ورود» می‌تونی وارد پنل کاربریت بشی!',
    durationMs: 850,
    isReverseLoop: true,
  ),
  thumbsup(
    id: 'thumbsup',
    emoji: '👍',
    label: 'تأیید و تشویق',
    defaultSpeech: 'دمت گرم! 👍 بهترین تصمیم رو برای یادگیری گرفتی!',
    durationMs: 700,
    isReverseLoop: true,
  ),
  crest(
    id: 'crest',
    emoji: '✨',
    label: 'واکنش و هیجان',
    defaultSpeech: 'عه! تاجم رو به هم ریختی رفیق 😎✨',
    durationMs: 650,
    isReverseLoop: false,
  ),
  neutral(
    id: 'neutral',
    emoji: '🐦',
    label: 'کلاسیک و آرامش',
    defaultSpeech: 'من هدهد، دستیار هوشمند یادگیری تو هستم! 🎓',
    durationMs: 2000,
    isReverseLoop: true,
  ),
  guard(
    id: 'guard',
    emoji: '🙅',
    label: 'گارد و محافظت',
    defaultSpeech: 'هی! لطفاً بهم دست نزن! 🙅‍♂️',
    durationMs: 900,
    isReverseLoop: true,
  );

  /// Semantic aliases for common mascot states.
  static const HodhodPose idle = HodhodPose.neutral;
  static const HodhodPose happy = HodhodPose.thumbsup;
  static const HodhodPose celebrating = HodhodPose.jump;
  static const HodhodPose thinking = HodhodPose.curious;
  static const HodhodPose greeting = HodhodPose.wave;

  /// Canonical Rive asset & state machine identifiers.
  static const String defaultRiveAsset = 'assets/images/hodhod.riv';
  static const String welcomeRiveAsset = 'assets/images/hodhod_welcome.riv';
  static const String defaultArtboard = 'HodhodArtboard';
  static const String defaultStateMachine = 'HodhodStateMachine';

  final String id;
  final String emoji;
  final String label;
  final String defaultSpeech;
  final int durationMs;
  final bool isReverseLoop;

  const HodhodPose({
    required this.id,
    required this.emoji,
    required this.label,
    required this.defaultSpeech,
    required this.durationMs,
    required this.isReverseLoop,
  });

  Duration get duration => Duration(milliseconds: durationMs);

  /// Name of the timeline animation inside `hodhod.riv`.
  String get riveAnimationName => id;

  /// Boolean input name in `HodhodStateMachine` (e.g., `isWave`, `isJump`).
  String get riveBoolInputName => 'is${id[0].toUpperCase()}${id.substring(1)}';

  /// Trigger input name in `HodhodStateMachine` (e.g., `wave`, `jump`).
  String get riveTriggerInputName => id;

  /// Corresponding standalone SVG asset path in `assets/images/`.
  String get svgAsset => switch (this) {
    HodhodPose.wave || HodhodPose.talk => 'assets/images/hodhod-waving.svg',
    HodhodPose.jump ||
    HodhodPose.crest => 'assets/images/hodhod-celebrating.svg',
    HodhodPose.curious => 'assets/images/hodhod-thinking.svg',
    HodhodPose.reading => 'assets/images/hodhod-reading.svg',
    HodhodPose.point => 'assets/images/hodhod-pointing.svg',
    HodhodPose.thumbsup => 'assets/images/hodhod-thumbsup.svg',
    HodhodPose.neutral || HodhodPose.guard => 'assets/images/hodhod.svg',
  };

  /// Resolves a pose by id or semantic alias (`idle`, `happy`, `thinking`, `celebrating`, etc.).
  static HodhodPose fromName(String name) {
    final normalized = name.trim().toLowerCase();
    return switch (normalized) {
      'idle' || 'neutral' || 'calm' => HodhodPose.neutral,
      'happy' || 'thumbsup' || 'approve' => HodhodPose.thumbsup,
      'celebrating' || 'jump' || 'excited' || 'victory' => HodhodPose.jump,
      'thinking' || 'curious' || 'question' => HodhodPose.curious,
      'greeting' || 'wave' || 'welcome' => HodhodPose.wave,
      'talk' || 'speaking' || 'teaching' => HodhodPose.talk,
      'reading' || 'study' || 'studying' => HodhodPose.reading,
      'point' || 'pointing' || 'guide' => HodhodPose.point,
      'crest' || 'tickle' || 'surprised' || 'worried' => HodhodPose.crest,
      'guard' || 'defend' || 'shy' || 'donttouch' => HodhodPose.guard,
      _ => HodhodPose.wave,
    };
  }

  /// Maps canonical [MascotState] to the corresponding [HodhodPose].
  static HodhodPose fromMascotState(MascotState state) {
    return switch (state) {
      MascotState.greeting => HodhodPose.wave,
      MascotState.celebrating ||
      MascotState.excited ||
      MascotState.evolving => HodhodPose.jump,
      MascotState.happy => HodhodPose.thumbsup,
      MascotState.thinking => HodhodPose.curious,
      MascotState.worried ||
      MascotState.hurt ||
      MascotState.defeated => HodhodPose.crest,
      MascotState.sleeping || MascotState.idleTired => HodhodPose.reading,
      MascotState.idle => HodhodPose.neutral,
    };
  }
}
