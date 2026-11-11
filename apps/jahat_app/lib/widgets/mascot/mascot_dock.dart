import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show HapticFeedback;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:jahat/config/providers/mascot_provider.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/app_motion.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/widgets/mascot/mascot_bubble.dart';
import 'package:jahat/widgets/mascot/mascot_view.dart';

/// Docked companion overlay (§4.2) that persists across screens,
/// reacts to real state, and optionally starts a voice conversation.
class MascotDock extends ConsumerWidget {
  final VoidCallback? onTap;
  final double? bottom;
  final double? left;
  final double? customSize;
  final bool showBubble;
  final Duration? animationDuration;
  final Curve? animationCurve;
  final bool startsVoiceChat;
  final bool forceVisible;

  const MascotDock({
    super.key,
    this.onTap,
    this.bottom,
    this.left,
    this.customSize,
    this.showBubble = true,
    this.animationDuration,
    this.animationCurve,
    this.startsVoiceChat = false,
    this.forceVisible = false,
  });

  void _handleTap(BuildContext context, WidgetRef ref) {
    HapticFeedback.mediumImpact();
    if (onTap != null) {
      onTap!();
      return;
    }

    if (startsVoiceChat) {
      ref
          .read(mascotControllerProvider.notifier)
          .react(MascotState.happy, speechText: 'در حال شروع گفتگوی صوتی...');
      try {
        context.push('/voice-chat');
      } catch (_) {
        // Context might not be wrapped in GoRouter during isolated widget tests
      }
    } else {
      ref
          .read(mascotControllerProvider.notifier)
          .react(MascotState.happy, speechText: 'سلام! برای یادگیری آماده‌ای؟');
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final dockPos = ref.watch(mascotDockProvider);
    final mascotState = ref.watch(mascotControllerProvider);

    if (dockPos == MascotDockPosition.dockHidden && !forceVisible) {
      return const SizedBox.shrink();
    }

    final double baseSize = switch (dockPos) {
      MascotDockPosition.dockCorner => 64.0,
      MascotDockPosition.dockArena => 96.0,
      MascotDockPosition.dockFull => 180.0,
      MascotDockPosition.dockHidden => 64.0,
    };
    final double size = customSize ?? baseSize;

    return AnimatedPositioned(
      duration: animationDuration ?? JahatMotion.durationStandard,
      curve: animationCurve ?? JahatMotion.settle,
      bottom:
          bottom ??
          (dockPos == MascotDockPosition.dockFull
              ? 120.0
              : AppDimensions.space24),
      left:
          left ??
          (dockPos == MascotDockPosition.dockFull
              ? null
              : AppDimensions.space16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Speech Bubble if active
          if (showBubble && mascotState.activeBubble != null) ...[
            MascotBubble(
              text: mascotState.activeBubble!,
              onDismiss: () =>
                  ref.read(mascotControllerProvider.notifier).dismissBubble(),
            ),
            const SizedBox(height: AppDimensions.space8),
          ],

          // Cat Mascot Character (tap starts voice conversation when configured)
          TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: size, end: size),
            duration: animationDuration ?? JahatMotion.durationStandard,
            curve: animationCurve ?? JahatMotion.settle,
            builder: (context, animatedSize, _) {
              return MascotView(
                size: animatedSize,
                state: mascotState.currentState,
                onTap: () => _handleTap(context, ref),
              );
            },
          ),
        ],
      ),
    );
  }
}
