import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_hooks/flutter_hooks.dart';

/// A hook that sets a custom status bar color.
///
/// - [color]: The color to set the status bar to.
/// - [isCurrentRoute]: Whether the current route is active.
/// - [noSetBGColor]: Whether to set the background color.
/// - [automaticSystemUiAdjustment]: Whether to automatically adjust the system UI.
///
/// Returns a function that resets the status bar color to its previous state.
VoidCallback useCustomStatusBarColor(
  Color color,
  bool isCurrentRoute, {
  bool noSetBGColor = false,
  bool? automaticSystemUiAdjustment,
}) {
  final context = useContext();
  final backgroundColor = Theme.of(context).scaffoldBackgroundColor;
  // ignore: invalid_use_of_visible_for_testing_member
  final previousState = SystemChrome.latestStyle;

  void resetStatusbar() => previousState != null
      ? SystemChrome.setSystemUIOverlayStyle(previousState)
      : SystemChrome.setSystemUIOverlayStyle(
          SystemUiOverlayStyle(
            statusBarColor: backgroundColor, // status bar color
            statusBarIconBrightness: backgroundColor.computeLuminance() > 0.179
                ? Brightness.dark
                : Brightness.light,
          ),
        );

  // ignore: invalid_use_of_visible_for_testing_member
  final statusBarColor = SystemChrome.latestStyle?.statusBarColor;

  useEffect(() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (automaticSystemUiAdjustment != null) {
        // ignore: deprecated_member_use
        WidgetsBinding.instance.renderView.automaticSystemUiAdjustment =
            automaticSystemUiAdjustment;
      }
      if (isCurrentRoute && statusBarColor != color) {
        final isLight = color.computeLuminance() > 0.179;
        SystemChrome.setSystemUIOverlayStyle(
          SystemUiOverlayStyle(
            statusBarColor: noSetBGColor
                ? Colors.transparent
                : color, // status bar color
            statusBarIconBrightness: isLight
                ? Brightness.dark
                : Brightness.light,
          ),
        );
      } else if (!isCurrentRoute && statusBarColor == color) {
        resetStatusbar();
      }
    });
    return () {
      if (automaticSystemUiAdjustment != null) {
        // ignore: deprecated_member_use
        WidgetsBinding.instance.renderView.automaticSystemUiAdjustment = false;
      }
    };
  }, [color, isCurrentRoute, statusBarColor]);

  useEffect(() {
    return resetStatusbar;
  }, []);

  return resetStatusbar;
}
