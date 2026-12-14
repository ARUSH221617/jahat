import 'package:material_ui/material_ui.dart';
import 'package:flutter_hooks/flutter_hooks.dart';

/// A hook that returns a value based on the current brightness.
///
/// - [lightValue]: The value to return when the brightness is light.
/// - [darkValue]: The value to return when the brightness is dark.
///
/// Returns the appropriate value based on the current brightness.
T useBrightnessValue<T>(T lightValue, T darkValue) {
  final context = useContext();

  return Theme.of(context).brightness == Brightness.light
      ? lightValue
      : darkValue;
}
