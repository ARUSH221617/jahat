import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  Feather,
  LifeBuoy,
  MessagesSquare,
  Radio,
  Settings,
  Users,
} from "lucide-react";
import { core, student } from "./data";
import { messagePage } from "./chat-data";
import type { ChatRoomSummary } from "./chat-types";
import { Room } from "./chat-room";
import "./chat.css";

const number = new Intl.NumberFormat("fa-IR");
const date = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  month: "short",
  day: "numeric",
});

export async function Chat({ id }: { id?: string }) {
  const { prefs } = await student();
  const { rooms } = await core<{ rooms: ChatRoomSummary[] }>("chat/rooms");
  const room = rooms.find((item) => item.id === id);
  if (id && !room) notFound();

  return (
    <div className="learn-chat" data-room={room ? "open" : undefined}>
      <section
        className="learn-chat-sidebar"
        aria-labelledby="learn-chat-title"
      >
        <div className="learn-chat-heading">
          <h1 id="learn-chat-title">گفتگو</h1>
          <Link
            className="learn-chat-icon"
            href="/learn/settings/chat"
            aria-label="تنظیمات گفتگو"
          >
            <Settings size={20} aria-hidden />
          </Link>
        </div>
        <Link className="learn-chat-ai" href="/chat">
          <span className="learn-chat-avatar" aria-hidden>
            <Feather size={20} />
          </span>
          <span>
            <strong>گفتگو با هدهد</strong>
            <small>دستیار هوشمند</small>
          </span>
          <ChevronLeft size={17} aria-hidden />
        </Link>
        <div className="learn-chat-list">
          <h2>گفتگوهای من</h2>
          {rooms.length ? (
            <ul>
              {rooms.map((item) => {
                const Icon = item.isAi
                  ? Feather
                  : item.type === "CHANNEL"
                    ? Radio
                    : Users;
                return (
                  <li key={item.id}>
                    <Link
                      className="learn-chat-item"
                      href={
                        item.isAi
                          ? `/chat/${encodeURIComponent(item.id)}`
                          : `/learn/chat/${encodeURIComponent(item.id)}`
                      }
                      aria-current={item.id === id ? "page" : undefined}
                      prefetch={false}
                    >
                      <span className="learn-chat-avatar" aria-hidden>
                        <Icon size={18} />
                      </span>
                      <span className="learn-chat-item-copy">
                        <strong>{item.title}</strong>
                        {item.lastMessage?.content ? (
                          <small dir="auto">
                            {item.lastMessage.isFromMe ? "من: " : ""}
                            {item.lastMessage.content}
                          </small>
                        ) : (
                          item.subtitle && <small>{item.subtitle}</small>
                        )}
                      </span>
                      <span className="learn-chat-item-meta">
                        {item.lastMessage && (
                          <time dateTime={item.lastMessage.createdAt}>
                            {date.format(new Date(item.lastMessage.createdAt))}
                          </time>
                        )}
                        {item.unreadCount > 0 && item.id !== id && (
                          <span
                            className="learn-chat-badge"
                            aria-label={`${number.format(item.unreadCount)} پیام خوانده‌نشده`}
                          >
                            {number.format(item.unreadCount)}
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>هنوز گفتگویی در فهرستت نیست.</p>
          )}
        </div>
        <Link className="learn-chat-support" href="/about#contact">
          <LifeBuoy size={18} aria-hidden />
          راه‌های تماس با پشتیبانی
        </Link>
      </section>
      {room ? (
        <section
          className="learn-chat-room"
          aria-labelledby="learn-chat-room-title"
        >
          <div className="learn-chat-room-heading">
            <Link
              className="learn-chat-back learn-chat-icon"
              href="/learn/chat"
              aria-label="بازگشت به گفتگوها"
            >
              <ArrowRight size={21} aria-hidden />
            </Link>
            <div>
              <h2 id="learn-chat-room-title">{room.title}</h2>
              {room.subtitle && <small>{room.subtitle}</small>}
            </div>
          </div>
          {room.isAi ? (
            <div className="learn-chat-empty">
              <Link
                className="cta"
                href={`/chat/${encodeURIComponent(room.id)}`}
              >
                ادامهٔ گفتگو با هدهد
              </Link>
            </div>
          ) : (
            <Room
              key={room.id}
              roomId={room.id}
              initial={await messagePage(room.id, "before", {
                id: "",
                createdAt: new Date().toISOString(),
              })}
              canWrite={room.canWrite}
              voice={prefs.voice === "on"}
              auto={prefs.chat !== "manual"}
            />
          )}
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
