import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/services/mascot/mascot_controller.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';

final mascotControllerProvider =
    NotifierProvider<MascotController, MascotControllerState>(
      MascotController.new,
    );

/// Route-aware mascot dock position controller
final mascotDockProvider = Provider<MascotDockPosition>((ref) {
  final path = ref.watch(currentRoutePathProvider);

  if (path.startsWith('/exam/boss')) {
    return MascotDockPosition.dockArena;
  }
  if (path.startsWith('/pet') || path.startsWith('/gamification/pet')) {
    return MascotDockPosition.dockFull;
  }
  if (path.startsWith('/exam/')) {
    return MascotDockPosition.dockHidden;
  }

  return MascotDockPosition.dockCorner;
});
