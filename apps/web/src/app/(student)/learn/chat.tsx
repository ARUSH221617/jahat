import { notFound } from "next/navigation";
import { MessagesSquare } from "lucide-react";
import { core, student } from "./data";
import { messagePage } from "./chat-data";
import type { ChatRoomSummary } from "./chat-types";
import { ChatSidebar } from "./chat-sidebar";
import { Room } from "./chat-room";
import "./chat.css";

export async function Chat({ id }: { id?: string }) {
  const { prefs } = await student();
  const { rooms } = await core<{ rooms: ChatRoomSummary[] }>("chat/rooms");
  const room = rooms.find((item) => item.id === id);
  if (id && !room) notFound();

  return (
    <div className="learn-chat" data-room={room ? "open" : undefined}>
      <ChatSidebar initialRooms={rooms} activeRoomId={id} />
      {room ? (
        <section
          className="learn-chat-room"
          aria-labelledby="learn-chat-room-title"
        >
          <Room
            key={room.id}
            roomId={room.id}
            roomTitle={room.title}
            roomSubtitle={room.subtitle}
            roomType={room.type}
            isAi={room.isAi}
            initial={await messagePage(room.id, "before", {
              id: "",
              createdAt: new Date().toISOString(),
            })}
            canWrite={room.isAi ? true : room.canWrite}
            voice={prefs.voice === "on"}
            auto={prefs.chat !== "manual"}
          />
        </section>
      ) : (
        <section className="learn-chat-welcome">
          <span className="learn-chat-avatar" aria-hidden>
            <MessagesSquare size={28} />
          </span>
          <h2>
            {rooms.length
              ? "یک گفتگو را انتخاب کن"
              : "پیام‌های تو اینجا نمایش داده می‌شوند"}
          </h2>
        </section>
      )}
    </div>
  );
}
