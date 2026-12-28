import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_highlight/flutter_highlight.dart';
import 'package:flutter_highlight/themes/atom-one-dark.dart';
import 'package:flutter_highlight/themes/atom-one-light.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:intl/intl.dart' hide TextDirection;
import 'package:jahat/config/theme.dart' as theme_provider;
import 'package:jahat/pages/agent/chat.dart';
import 'package:jahat/widgets/chat/markdown_style_sheet.dart';
import 'package:markdown/markdown.dart' as md;
import 'package:url_launcher/url_launcher.dart';

/// Renders a single chat bubble (user or AI) with rich markdown, tools used, and status.
class ChatMessageBubble extends StatelessWidget {
  final ChatMessage message;
  final bool isDesktop;
  final Function(String)? onSuggestionTap;

  const ChatMessageBubble({
    super.key,
    required this.message,
    required this.isDesktop,
    this.onSuggestionTap,
  });

  String _formatToolsUsed(List<Map<String, dynamic>> tools) {
    final labels = tools
        .map(_formatToolLabel)
        .where((label) => label.trim().isNotEmpty && label != 'unknown')
        .toList();
    if (labels.isEmpty) {
      return 'Tools: unknown';
    }
    return 'Tools: ${labels.join(', ')}';
  }

  String _formatToolLabel(Map<String, dynamic> tool) {
    final name = tool['toolName']?.toString() ?? 'unknown';
    final status = tool['toolStatus']?.toString();
    if (status == 'completed') {
      return '$name (done)';
    }
    if (status == 'requested') {
      return '$name (running)';
    }
    return name;
  }

  void _openMarkdownLink(String? href) {
    if (href == null || href.trim().isEmpty) {
      return;
    }
    final uri = Uri.tryParse(href);
    if (uri == null) {
      return;
    }
    if (uri.scheme != 'http' && uri.scheme != 'https') {
      return;
    }
    unawaited(launchUrl(uri, mode: LaunchMode.externalApplication));
  }

  Widget _buildMarkdownMessage(
    BuildContext context,
    TextStyle messageTextStyle,
  ) {
    final theme = Theme.of(context);
    final isUser = message.isUser;
    final linkColor = isUser ? Colors.white : theme.colorScheme.primary;
    final inlineCodeBackground = isUser
        ? Colors.black.withValues(alpha: 0.2)
        : theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.7);
    final codeBlockBackground = isUser
        ? Colors.black.withValues(alpha: 0.25)
        : theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.6);
    final codeBorderColor = isUser
        ? Colors.white.withValues(alpha: 0.12)
        : theme.colorScheme.outlineVariant.withValues(alpha: 0.5);
    final codeTheme = isUser ? atomOneDarkTheme : atomOneLightTheme;
    final codeTextStyle = TextStyle(
      fontFamily: 'monospace',
      fontSize: 13,
      color: isUser ? Colors.white : theme.colorScheme.onSurface,
    );

    return MarkdownBody(
      data: message.content,
      selectable: true,
      softLineBreak: true,
      extensionSet: md.ExtensionSet.gitHubFlavored,
      onTapLink: (text, href, title) => _openMarkdownLink(href),
      styleSheet: jahatMarkdownStyleSheet(theme).copyWith(
        p: messageTextStyle,
        a: messageTextStyle.copyWith(
          color: linkColor,
          decoration: TextDecoration.underline,
        ),
        code: messageTextStyle.copyWith(
          fontFamily: 'monospace',
          fontSize: 13,
          backgroundColor: inlineCodeBackground,
        ),
        blockquote: messageTextStyle.copyWith(
          color: messageTextStyle.color?.withValues(alpha: 0.85),
        ),
        blockquoteDecoration: BoxDecoration(
          color: inlineCodeBackground,
          borderRadius: BorderRadius.circular(6),
        ),
        blockquotePadding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 8,
        ),
        listBullet: messageTextStyle,
        h1: messageTextStyle.copyWith(
          fontSize: 18,
          fontWeight: FontWeight.w600,
        ),
        h2: messageTextStyle.copyWith(
          fontSize: 16,
          fontWeight: FontWeight.w600,
        ),
        h3: messageTextStyle.copyWith(
          fontSize: 15,
          fontWeight: FontWeight.w600,
        ),
        codeblockDecoration: BoxDecoration(
          color: codeBlockBackground,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: codeBorderColor),
        ),
        codeblockPadding: const EdgeInsets.all(12),
      ),
      builders: {
        'pre': MarkdownCodeBlockBuilder(
          theme: codeTheme,
          backgroundColor: codeBlockBackground,
          borderColor: codeBorderColor,
          textStyle: codeTextStyle,
        ),
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final isUser = message.isUser;
    final messageTextStyle = TextStyle(
      color: isUser ? Colors.white : Theme.of(context).colorScheme.onSurface,
      fontSize: 14,
      fontFamily: 'IRANSans',
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(
        textDirection: TextDirection.ltr,
        mainAxisAlignment: isUser
            ? MainAxisAlignment.end
            : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!isUser) ...[
            _buildAvatar(context, isUser),
            const SizedBox(width: 8),
          ],
          Flexible(
            child: Column(
              textDirection: TextDirection.ltr,
              crossAxisAlignment: isUser
                  ? CrossAxisAlignment.end
                  : CrossAxisAlignment.start,
              children: [
                Container(
                  constraints: BoxConstraints(maxWidth: isDesktop ? 500 : 280),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: isUser
                        ? Theme.of(context).colorScheme.primary
                        : Theme.of(context).colorScheme.primary.withAlpha(30),
                    borderRadius: BorderRadius.only(
                      topLeft: Radius.circular(isUser ? 16 : 4),
                      topRight: Radius.circular(isUser ? 4 : 16),
                      bottomLeft: const Radius.circular(16),
                      bottomRight: const Radius.circular(16),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (message.imagePath != null)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8.0),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: kIsWeb
                                ? Image.network(
                                    message.imagePath!,
                                    fit: BoxFit.cover,
                                    width: 200,
                                  )
                                : Image.file(
                                    File(message.imagePath!),
                                    fit: BoxFit.cover,
                                    width: 200,
                                  ),
                          ),
                        ),
                      if (message.toolsUsed != null &&
                          message.toolsUsed!.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8.0),
                          child: Text(
                            _formatToolsUsed(message.toolsUsed!),
                            style: TextStyle(
                              fontSize: 10,
                              color: Theme.of(context)
                                  .colorScheme
                                  .onSurfaceVariant
                                  .withValues(alpha: 0.7),
                            ),
                          ),
                        ),
                      if (!isUser && message.status == MessageStatus.sending)
                        StreamingMessageContent(
                          text: message.content,
                          textStyle: messageTextStyle,
                        )
                      else if (message.content.isNotEmpty)
                        _buildMarkdownMessage(context, messageTextStyle),
                      if (!isUser && message.suggestions != null) ...[
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: message.suggestions!.map((suggestion) {
                            return InkWell(
                              onTap: () => onSuggestionTap?.call(suggestion),
                              borderRadius: BorderRadius.circular(16),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 6,
                                ),
                                decoration: BoxDecoration(
                                  color: Theme.of(context)
                                      .colorScheme
                                      .primaryContainer,
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(
                                    color: Theme.of(context).colorScheme.primary
                                        .withValues(alpha: 0.3),
                                  ),
                                ),
                                child: Text(
                                  suggestion,
                                  style: TextStyle(
                                    color: Theme.of(context)
                                        .colorScheme
                                        .primary,
                                    fontSize: 12,
                                    fontFamily: 'IRANSans',
                                  ),
                                ),
                              ),
                            );
                          }).toList(),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  DateFormat('HH:mm').format(message.timestamp),
                  style: Theme.of(context).textTheme.labelSmall,
                ),
              ],
            ),
          ),
          if (isUser) ...[
            const SizedBox(width: 8),
            _buildAvatar(context, isUser),
          ],
        ],
      ),
    );
  }

  Widget _buildAvatar(BuildContext context, bool isUser) {
    return Container(
      width: 32,
      height: 32,
      decoration: BoxDecoration(
        color: isUser
            ? theme_provider.M3Theme.warning
            : Theme.of(context).colorScheme.primary,
        shape: BoxShape.circle,
      ),
      child: Icon(
        isUser ? Icons.person : Icons.auto_awesome,
        size: 18,
        color: Colors.white,
      ),
    );
  }
}

/// Syntax-highlighted code block builder for markdown messages.
class MarkdownCodeBlockBuilder extends MarkdownElementBuilder {
  final Map<String, TextStyle> theme;
  final Color backgroundColor;
  final Color borderColor;
  final TextStyle textStyle;
  final EdgeInsets padding;
  final BorderRadius borderRadius;

  MarkdownCodeBlockBuilder({
    required this.theme,
    required this.backgroundColor,
    required this.borderColor,
    required this.textStyle,
  }) : padding = const EdgeInsets.all(12),
       borderRadius = const BorderRadius.all(Radius.circular(8));

  @override
  Widget visitElementAfter(md.Element element, TextStyle? preferredStyle) {
    final language = _extractLanguage(element);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.symmetric(vertical: 6),
      padding: padding,
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: borderRadius,
        border: Border.all(color: borderColor),
      ),
      child: HighlightView(
        element.textContent,
        language: language.isEmpty ? 'plaintext' : language,
        theme: theme,
        padding: EdgeInsets.zero,
        textStyle: textStyle,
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
    if (className == null) {
      return '';
    }
    final match = RegExp(r'language-([A-Za-z0-9_+-]+)').firstMatch(className);
    if (match != null) {
      return match.group(1) ?? '';
    }
    if (className.startsWith('language-')) {
      return className.substring('language-'.length);
    }
    return '';
  }
}

/// Typing indicator widget with mascot icon and animated dots.
class TypingIndicator extends StatefulWidget {
  const TypingIndicator({super.key});

  @override
  State<TypingIndicator> createState() => _TypingIndicatorState();
}

class _TypingIndicatorState extends State<TypingIndicator> {
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(
        textDirection: TextDirection.ltr,
        mainAxisAlignment: MainAxisAlignment.start,
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.primary,
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.auto_awesome,
              size: 18,
              color: Colors.white,
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.surfaceContainer,
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(16),
                topRight: Radius.circular(16),
                bottomLeft: Radius.circular(4),
                bottomRight: Radius.circular(16),
              ),
            ),
            child: TypingDots(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

/// Real-time streaming message text widget with blinking cursor.
class StreamingMessageContent extends StatelessWidget {
  final String text;
  final TextStyle textStyle;

  const StreamingMessageContent({
    super.key,
    required this.text,
    required this.textStyle,
  });

  @override
  Widget build(BuildContext context) {
    final cursorColor = Theme.of(context).colorScheme.onSurfaceVariant;
    final cursorHeight = (textStyle.fontSize ?? 14) * 1.15;
    return SelectableText.rich(
      TextSpan(
        style: textStyle,
        children: [
          TextSpan(text: text),
          WidgetSpan(
            alignment: PlaceholderAlignment.baseline,
            baseline: TextBaseline.alphabetic,
            child: TypingCursor(color: cursorColor, height: cursorHeight),
          ),
        ],
      ),
    );
  }
}

/// Three animated bouncing/pulsing dots for the typing indicator.
class TypingDots extends StatefulWidget {
  final double dotSize;
  final double spacing;
  final Color color;
  final double minOpacity;
  final double maxOpacity;
  final Duration duration;

  const TypingDots({super.key, required this.color})
    : dotSize = 8,
      spacing = 2,
      minOpacity = 0.3,
      maxOpacity = 1.0,
      duration = const Duration(milliseconds: 1500);

  @override
  State<TypingDots> createState() => _TypingDotsState();
}

class _TypingDotsState extends State<TypingDots>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(duration: widget.duration, vsync: this)
      ..repeat();
    _animation = CurvedAnimation(parent: _controller, curve: Curves.easeInOut);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _animation,
      builder: (context, child) {
        return Row(
          children: List.generate(3, (index) {
            final delay = index * 0.2;
            final value = (_animation.value - delay).clamp(0.0, 1.0);
            final opacity =
                widget.minOpacity +
                ((widget.maxOpacity - widget.minOpacity) * value);
            return Container(
              margin: EdgeInsets.symmetric(horizontal: widget.spacing),
              width: widget.dotSize,
              height: widget.dotSize,
              decoration: BoxDecoration(
                color: widget.color.withValues(alpha: opacity),
                shape: BoxShape.circle,
              ),
            );
          }),
        );
      },
    );
  }
}

/// Blinking vertical cursor shown during streaming tokens.
class TypingCursor extends StatefulWidget {
  final Color color;
  final double height;
  final double width;
  final double radius;
  final Duration duration;

  const TypingCursor({super.key, required this.color, required this.height})
    : width = 2,
      radius = 1,
      duration = const Duration(milliseconds: 700);

  @override
  State<TypingCursor> createState() => _TypingCursorState();
}

class _TypingCursorState extends State<TypingCursor>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(duration: widget.duration, vsync: this)
      ..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: Tween<double>(begin: 1, end: 0.1).animate(_controller),
      child: Container(
        width: widget.width,
        height: widget.height,
        margin: const EdgeInsets.only(left: 2),
        decoration: BoxDecoration(
          color: widget.color,
          borderRadius: BorderRadius.circular(widget.radius),
        ),
      ),
    );
  }
}
