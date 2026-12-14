import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';

class JahatSkeleton extends StatefulWidget {
  final double? width;
  final double? height;
  final BorderRadius? borderRadius;
  final BoxShape shape;

  const JahatSkeleton({
    super.key,
    this.width,
    this.height,
    this.borderRadius,
    this.shape = BoxShape.rectangle,
  });

  const JahatSkeleton.circle({super.key, required double size})
    : width = size,
      height = size,
      borderRadius = null,
      shape = BoxShape.circle;

  const JahatSkeleton.pill({super.key, this.width, this.height = 32.0})
    : borderRadius = const BorderRadius.all(
        Radius.circular(AppDimensions.radiusPill),
      ),
      shape = BoxShape.rectangle;

  const JahatSkeleton.rectangular({
    super.key,
    this.width,
    this.height,
    this.borderRadius = const BorderRadius.all(
      Radius.circular(AppDimensions.radiusMd),
    ),
  }) : shape = BoxShape.rectangle;

  @override
  State<JahatSkeleton> createState() => _JahatSkeletonState();
}

class _JahatSkeletonState extends State<JahatSkeleton>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1500),
    )..repeat();

    _animation = Tween<double>(begin: -1.0, end: 2.0).animate(
      CurvedAnimation(parent: _controller, curve: Curves.easeInOutSine),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.of(context).disableAnimations) {
      final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
      final baseColor = moodTheme?.surfaceSunken ?? Colors.grey.shade300;
      return Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(
          color: baseColor,
          shape: widget.shape,
          borderRadius: widget.shape == BoxShape.rectangle
              ? (widget.borderRadius ??
                    BorderRadius.circular(AppDimensions.radiusMd))
              : null,
        ),
      );
    }

    final moodTheme = Theme.of(context).extension<JahatMoodTheme>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final baseColor =
        moodTheme?.surfaceSunken ??
        (isDark ? const Color(0xFF142028) : const Color(0xFFE8F4F9));
    final highlightColor =
        moodTheme?.surfaceElevated ??
        (isDark ? const Color(0xFF22323D) : const Color(0xFFFFFFFF));

    return AnimatedBuilder(
      animation: _animation,
      builder: (context, child) {
        return Container(
          width: widget.width,
          height: widget.height,
          decoration: BoxDecoration(
            shape: widget.shape,
            borderRadius: widget.shape == BoxShape.rectangle
                ? (widget.borderRadius ??
                      BorderRadius.circular(AppDimensions.radiusMd))
                : null,
            gradient: LinearGradient(
              begin: Alignment(_animation.value - 1, 0),
              end: Alignment(_animation.value, 0),
              colors: [baseColor, highlightColor, baseColor],
            ),
          ),
        );
      },
    );
  }
}
