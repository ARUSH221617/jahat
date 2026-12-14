import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/models/chat/chat_room_model.dart';

/// Modal bottom sheet presenting chat room details, participant info, and management options.
class ChatRoomInfoSheet extends StatelessWidget {
  final ChatRoom room;
  final bool isMuted;
  final VoidCallback onToggleMute;
  final VoidCallback onClearHistory;
  final VoidCallback onDeleteRoom;

  const ChatRoomInfoSheet({
    super.key,
    required this.room,
    required this.isMuted,
    required this.onToggleMute,
    required this.onClearHistory,
    required this.onDeleteRoom,
  });

  static Future<void> show(
    BuildContext context, {
    required ChatRoom room,
    required bool isMuted,
    required VoidCallback onToggleMute,
    required VoidCallback onClearHistory,
    required VoidCallback onDeleteRoom,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => ChatRoomInfoSheet(
        room: room,
        isMuted: isMuted,
        onToggleMute: onToggleMute,
        onClearHistory: onClearHistory,
        onDeleteRoom: onDeleteRoom,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final isAi =
        room.id.contains('ai') ||
        room.title.contains('جهت‌یار') ||
        room.title.contains('هد‌هد') ||
        room.title.contains('هوش') ||
        room.title.contains('AI');

    String typeLabel = 'گفتگوی خصوصی';
    IconData typeIcon = Icons.person_rounded;
    switch (room.type) {
      case ChatRoomType.group:
        typeLabel = 'گروه کلاسی';
        typeIcon = Icons.group_rounded;
        break;
      case ChatRoomType.channel:
        typeLabel = 'کانال اطلاعیه‌ها';
        typeIcon = Icons.campaign_rounded;
        break;
      case ChatRoomType.support:
        typeLabel = 'پشتیبانی درسی';
        typeIcon = Icons.support_agent_rounded;
        break;
      case ChatRoomType.direct:
        if (isAi) {
          typeLabel = 'دستیار هوشمند ۲۴ ساعته';
          typeIcon = Icons.auto_awesome_rounded;
        }
        break;
    }

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Material(
        color: isDark ? JahatColors.cardDark : Colors.white,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        clipBehavior: Clip.antiAlias,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.grey.shade400,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 20),

              // Avatar & Title Header
              Row(
                children: [
                  CircleAvatar(
                    radius: 28,
                    backgroundColor: JahatColors.primary.withValues(
                      alpha: 0.15,
                    ),
                    child: Icon(typeIcon, color: JahatColors.primary, size: 28),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          room.title,
                          style: const TextStyle(
                            fontFamily: 'IRANYekan',
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        const SizedBox(height: 4),
                        Text(
                          typeLabel,
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 12,
                            color: JahatColors.primary,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              const Divider(height: 1),
              const SizedBox(height: 10),

              // Mute Notifications Tile
              SwitchListTile(
                secondary: Icon(
                  isMuted
                      ? Icons.notifications_off_rounded
                      : Icons.notifications_active_rounded,
                  color: isMuted ? Colors.grey : JahatColors.primary,
                ),
                title: const Text(
                  'بی‌صدا کردن اعلان‌ها',
                  style: TextStyle(fontFamily: 'IRANSans', fontSize: 13.5),
                ),
                value: isMuted,
                onChanged: (_) {
                  if (Navigator.of(context).canPop()) {
                    Navigator.of(context).pop();
                  }
                  onToggleMute();
                },
              ),

              // Clear Conversation History Tile
              ListTile(
                leading: const Icon(
                  Icons.cleaning_services_rounded,
                  color: Colors.orange,
                ),
                title: const Text(
                  'پاک‌سازی تاریخچه پیام‌ها',
                  style: TextStyle(fontFamily: 'IRANSans', fontSize: 13.5),
                ),
                onTap: () {
                  if (Navigator.of(context).canPop()) {
                    Navigator.of(context).pop();
                  }
                  onClearHistory();
                },
              ),

              // Delete Conversation / Room Tile
              ListTile(
                leading: const Icon(
                  Icons.delete_forever_rounded,
                  color: Colors.red,
                ),
                title: const Text(
                  'حذف و ترک گفتگو',
                  style: TextStyle(
                    fontFamily: 'IRANSans',
                    fontSize: 13.5,
                    color: Colors.red,
                  ),
                ),
                onTap: () {
                  if (Navigator.of(context).canPop()) {
                    Navigator.of(context).pop();
                  }
                  onDeleteRoom();
                },
              ),
              const SizedBox(height: 12),
            ],
          ),
        ),
      ),
    );
  }
}
