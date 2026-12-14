import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:material_ui/material_ui.dart';

/// Base markdown stylesheet from a `material_ui` [ThemeData].
///
/// `MarkdownStyleSheet.fromTheme` only accepts legacy `flutter/material`
/// `ThemeData`, so it cannot see our migrated theme.
// ponytail: mirrors flutter_markdown defaults; drop when flutter_markdown_plus lands.
MarkdownStyleSheet jahatMarkdownStyleSheet(ThemeData theme) {
  final body = theme.textTheme.bodyMedium ?? const TextStyle(fontSize: 14);
  final scheme = theme.colorScheme;
  final surface = scheme.surfaceContainerHighest;

  return MarkdownStyleSheet(
    a: TextStyle(color: scheme.primary),
    p: body,
    pPadding: EdgeInsets.zero,
    code: body.copyWith(
      backgroundColor: surface,
      fontFamily: 'monospace',
      fontSize: (body.fontSize ?? 14) * 0.85,
    ),
    h1: theme.textTheme.headlineSmall,
    h2: theme.textTheme.titleLarge,
    h3: theme.textTheme.titleMedium,
    h4: theme.textTheme.bodyLarge,
    h5: theme.textTheme.bodyLarge,
    h6: theme.textTheme.bodyLarge,
    em: const TextStyle(fontStyle: FontStyle.italic),
    strong: const TextStyle(fontWeight: FontWeight.bold),
    del: const TextStyle(decoration: TextDecoration.lineThrough),
    blockquote: body,
    img: body,
    checkbox: body.copyWith(color: scheme.primary),
    blockSpacing: 8,
    listIndent: 24,
    listBullet: body,
    listBulletPadding: const EdgeInsets.only(right: 4),
    tableHead: const TextStyle(fontWeight: FontWeight.w600),
    tableBody: body,
    tableHeadAlign: TextAlign.center,
    tablePadding: const EdgeInsets.only(bottom: 4),
    tableBorder: TableBorder.all(color: scheme.outlineVariant),
    tableColumnWidth: const FlexColumnWidth(),
    tableCellsPadding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
    tableCellsDecoration: const BoxDecoration(),
    blockquotePadding: const EdgeInsets.all(8),
    blockquoteDecoration: BoxDecoration(
      color: surface,
      borderRadius: BorderRadius.circular(2),
    ),
    codeblockPadding: const EdgeInsets.all(8),
    codeblockDecoration: BoxDecoration(
      color: surface,
      borderRadius: BorderRadius.circular(2),
    ),
    horizontalRuleDecoration: BoxDecoration(
      border: Border(top: BorderSide(width: 5, color: scheme.outlineVariant)),
    ),
  );
}
