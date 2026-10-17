import 'package:jahat/services/mascot/mascot_priority.dart';

/// All 9 canonical animation poses for the Hodhod mascot (§2 in docs/hodhod-animations.md).
enum HodhodPose {
  wave(
    id: 'wave',
    emoji: '👋',
    label: 'سلام و خوش‌آمد',
    defaultSpeech: 'سلام رفیق! من هدهد هستم! 👋 به اپلیکیشن آموزشی خوش آمدی!',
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
    label: 'قلقلک و هیجان',
    defaultSpeech: 'هههه قلقلکم اومد! ✨ پرهای تاجم رو ببین چطور باز شد!',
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
  );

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
