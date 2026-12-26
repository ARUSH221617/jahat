import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

Future<void> copyDiagnostics(
  BuildContext context,
  Map<String, Object?> snapshot,
) async {
  final text = const JsonEncoder.withIndent('  ').convert(snapshot);
  try {
    await Clipboard.setData(ClipboardData(text: text));
    if (!context.mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('گزارش در کلیپ‌بورد کپی شد.')));
  } catch (_) {
    if (!context.mounted) return;
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('گزارش قابل کپی'),
        content: SingleChildScrollView(
          child: SelectableText(text, textDirection: TextDirection.ltr),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('بستن'),
          ),
        ],
      ),
    );
  }
}
