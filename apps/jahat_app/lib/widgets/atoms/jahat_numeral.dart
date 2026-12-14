import 'package:material_ui/material_ui.dart';
import 'package:jahat/utils/bidi.dart';
import 'package:jahat/utils/numeral_formatter.dart';

/// Mandatory atom for displaying numbers in the application.
/// Strictly enforces Persian vs Latin numeral scripts.
class JahatNumeral extends StatelessWidget {
  final num value;
  final NumeralScript script;
  final TextStyle? style;
  final String? prefix;
  final String? suffix;
  final bool showCommas;
  final int? decimalDigits;

  const JahatNumeral({
    super.key,
    required this.value,
    required this.script,
    this.style,
    this.prefix,
    this.suffix,
    this.showCommas = false,
    this.decimalDigits,
  });

  /// Factory for Persian numbers (XP, HP, streak, gems, rank, levels)
  const JahatNumeral.persian(
    this.value, {
    super.key,
    this.style,
    this.prefix,
    this.suffix,
    this.showCommas = false,
    this.decimalDigits,
  }) : script = NumeralScript.persian;

  /// Factory for Latin numbers (timecodes, file sizes, formulas)
  const JahatNumeral.latin(
    this.value, {
    super.key,
    this.style,
    this.prefix,
    this.suffix,
    this.showCommas = false,
    this.decimalDigits,
  }) : script = NumeralScript.latin;

  @override
  Widget build(BuildContext context) {
    final formatted = NumeralFormatter.format(
      value,
      script: script,
      showCommas: showCommas,
      decimalDigits: decimalDigits,
    );

    final fullText = '${prefix ?? ''}$formatted${suffix ?? ''}';
    final output = script == NumeralScript.latin
        ? JahatBidi.wrapLatin(fullText)
        : fullText;

    return Text(
      output,
      style: style,
      textDirection: script == NumeralScript.persian
          ? TextDirection.rtl
          : TextDirection.ltr,
    );
  }
}
