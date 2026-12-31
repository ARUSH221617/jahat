"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  ChevronLeft,
  Feather,
  LifeBuoy,
  Megaphone,
  MessageSquarePlus,
  Radio,
  Search,
  Settings,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import type {
  ChatCategory,
  ChatRoomSummary,
  LookupUser,
} from "./chat-types";

const number = new Intl.NumberFormat("fa-IR");
const date = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  month: "short",
  day: "numeric",
});

const CATEGORIES: Array<{ id: ChatCategory; label: string }> = [
  { id: "all", label: "همه" },
  { id: "group", label: "گروه‌ها" },
  { id: "direct", label: "خصوصی" },
  { id: "channel", label: "کانال‌ها" },
  { id: "support", label: "پشتیبانی" },
  { id: "ai", label: "دستیار AI" },
];

function matchesCategory(room: ChatRoomSummary, category: ChatCategory) {
  if (category === "all") return true;
  if (category === "ai") return room.isAi || room.type === "AI";
  if (category === "group") return !room.isAi && room.type === "GROUP";
  if (category === "direct") return !room.isAi && room.type === "DIRECT";
  if (category === "channel") return !room.isAi && room.type === "CHANNEL";
  if (category === "support") {
    return (
      !room.isAi &&
      (room.type === "SUPPORT" || /پشتیبانی|support/i.test(room.title))
    );
  }
  return true;
}

function RoomIcon({ room }: { room: ChatRoomSummary }) {
  if (room.isAi || room.type === "AI") return <Feather size={18} />;
  if (room.type === "CHANNEL") return <Radio size={18} />;
  if (room.type === "GROUP") return <Users size={18} />;
  if (room.type === "SUPPORT" || /پشتیبانی|support/i.test(room.title)) {
    return <LifeBuoy size={18} />;
  }
  return <UserRound size={18} />;
}

export function ChatSidebar({
  initialRooms,
  activeRoomId,
}: {
  initialRooms: ChatRoomSummary[];
  activeRoomId?: string;
}) {
  const router = useRouter();
  const [rooms, setRooms] = useState<ChatRoomSummary[]>(initialRooms);
  const [category, setCategory] = useState<ChatCategory>("all");
  const [search, setSearch] = useState("");
  const [creatingAi, setCreatingAi] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<"ai" | "direct" | "support">("ai");
  const [phone, setPhone] = useState("");
  const [lookupResult, setLookupResult] = useState<LookupUser | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [modalError, setModalError] = useState("");
  const [sidebarError, setSidebarError] = useState("");

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((room) => {
      if (!matchesCategory(room, category)) return false;
      if (!q) return true;
      const hay =
        `${room.title} ${room.subtitle ?? ""} ${room.lastMessage?.content ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [rooms, category, search]);

  const unreadByCategory = useMemo(() => {
    const counts = new Map<ChatCategory, number>();
    for (const cat of CATEGORIES) {
      counts.set(
        cat.id,
        rooms.reduce(
          (sum, room) =>
            matchesCategory(room, cat.id) && room.id !== activeRoomId
              ? sum + (room.unreadCount || 0)
              : sum,
          0,
        ),
      );
    }
    return counts;
  }, [rooms, activeRoomId]);

  async function openOrCreateAiRoom() {
    if (creatingAi) return;
    setSidebarError("");
    const existingAi = rooms.find((item) => item.isAi || item.type === "AI");
    if (existingAi && !modalOpen) {
      router.push(`/learn/chat/${encodeURIComponent(existingAi.id)}`);
      return;
    }
    setCreatingAi(true);
    try {
      const res = await fetch("/api/learn/chat/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "ai",
          title: "گفتگو با جهت‌یار (هوش مصنوعی)",
          subtitle: "مربی هوش مصنوعی ۲۴ ساعته",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.room?.id) {
        setSidebarError(data.error || "ساخت گفتگوی هوشمند انجام نشد.");
        return;
      }
      const created: ChatRoomSummary = {
        ...data.room,
        isAi: true,
        canWrite: false,
      };
      setRooms((current) => [
        created,
        ...current.filter((r) => r.id !== created.id),
      ]);
      setModalOpen(false);
      router.push(`/learn/chat/${encodeURIComponent(created.id)}`);
      router.refresh();
    } catch {
      setSidebarError("ارتباط با سرور برقرار نشد.");
    } finally {
      setCreatingAi(false);
    }
  }

  async function handleCreateSupport() {
    if (modalBusy) return;
    setModalBusy(true);
    setModalError("");
    try {
      const res = await fetch("/api/learn/chat/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "support",
          title: "پشتیبانی آموزشی جهت",
          subtitle: "ارتباط با تیم پشتیبانی",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.room?.id) {
        setModalError(data.error || "ساخت گفتگوی پشتیبانی انجام نشد.");
        return;
      }
      setRooms((current) => [
        data.room,
        ...current.filter((r) => r.id !== data.room.id),
      ]);
      setModalOpen(false);
      router.push(`/learn/chat/${encodeURIComponent(data.room.id)}`);
      router.refresh();
    } catch {
      setModalError("ارتباط با سرور برقرار نشد.");
    } finally {
      setModalBusy(false);
    }
  }

  async function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!phone.trim() || modalBusy) return;
    setModalBusy(true);
    setModalError("");
    setLookupResult(null);
    try {
      const res = await fetch(
        `/api/learn/chat/lookup?phone=${encodeURIComponent(phone.trim())}`,
        { cache: "no-store" },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user) {
        setModalError(data.error || "کاربری با این شماره یافت نشد.");
        return;
      }
      setLookupResult(data.user);
    } catch {
      setModalError("جستجوی کاربر انجام نشد.");
    } finally {
      setModalBusy(false);
    }
  }

  async function handleStartDirect(target: LookupUser) {
    if (modalBusy) return;
    setModalBusy(true);
    setModalError("");
    try {
      const res = await fetch("/api/learn/chat/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "direct",
          targetUserId: target.id,
          targetMobile: target.mobile,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.room?.id) {
        setModalError(data.error || "شروع گفتگوی خصوصی انجام نشد.");
        return;
      }
      setRooms((current) => [
        data.room,
        ...current.filter((r) => r.id !== data.room.id),
      ]);
      setModalOpen(false);
      setPhone("");
      setLookupResult(null);
      router.push(`/learn/chat/${encodeURIComponent(data.room.id)}`);
      router.refresh();
    } catch {
      setModalError("ارتباط با سرور برقرار نشد.");
    } finally {
      setModalBusy(false);
    }
  }

  return (
    <section
      className="learn-chat-sidebar"
      aria-labelledby="learn-chat-title"
    >
      <div className="learn-chat-heading">
        <h1 id="learn-chat-title">گفتگو</h1>
        <div className="learn-chat-heading-actions">
          <button
            className="learn-chat-icon learn-chat-quiet"
            type="button"
            aria-label="گفتگوی جدید"
            onClick={() => {
              setModalError("");
              setLookupResult(null);
              setModalOpen(true);
            }}
          >
            <MessageSquarePlus size={20} aria-hidden />
          </button>
          <Link
            className="learn-chat-icon"
            href="/learn/settings/chat"
            aria-label="تنظیمات گفتگو"
          >
            <Settings size={20} aria-hidden />
          </Link>
        </div>
      </div>

      <button
        className="learn-chat-ai"
        type="button"
        disabled={creatingAi}
        onClick={() => void openOrCreateAiRoom()}
      >
        <span className="learn-chat-avatar learn-chat-avatar-ai" aria-hidden>
          <Feather size={20} />
        </span>
        <span className="learn-chat-ai-copy">
          <strong>گفتگو با هدهد</strong>
          <small>
            {creatingAi ? "در حال آماده‌سازی گفتگو…" : "دستیار هوشمند داخل پنل"}
          </small>
        </span>
        <ChevronLeft size={17} aria-hidden />
      </button>

      {sidebarError && (
        <p className="learn-chat-sidebar-error" role="alert">
          {sidebarError}
        </p>
      )}

      <div className="learn-chat-search">
        <Search size={16} aria-hidden />
        <label className="sr-only" htmlFor="learn-chat-room-search">
          جستجو در گفتگوها
        </label>
        <input
          id="learn-chat-room-search"
          type="search"
          dir="auto"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجو در گفتگوها…"
        />
        {search && (
          <button
            type="button"
            className="learn-chat-quiet learn-chat-clear-search"
            aria-label="پاک کردن جستجو"
            onClick={() => setSearch("")}
          >
            <X size={15} aria-hidden />
          </button>
        )}
      </div>

      <div
        className="learn-chat-tabs"
        role="tablist"
        aria-label="دسته‌بندی گفتگوها"
      >
        {CATEGORIES.map((cat) => {
          const unread = unreadByCategory.get(cat.id) ?? 0;
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              className="learn-chat-tab"
              onClick={() => setCategory(cat.id)}
            >
              <span>{cat.label}</span>
              {unread > 0 && (
                <span className="learn-chat-tab-badge">
                  {number.format(unread)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="learn-chat-list">
        <h2>گفتگوهای من</h2>
        {filteredRooms.length ? (
          <ul>
            {filteredRooms.map((item) => (
              <li key={item.id}>
                <Link
                  className="learn-chat-item"
                  href={`/learn/chat/${encodeURIComponent(item.id)}`}
                  aria-current={item.id === activeRoomId ? "page" : undefined}
                  prefetch={false}
                >
                  <span
                    className={`learn-chat-avatar${item.isAi ? " learn-chat-avatar-ai" : ""}`}
                    aria-hidden
                  >
                    <RoomIcon room={item} />
                  </span>
                  <span className="learn-chat-item-copy">
                    <strong className="learn-chat-item-title">
                      <span>{item.title}</span>
                      {item.isAi && (
                        <span className="learn-chat-pill-ai">AI</span>
                      )}
                    </strong>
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
                    {item.unreadCount > 0 && item.id !== activeRoomId && (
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
            ))}
          </ul>
        ) : (
          <p>
            {search.trim()
              ? "گفتگویی با این عبارت پیدا نشد."
              : "هنوز گفتگویی در این دسته نیست."}
          </p>
        )}
      </div>

      <Link className="learn-chat-support" href="/about#contact">
        <LifeBuoy size={18} aria-hidden />
        راه‌های تماس با پشتیبانی
      </Link>

      {modalOpen && (
        <div
          className="learn-chat-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="learn-chat-new-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !modalBusy && !creatingAi) {
              setModalOpen(false);
            }
          }}
        >
          <div className="learn-chat-modal">
            <div className="learn-chat-modal-head">
              <h2 id="learn-chat-new-title">شروع گفتگوی جدید</h2>
              <button
                type="button"
                className="learn-chat-icon learn-chat-quiet"
                aria-label="بستن"
                disabled={modalBusy || creatingAi}
                onClick={() => setModalOpen(false)}
              >
                <X size={19} aria-hidden />
              </button>
            </div>

            <div className="learn-chat-modal-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === "ai"}
                onClick={() => {
                  setModalTab("ai");
                  setModalError("");
                }}
              >
                <Bot size={16} aria-hidden />
                هدهد AI
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === "direct"}
                onClick={() => {
                  setModalTab("direct");
                  setModalError("");
                }}
              >
                <UserRound size={16} aria-hidden />
                خصوصی
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={modalTab === "support"}
                onClick={() => {
                  setModalTab("support");
                  setModalError("");
                }}
              >
                <Megaphone size={16} aria-hidden />
                پشتیبانی
              </button>
            </div>

            {modalTab === "ai" && (
              <div className="learn-chat-modal-body">
                <p>
                  یک گفتگوی تازه با دستیار هوشمند جهت‌یار (هدهد) داخل همین پنل
                  باز کن.
                </p>
                <button
                  type="button"
                  className="cta"
                  disabled={creatingAi}
                  onClick={() => void openOrCreateAiRoom()}
                >
                  {creatingAi ? "در حال ایجاد…" : "ساخت گفتگوی تازه با هدهد"}
                </button>
              </div>
            )}

            {modalTab === "direct" && (
              <div className="learn-chat-modal-body">
                <form className="learn-chat-lookup-form" onSubmit={handleLookup}>
                  <label htmlFor="learn-chat-lookup-phone">
                    شماره موبایل کاربر
                  </label>
                  <div className="learn-chat-lookup-row">
                    <input
                      id="learn-chat-lookup-phone"
                      dir="ltr"
                      type="tel"
                      inputMode="tel"
                      placeholder="09123456789"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                    <button
                      type="submit"
                      className="cta"
                      disabled={modalBusy || !phone.trim()}
                    >
                      {modalBusy ? "…" : "جستجو"}
                    </button>
                  </div>
                </form>
                {lookupResult && (
                  <div className="learn-chat-lookup-result">
                    <div>
                      <strong>{lookupResult.name}</strong>
                      <small dir="ltr">{lookupResult.mobile}</small>
                    </div>
                    <button
                      type="button"
                      className="cta"
                      disabled={modalBusy}
                      onClick={() => void handleStartDirect(lookupResult)}
                    >
                      شروع گفتگو
                    </button>
                  </div>
                )}
              </div>
            )}

            {modalTab === "support" && (
              <div className="learn-chat-modal-body">
                <p>
                  برای طرح پرسش‌های آموزشی یا فنی، یک گفتگوی پشتیبانی ایجاد کن.
                </p>
                <button
                  type="button"
                  className="cta"
                  disabled={modalBusy}
                  onClick={() => void handleCreateSupport()}
                >
                  {modalBusy ? "در حال ایجاد…" : "شروع گفتگوی پشتیبانی"}
                </button>
              </div>
            )}

            {modalError && (
              <p className="learn-chat-modal-error" role="alert">
                {modalError}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
