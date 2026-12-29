import 'package:emoji_picker_flutter/emoji_picker_flutter.dart' as emoji;
import 'package:jahat/config/theme/app_colors.dart';
import 'package:material_ui/material_ui.dart';

class ChatComposer extends StatelessWidget {
  const ChatComposer({
    super.key,
    required this.controller,
    required this.focusNode,
    required this.hasAttachment,
    required this.fontSize,
    required this.onAttach,
    required this.onRecord,
    required this.onHold,
    required this.onRelease,
    required this.onSend,
    required this.onGif,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final bool hasAttachment;
  final double fontSize;
  final VoidCallback onHold;
  final ValueChanged<bool> onRelease;
  final VoidCallback onAttach, onRecord, onSend, onGif;

  void _showEmoji(BuildContext context) {
    focusNode.unfocus();
    final surface = Theme.of(context).colorScheme.surface;
    showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(ctx).bottom),
        child: SafeArea(
          top: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  IconButton(
                    tooltip: 'صفحه کلید',
                    icon: const Icon(Icons.keyboard_rounded),
                    onPressed: () {
                      Navigator.pop(ctx);
                      focusNode.requestFocus();
                    },
                  ),
                  Expanded(
                    child: ValueListenableBuilder(
                      valueListenable: controller,
                      builder: (_, value, _) => Text(
                        value.text,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: () {
                      Navigator.pop(ctx);
                      onGif();
                    },
                    child: const Text('GIF'),
                  ),
                ],
              ),
              Flexible(
                child: emoji.EmojiPicker(
                  textEditingController: controller,
                  config: emoji.Config(
                    emojiViewConfig: emoji.EmojiViewConfig(
                      backgroundColor: surface,
                    ),
                    categoryViewConfig: emoji.CategoryViewConfig(
                      backgroundColor: surface,
                    ),
                    bottomActionBarConfig: const emoji.BottomActionBarConfig(
                      backgroundColor: JahatColors.primary,
                    ),
                    searchViewConfig: emoji.SearchViewConfig(
                      backgroundColor: surface,
                      hintText: 'جستجوی ایموجی',
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      child: Row(
        textDirection: TextDirection.ltr,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Material(
              color: colors.surface,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(24),
                side: BorderSide(color: colors.outlineVariant),
              ),
              child: Row(
                textDirection: TextDirection.ltr,
                children: [
                  IconButton(
                    tooltip: 'ایموجی و GIF',
                    onPressed: () => _showEmoji(context),
                    icon: const Icon(Icons.emoji_emotions_outlined),
                  ),
                  Expanded(
                    child: TextField(
                      controller: controller,
                      focusNode: focusNode,
                      minLines: 1,
                      maxLines: 4,
                      style: TextStyle(
                        fontFamily: 'IRANSans',
                        fontSize: fontSize,
                      ),
                      decoration: InputDecoration(
                        hintText: hasAttachment ? 'افزودن توضیح…' : 'پیام…',
                        border: InputBorder.none,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                        disabledBorder: InputBorder.none,
                        errorBorder: InputBorder.none,
                        focusedErrorBorder: InputBorder.none,
                        filled: false,
                        isDense: true,
                        contentPadding: const EdgeInsets.symmetric(
                          vertical: 12,
                        ),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'پیوست',
                    onPressed: onAttach,
                    icon: const Icon(Icons.attach_file_rounded),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 6),
          ValueListenableBuilder(
            valueListenable: controller,
            builder: (_, value, _) {
              final send = hasAttachment || value.text.trim().isNotEmpty;
              return Tooltip(
                message: send ? 'ارسال پیام' : 'ضبط صدا',
                triggerMode: TooltipTriggerMode.manual,
                child: Listener(
                  onPointerCancel: send ? null : (_) => onRelease(true),
                  child: GestureDetector(
                    onLongPressStart: send ? null : (_) => onHold(),
                    onLongPressEnd: send
                        ? null
                        : (details) =>
                              onRelease(details.localPosition.dx < -48),
                    child: IconButton.filled(
                      style: IconButton.styleFrom(
                        backgroundColor: JahatColors.primary,
                        foregroundColor: Colors.white,
                        minimumSize: const Size.square(48),
                      ),
                      onPressed: send ? onSend : onRecord,
                      icon: AnimatedSwitcher(
                        duration: const Duration(milliseconds: 150),
                        child: Icon(
                          send ? Icons.send_rounded : Icons.mic_rounded,
                          textDirection: TextDirection.ltr,
                          key: ValueKey(send),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}
