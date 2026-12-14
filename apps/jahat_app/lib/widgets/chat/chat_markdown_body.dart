import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_highlight/flutter_highlight.dart';
import 'package:flutter_highlight/themes/atom-one-dark.dart';
import 'package:flutter_highlight/themes/atom-one-light.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/widgets/chat/markdown_style_sheet.dart';
import 'package:markdown/markdown.dart' as md;
import 'package:url_launcher/url_launcher.dart';

/// Rich Markdown rendering widget for AI assistant responses in Jahat chat.
/// Features RTL Persian layout, syntax-highlighted code blocks, and copy-code action.
class ChatMarkdownBody extends StatelessWidget {
  final String data;
  final bool isDark;

  const ChatMarkdownBody({super.key, required this.data, required this.isDark});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final highlightTheme = isDark ? atomOneDarkTheme : atomOneLightTheme;
    final codeBg = isDark ? const Color(0xFF1E222B) : const Color(0xFFF4F6F9);
    final codeBorder = isDark ? Colors.white12 : Colors.black12;

    return Directionality(
      textDirection: TextDirection.rtl,
      child: MarkdownBody(
        data: data,
        selectable: true,
        onTapLink: (text, href, title) {
          if (href != null && href.isNotEmpty) {
            final uri = Uri.tryParse(href);
            if (uri != null) {
              launchUrl(uri, mode: LaunchMode.externalApplication);
            }
          }
        },
        styleSheet: jahatMarkdownStyleSheet(theme).copyWith(
          p: TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 13.5,
            height: 1.55,
            color: isDark ? JahatColors.foregroundDark : JahatColors.foreground,
          ),
          h1: TextStyle(
            fontFamily: 'IRANYekan',
            fontSize: 18,
            fontWeight: FontWeight.bold,
            color: JahatColors.primary,
          ),
          h2: TextStyle(
            fontFamily: 'IRANYekan',
            fontSize: 16,
            fontWeight: FontWeight.bold,
            color: JahatColors.primary,
          ),
          h3: TextStyle(
            fontFamily: 'IRANSans',
            fontSize: 14.5,
            fontWeight: FontWeight.bold,
            color: isDark ? JahatColors.foregroundDark : JahatColors.foreground,
          ),
          listBullet: TextStyle(
            color: JahatColors.primary,
            fontSize: 14,
            fontWeight: FontWeight.bold,
          ),
          code: TextStyle(
            fontFamily: 'monospace',
            fontSize: 12,
            color: JahatColors.primary,
            backgroundColor: JahatColors.primary.withValues(alpha: 0.1),
          ),
          codeblockPadding: EdgeInsets.zero,
          codeblockDecoration: BoxDecoration(
            color: codeBg,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: codeBorder),
          ),
        ),
        builders: {
          'pre': _MarkdownCodeBlockBuilder(
            context: context,
            theme: highlightTheme,
            backgroundColor: codeBg,
            borderColor: codeBorder,
            isDark: isDark,
          ),
        },
      ),
    );
  }
}

class _MarkdownCodeBlockBuilder extends MarkdownElementBuilder {
  final BuildContext context;
  final Map<String, TextStyle> theme;
  final Color backgroundColor;
  final Color borderColor;
  final bool isDark;

  _MarkdownCodeBlockBuilder({
    required this.context,
    required this.theme,
    required this.backgroundColor,
    required this.borderColor,
    required this.isDark,
  });

  @override
  bool isBlockElement() => true;

  @override
  Widget? visitText(md.Text text, TextStyle? preferredStyle) =>
      const SizedBox.shrink();

  @override
  Widget visitElementAfter(md.Element element, TextStyle? preferredStyle) {
    final language = _extractLanguage(element);
    final rawCode = element.textContent.trim();

    return Container(
      width: double.infinity,
      margin: const EdgeInsets.symmetric(vertical: 8),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Header: Language chip + Copy Button
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: isDark
                  ? Colors.black26
                  : Colors.black.withValues(alpha: 0.04),
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(10),
              ),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  language.isNotEmpty ? language.toUpperCase() : 'CODE',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: isDark ? Colors.white60 : Colors.black54,
                  ),
                ),
                InkWell(
                  onTap: () {
                    Clipboard.setData(ClipboardData(text: rawCode));
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                          'کد با موفقیت کپی شد',
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 12,
                          ),
                        ),
                        duration: Duration(seconds: 1),
                        behavior: SnackBarBehavior.floating,
                      ),
                    );
                  },
                  borderRadius: BorderRadius.circular(6),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    child: Row(
                      children: [
                        Icon(
                          Icons.copy_rounded,
                          size: 13,
                          color: isDark ? Colors.white70 : Colors.black54,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          'کپی',
                          style: TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 11,
                            color: isDark ? Colors.white70 : Colors.black54,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Code Content (LTR with Horizontal Scroll)
          Directionality(
            textDirection: TextDirection.ltr,
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.all(12),
              physics: const BouncingScrollPhysics(),
              child: Stack(
                children: [
                  Opacity(
                    opacity: 0,
                    child: Text(
                      rawCode,
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 12.5,
                        height: 1.45,
                      ),
                    ),
                  ),
                  HighlightView(
                    rawCode,
                    language: language.isEmpty ? 'plaintext' : language,
                    theme: theme,
                    padding: EdgeInsets.zero,
                    textStyle: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 12.5,
                      height: 1.45,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _extractLanguage(md.Element element) {
    String? className;
    for (final child in element.children ?? const []) {
      if (child is md.Element && child.tag == 'code') {
        className = child.attributes['class'];
        break;
      }
    }
    className ??= element.attributes['class'];
    if (className == null) return '';
    final match = RegExp(r'language-([A-Za-z0-9_+-]+)').firstMatch(className);
    if (match != null) return match.group(1) ?? '';
    if (className.startsWith('language-')) {
      return className.substring('language-'.length);
    }
    return '';
  }
}
