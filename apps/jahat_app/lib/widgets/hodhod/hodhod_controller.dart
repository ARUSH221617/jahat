import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:jahat/widgets/hodhod/hodhod_pose.dart';

/// Controller for imperatively controlling [HodhodAnimationWidget].
class HodhodController extends ChangeNotifier {
  final HodhodPose _initialPose;
  final String? _initialSpeech;

  HodhodPose _pose;
  String? _speechText;
  int _burstTrigger = 0;
  List<String>? _burstEmojis;
  int _tickleTrigger = 0;

  Timer? _revertTimer;
  HodhodPose? _revertPose;
  String? _revertSpeech;

  HodhodController({
    HodhodPose initialPose = HodhodPose.wave,
    String? initialSpeech,
  }) : _initialPose = initialPose,
       _initialSpeech = initialSpeech,
       _pose = initialPose,
       _speechText = initialSpeech;

  HodhodPose get initialPose => _initialPose;
  String? get initialSpeech => _initialSpeech;

  HodhodPose get pose => _pose;
  String? get speechText => _speechText;
  int get burstTrigger => _burstTrigger;
  List<String>? get burstEmojis => _burstEmojis;
  int get tickleTrigger => _tickleTrigger;

  /// Changes the active pose of Hodhod.
  void setPose(HodhodPose nextPose, {String? speech}) {
    _revertTimer?.cancel();
    _revertPose = null;
    _revertSpeech = null;

    if (_pose != nextPose || (speech != null && _speechText != speech)) {
      _pose = nextPose;
      if (speech != null) {
        _speechText = speech;
      }
      notifyListeners();
    }
  }

  /// Sets speech text for the Duolingo-style bubble.
  void speak(String text) {
    if (_speechText != text) {
      _speechText = text;
      notifyListeners();
    }
  }

  /// Clears the speech bubble.
  void clearSpeech() {
    if (_speechText != null) {
      _speechText = null;
      notifyListeners();
    }
  }

  /// Triggers a jumping reaction with celebratory particle burst, automatically resetting after [duration].
  void react({
    HodhodPose reactionPose = HodhodPose.jump,
    String? speech,
    Duration duration = const Duration(milliseconds: 1350),
    bool autoRevert = true,
  }) {
    _scheduleReaction(
      targetPose: reactionPose,
      speech: speech ?? reactionPose.defaultSpeech,
      burstEmojis: const ['🎉', '✨', '⭐', '🎓', '🧡', '🔥'],
      duration: duration,
      autoRevert: autoRevert,
    );
  }

  /// Triggers a celebratory pose with particle burst, automatically resetting after [duration].
  void celebrate({
    String? speech,
    Duration duration = const Duration(milliseconds: 1350),
    bool autoRevert = true,
  }) {
    react(
      reactionPose: HodhodPose.jump,
      speech: speech,
      duration: duration,
      autoRevert: autoRevert,
    );
  }

  /// Triggers the guard / crest reaction without changing speech unless [speech] is provided.
  void tickle({
    String? speech,
    Duration duration = const Duration(milliseconds: 1350),
    bool autoRevert = true,
  }) {
    _tickleTrigger++;
    _scheduleReaction(
      targetPose: HodhodPose.crest,
      speech: speech,
      burstEmojis: const [],
      duration: duration,
      autoRevert: autoRevert,
    );
  }

  /// Triggers a defensive guard reaction ("don't touch me!"), automatically resetting after [duration].
  ///
  /// When [speech] is null, the current speech bubble text is preserved.
  void guard({
    String? speech,
    Duration duration = const Duration(milliseconds: 1800),
    bool autoRevert = true,
  }) {
    _scheduleReaction(
      targetPose: HodhodPose.guard,
      speech: speech,
      burstEmojis: const ['🙅', '✋', '🛡️', '💢', '😤'],
      duration: duration,
      autoRevert: autoRevert,
    );
  }

  void _scheduleReaction({
    required HodhodPose targetPose,
    String? speech,
    required List<String> burstEmojis,
    required Duration duration,
    required bool autoRevert,
  }) {
    _revertTimer?.cancel();

    // Preserve resting pose and speech if not already reacting
    if (_pose != HodhodPose.crest &&
        _pose != HodhodPose.jump &&
        _pose != HodhodPose.guard) {
      _revertPose = _pose;
      _revertSpeech = _speechText ?? _initialSpeech;
    }

    _pose = targetPose;
    if (speech != null) {
      _speechText = speech;
    }
    _burstEmojis = burstEmojis;
    _burstTrigger++;
    notifyListeners();

    if (autoRevert) {
      _revertTimer = Timer(duration, () {
        resetToInitial();
      });
    }
  }

  /// Resets Hodhod back to its resting / initial pose and speech.
  void resetToInitial() {
    _revertTimer?.cancel();
    final returnPose = _revertPose ?? _initialPose;
    final returnSpeech = _revertSpeech ?? _initialSpeech;
    _revertPose = null;
    _revertSpeech = null;
    _pose = returnPose;
    _speechText = returnSpeech;
    notifyListeners();
  }

  /// Triggers a particle burst around Hodhod.
  void burst({List<String>? emojis}) {
    _burstEmojis = emojis;
    _burstTrigger++;
    notifyListeners();
  }

  @override
  void dispose() {
    _revertTimer?.cancel();
    super.dispose();
  }
}
