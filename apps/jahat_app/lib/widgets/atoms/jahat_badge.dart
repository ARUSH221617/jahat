import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/utils/numeral_formatter.dart';

class JahatBadge extends StatelessWidget {
  final String? label;
  final int? count;
  final Color? backgroundColor;
  final Color? textColor;

  const JahatBadge({
    super.key,
    this.label,
    this.count,
    this.backgroundColor,
    this.textColor,
  }) : assert(
         label != null || count != null,
         'Either label or count must be provided',
       );

  @override
  Widget build(BuildContext context) {
    final effectiveBg = backgroundColor ?? JahatColors.primary;
    final effectiveFg = textColor ?? Colors.white;

    final text = count != null
        ? NumeralFormatter.format(count!, script: NumeralScript.persian)
        : label!;

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space6,
        vertical: AppDimensions.space2,
      ),
      constraints: const BoxConstraints(minWidth: 20, minHeight: 20),
      decoration: BoxDecoration(
        color: effectiveBg,
        borderRadius: BorderRadius.circular(AppDimensions.radiusPill),
      ),
      alignment: Alignment.center,
      child: Text(
        text,
        style: TextStyle(
          fontFamily: 'IRANSans',
          fontSize: 11,
          fontWeight: FontWeight.bold,
          color: effectiveFg,
          height: 1.2,
        ),
      ),
    );
  }
}
