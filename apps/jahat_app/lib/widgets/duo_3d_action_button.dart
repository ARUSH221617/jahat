import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// Duolingo-style 3D tactile push button with bottom lip, press feedback, and loading state.
class Duo3DActionButton extends StatefulWidget {
  final String label;
  final Color backgroundColor;
  final Color lipColor;
  final Color? borderColor;
  final Color textColor;
  final IconData? icon;
  final VoidCallback? onTap;
  final bool isLoading;
  final double fontSize;
  final double borderRadius;

  const Duo3DActionButton({
    super.key,
    required this.label,
    required this.backgroundColor,
    required this.lipColor,
    this.borderColor,
    required this.textColor,
    this.icon,
    required this.onTap,
    this.isLoading = false,
    this.fontSize = 16.0,
    this.borderRadius = 16.0,
  });

  /// Factory constructor for the Primary Blue 3D button.
  factory Duo3DActionButton.primary({
    Key? key,
    required String label,
    required VoidCallback? onTap,
    IconData? icon,
    bool isLoading = false,
    double fontSize = 16.0,
  }) {
    return Duo3DActionButton(
      key: key,
      label: label,
      backgroundColor: const Color(0xFF4788F2),
      lipColor: const Color(0xFF2B66C9),
      textColor: Colors.white,
      icon: icon,
      onTap: onTap,
      isLoading: isLoading,
      fontSize: fontSize,
    );
  }

  /// Factory constructor for the Outline White 3D button.
  factory Duo3DActionButton.outline({
    Key? key,
    required String label,
    required VoidCallback? onTap,
    IconData? icon,
    bool isLoading = false,
    double fontSize = 16.0,
  }) {
    return Duo3DActionButton(
      key: key,
      label: label,
      backgroundColor: Colors.white,
      lipColor: const Color(0xFFCBD5E1),
      borderColor: const Color(0xFFE2E8F0),
      textColor: const Color(0xFF4788F2),
      icon: icon,
      onTap: onTap,
      isLoading: isLoading,
      fontSize: fontSize,
    );
  }

  @override
  State<Duo3DActionButton> createState() => _Duo3DActionButtonState();
}

class _Duo3DActionButtonState extends State<Duo3DActionButton> {
  bool _pressed = false;

  bool get _isEnabled => widget.onTap != null && !widget.isLoading;

  @override
  Widget build(BuildContext context) {
    final effectiveOpacity = widget.isLoading ? 1.0 : (_isEnabled ? 1.0 : 0.65);

    return Opacity(
      opacity: effectiveOpacity,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: _isEnabled ? (_) => setState(() => _pressed = true) : null,
        onTapUp: _isEnabled
            ? (_) {
                setState(() => _pressed = false);
                HapticFeedback.lightImpact();
                widget.onTap?.call();
              }
            : null,
        onTapCancel: _isEnabled ? () => setState(() => _pressed = false) : null,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 80),
          margin: EdgeInsets.only(top: _pressed ? 3.5 : 0.0),
          padding: EdgeInsets.only(bottom: _pressed ? 0.5 : 4.0),
          decoration: BoxDecoration(
            color: widget.lipColor,
            borderRadius: BorderRadius.circular(widget.borderRadius),
          ),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(vertical: 13, horizontal: 24),
            decoration: BoxDecoration(
              color: widget.backgroundColor,
              borderRadius: BorderRadius.circular(widget.borderRadius),
              border: widget.borderColor != null
                  ? Border.all(color: widget.borderColor!, width: 2)
                  : null,
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (widget.isLoading)
                  SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      valueColor: AlwaysStoppedAnimation<Color>(
                        widget.textColor,
                      ),
                    ),
                  )
                else ...[
                  if (widget.icon != null) ...[
                    Icon(widget.icon, color: widget.textColor, size: 20),
                    const SizedBox(width: 8),
                  ],
                  Flexible(
                    child: Text(
                      widget.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: 'IRANYekan',
                        fontSize: widget.fontSize,
                        fontWeight: FontWeight.w800,
                        color: widget.textColor,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
