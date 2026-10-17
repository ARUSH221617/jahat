import 'package:flutter/foundation.dart';
import 'package:jahat/widgets/hodhod/hodhod_pose.dart';

/// Controller for imperatively controlling [HodhodAnimationWidget].
class HodhodController extends ChangeNotifier {
  HodhodPose _pose;
  String? _speechText;
  int _burstTrigger = 0;
  List<String>? _burstEmojis;
  int _tickleTrigger = 0;

  HodhodController({
    HodhodPose initialPose = HodhodPose.wave,
    String? initialSpeech,
  }) : _pose = initialPose,
       _speechText = initialSpeech;

  HodhodPose get pose => _pose;
  String? get speechText => _speechText;
  int get burstTrigger => _burstTrigger;
  List<String>? get burstEmojis => _burstEmojis;
  int get tickleTrigger => _tickleTrigger;

  /// Changes the active pose of Hodhod.
  void setPose(HodhodPose nextPose, {String? speech}) {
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

  /// Triggers a celebratory pose with particle burst.
  void celebrate({String? speech}) {
    setPose(HodhodPose.jump, speech: speech ?? HodhodPose.jump.defaultSpeech);
    burst(emojis: const ['🎉', '✨', '⭐', '🎓', '🧡', '🔥']);
  }

  /// Triggers the tickle / crest reaction.
  void tickle({String? speech}) {
    _tickleTrigger++;
    setPose(HodhodPose.crest, speech: speech ?? HodhodPose.crest.defaultSpeech);
    burst(emojis: const ['✨', '🧡', '⭐', '🎓', '💫']);
  }

  /// Triggers a particle burst around Hodhod.
  void burst({List<String>? emojis}) {
    _burstEmojis = emojis;
    _burstTrigger++;
    notifyListeners();
  }
}
