import 'dart:io';

import 'package:flutter/foundation.dart';

/// Whether the current platform is a desktop platform.
final kIsDesktop = kIsLinux || kIsMacOS;

/// Whether the current platform is a mobile platform.
final kIsMobile = kIsAndroid || kIsIOS;

/// Whether the application is running in a Flatpak container.
final kIsFlatpak = kIsWeb ? false : Platform.environment["FLATPAK_ID"] != null;

/// Whether the current platform is macOS.
final kIsMacOS = kIsWeb ? false : Platform.isMacOS;

/// Whether the current platform is Linux.
final kIsLinux = kIsWeb ? false : Platform.isLinux;

/// Whether the current platform is Android.
final kIsAndroid = kIsWeb ? false : Platform.isAndroid;

/// Whether the current platform is iOS.
final kIsIOS = kIsWeb ? false : Platform.isIOS;
