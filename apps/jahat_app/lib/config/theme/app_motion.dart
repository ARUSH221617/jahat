import 'package:material_ui/material_ui.dart';

/// Motion tokens for durations, curves, and stagger budgets.
class JahatMotion {
  // Durations (ms) — multiply by moodTheme.motionScale
  static const int instant = 90;
  static const int fast = 160;
  static const int standard = 240;
  static const int moderate = 360;
  static const int slow = 600;
  static const int cinematic = 900;

  // Duration helpers
  static const Duration durationInstant = Duration(milliseconds: instant);
  static const Duration durationFast = Duration(milliseconds: fast);
  static const Duration durationStandard = Duration(milliseconds: standard);
  static const Duration durationModerate = Duration(milliseconds: moderate);
  static const Duration durationSlow = Duration(milliseconds: slow);
  static const Duration durationCinematic = Duration(milliseconds: cinematic);

  // Curves
  static const Curve enter = Curves.easeOutCubic;
  static const Curve exit = Curves.easeInCubic;
  static const Curve spring =
      Curves.easeOutBack; // overshoot, use <= 1.06 scale
  static const Curve settle = Curves.easeInOutCubic;
  static const Curve ambient = Curves.easeInOutSine; // loops only

  // Stagger
  static const int staggerStep = 60;
  static const Duration durationStagger = Duration(milliseconds: staggerStep);
}
