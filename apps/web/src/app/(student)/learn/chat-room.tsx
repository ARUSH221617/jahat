"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Bot,
  Check,
  CheckCheck,
  Download,
  Feather,
  FileText,
  Info,
  Reply,
  RotateCw,
  Search,
  Square,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Composer, { type PendingAttachment } from "./composer";
import { ChatAudioPlayer } from "./chat-audio-player";
import { deleteMessage, markRead, send } from "./message";
import {
  normalizeChatMessage,
  type ChatMessage,
  type MessagePage,
} from "./chat-types";

const fullDate = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  weekday: "long",
  month: "long",
  day: "numeric",
});
const clock = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
});

function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const messages = new Map(current.map((message) => [message.id, message]));
  for (const raw of incoming) {
    const message = normalizeChatMessage(raw);
    messages.set(message.id, message);
  }
  return [...messages.values()].sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

function formatBytes(bytes?: number | null) {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isSafeUrl(url?: string | null) {
  if (!url) return false;
  if (url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function SafeAiMarkdown({ content }: { content: string }) {
  return (
    <div className="learn-chat-md" dir="auto">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          a: ({ href, children }) => {
            if (!isSafeUrl(href)) return <span>{children}</span>;
            return (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
          pre: ({ children }) => (
            <pre dir="ltr" className="learn-chat-code-block">
              {children}
            </pre>
          ),
          code: ({ children, className }) => {
            const isBlock = Boolean(className);
            return (
              <code
                dir="ltr"
                className={isBlock ? className : "learn-chat-inline-code"}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

function MessageAttachment({
  message,
  onOpenImage,
}: {
  message: ChatMessage;
  onOpenImage: (url: string, alt: string) => void;
}) {
  const url = message.mediaUrl ?? message.attachmentUrl;
  const type = (message.type || "TEXT").toUpperCase();
  if (!url || !isSafeUrl(url)) {
    return null;
  }
  const fileName = message.fileName ?? message.attachmentName ?? "پیوست";

  if (type === "IMAGE") {
    return (
      <button
        type="button"
        className="learn-chat-image-btn"
        onClick={() => onOpenImage(url, fileName)}
        aria-label={`باز کردن تصویر ${fileName}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={fileName} loading="lazy" />
      </button>
    );
  }

  if (type === "VOICE" || type === "AUDIO") {
    return (
      <ChatAudioPlayer
        id={message.id}
        url={url}
        durationSec={message.durationSeconds ?? message.audioDurationSec}
        isFromMe={message.isFromMe}
        fileName={fileName}
      />
    );
  }

  if (type === "VIDEO") {
    return (
      <div className="learn-chat-video">
        <video controls preload="metadata" src={url} />
      </div>
    );
  }

  const size = formatBytes(message.fileSizeBytes);
  return (
    <a
      className="learn-chat-file-card"
      href={url}
      download={fileName}
      target="_blank"
      rel="noopener noreferrer"
    >
      <FileText size={20} aria-hidden />
      <span className="learn-chat-file-copy">
        <strong dir="auto">{fileName}</strong>
        {size && <small dir="ltr">{size}</small>}
      </span>
      <Download size={16} aria-hidden />
    </a>
  );
}

export function Room({
  roomId,
  roomTitle,
  roomSubtitle,
  roomType,
  isAi,
  initial,
  canWrite,
  auto,
  voice,
}: {
  roomId: string;
  roomTitle: string;
  roomSubtitle?: string | null;
  roomType?: string;
  isAi?: boolean;
  initial: MessagePage;
  canWrite: boolean;
  auto: boolean;
  voice: boolean;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(
    initial.messages.map(normalizeChatMessage),
  );
  const [older, setOlder] = useState(initial.hasMore);
  const [catchingUp, setCatchingUp] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<"expired" | "removed" | "retry" | null>(
    null,
  );
  const [reply, setReply] = useState<ChatMessage | null>(null);
  const [online, setOnline] = useState(true);

  // In-room search
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  // Scroll-to-bottom button
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // Lightbox
  const [lightbox, setLightbox] = useState<{ url: string; alt: string } | null>(
    null,
  );

  // Room info drawer
  const [infoOpen, setInfoOpen] = useState(false);

  // Confirmation dialog
  const [confirmState, setConfirmState] = useState<
    | null
    | { kind: "delete-message"; messageId: string }
    | { kind: "clear-room" }
    | { kind: "delete-room" }
  >(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [actionStatus, setActionStatus] = useState("");

  // AI streaming state
  const [isStreaming, setIsStreaming] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const lastAiPrompt = useRef<{
    content: string;
    attachment?: PendingAttachment | null;
  } | null>(null);
  const aiAbort = useRef<AbortController | null>(null);

  const last = messages.at(-1)?.id;
  const scroll = useRef<HTMLDivElement | null>(null);
  const end = useRef<HTMLDivElement | null>(null);
  const onScreen = useRef(false);
  const noticed = useRef<string | null>(null);
  const polling = useRef(false);
  const fetchingOlder = useRef(false);
  const pinToBottom = useRef(true);
  const priorScroll = useRef<{ height: number; position: number } | null>(null);
  const pending = useRef(new Set<AbortController>());
  const cursor = useRef(
    initial.messages.at(-1) ?? { id: "", createdAt: new Date(0).toISOString() },
  );

  const matchedIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return new Set<string>();
    return new Set(
      messages
        .filter((m) =>
          `${m.content} ${m.senderName} ${m.fileName ?? ""}`
            .toLowerCase()
            .includes(q),
        )
        .map((m) => m.id),
    );
  }, [messages, searchQuery]);

  useEffect(() => {
    const syncOnline = () => setOnline(navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightbox(null);
        setConfirmState(null);
        setInfoOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const load = useCallback(
    async (
      direction: "before" | "after",
      anchor: Pick<ChatMessage, "id" | "createdAt">,
    ): Promise<MessagePage | null> => {
      const controller = new AbortController();
      const requests = pending.current;
      requests.add(controller);
      const query = new URLSearchParams({
        [direction]: anchor.createdAt,
        cursor: anchor.id,
      });
      try {
        const response = await fetch(`/api/learn/chat/${roomId}?${query}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          setError(
            response.status === 401
              ? "expired"
              : response.status === 403 || response.status === 404
                ? "removed"
                : "retry",
          );
          return null;
        }
        const page: MessagePage = await response.json();
        setError(null);
        return {
          hasMore: page.hasMore,
          messages: (page.messages ?? []).map(normalizeChatMessage),
        };
      } catch {
        if (!controller.signal.aborted) setError("retry");
        return null;
      } finally {
        requests.delete(controller);
      }
    },
    [roomId],
  );

  const refresh = useCallback(
    async (manual = false) => {
      if (!navigator.onLine || polling.current || document.hidden || isStreaming)
        return;
      polling.current = true;
      if (manual) setCatchingUp(true);
      try {
        for (let pageNumber = 0; pageNumber < 4; pageNumber++) {
          const page = await load("after", cursor.current);
          const newest = page?.messages.at(-1);
          if (!page || !newest) break;
          cursor.current = newest;
          setMessages((current) => mergeMessages(current, page.messages));
          if (!page.hasMore) break;
        }
      } finally {
        polling.current = false;
        if (manual) setCatchingUp(false);
      }
    },
    [load, isStreaming],
  );

  useEffect(() => {
    const requests = pending.current;
    return () => {
      for (const controller of requests) controller.abort();
      aiAbort.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!auto || error === "expired" || error === "removed" || isAi) return;
    const refreshVisible = () => {
      void refresh();
    };
    const timer = window.setInterval(refreshVisible, 8000);
    window.addEventListener("online", refreshVisible);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", refreshVisible);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [auto, error, refresh, isAi]);

  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (!viewport) return;
    if (priorScroll.current) {
      const { height, position } = priorScroll.current;
      viewport.scrollTop = viewport.scrollHeight - height + position;
      priorScroll.current = null;
    } else if (pinToBottom.current) {
      viewport.scrollTop = viewport.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (!last || !scroll.current || !end.current) return;
    const acknowledge = () => {
      if (
        !onScreen.current ||
        document.hidden ||
        !navigator.onLine ||
        noticed.current === last ||
        last.startsWith("tmp_")
      ) {
        return;
      }
      noticed.current = last;
      void markRead(last)
        .catch(() => false)
        .then((saved) => {
          if (!saved && noticed.current === last) noticed.current = null;
        });
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen.current = entry.isIntersecting;
        acknowledge();
      },
      { root: scroll.current },
    );
    observer.observe(end.current);
    document.addEventListener("visibilitychange", acknowledge);
    window.addEventListener("online", acknowledge);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", acknowledge);
      window.removeEventListener("online", acknowledge);
    };
  }, [last]);

  async function loadOlder() {
    const first = messages[0];
    if (!first || fetchingOlder.current || !navigator.onLine) return;
    fetchingOlder.current = true;
    setLoadingOlder(true);
    try {
      const page = await load("before", first);
      if (!page) return;
      if (scroll.current && page.messages.length) {
        priorScroll.current = {
          height: scroll.current.scrollHeight,
          position: scroll.current.scrollTop,
        };
      }
      setMessages((current) => mergeMessages(current, page.messages));
      setOlder(page.hasMore);
    } finally {
      fetchingOlder.current = false;
      setLoadingOlder(false);
    }
  }

  function jumpToMessage(targetId: string) {
    const el = document.getElementById(`chat-msg-${targetId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedId(targetId);
    window.setTimeout(() => {
      setHighlightedId((cur) => (cur === targetId ? null : cur));
    }, 1800);
  }

  async function handleAiSubmit(payload: {
    content: string;
    attachment?: PendingAttachment | null;
  }) {
    const userContent =
      payload.content.trim() ||
      (payload.attachment?.attachmentType === "VOICE"
        ? "پیام صوتی"
        : payload.attachment?.originalName || "پیوست");
    lastAiPrompt.current = payload;
    setAiError(null);

    const tempUserId = `tmp_u_${Date.now()}`;
    const tempAiId = `tmp_a_${Date.now()}`;
    const nowIso = new Date().toISOString();

    const userMsg: ChatMessage = {
      id: tempUserId,
      content: userContent,
      senderName: "من",
      isFromMe: true,
      type: payload.attachment?.attachmentType || "TEXT",
      mediaUrl: payload.attachment?.url ?? null,
      attachmentUrl: payload.attachment?.url ?? null,
      fileName: payload.attachment?.originalName ?? null,
      audioDurationSec: payload.attachment?.durationSec ?? null,
      durationSeconds: payload.attachment?.durationSec ?? null,
      replyToMessageSnippet: null,
      createdAt: nowIso,
      status: "sent",
    };
    const aiMsg: ChatMessage = {
      id: tempAiId,
      content: "",
      senderName: "جهت‌یار (دستیار هوشمند)",
      isFromMe: false,
      isAi: true,
      type: "TEXT",
      replyToMessageSnippet: null,
      createdAt: new Date(Date.now() + 1).toISOString(),
      status: "pending",
    };

    pinToBottom.current = true;
    setMessages((current) => [...current, userMsg, aiMsg]);
    setIsStreaming(true);

    const controller = new AbortController();
    aiAbort.current = controller;

    const historyForModel = [
      ...messages.slice(-12).map((m) => ({
        role: m.isFromMe ? "user" : "assistant",
        content: m.content,
      })),
      { role: "user", content: userContent },
    ];

    try {
      const res = await fetch(
        `/api/learn/chat/rooms/${encodeURIComponent(roomId)}/turn`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userMessage: userContent,
            messages: historyForModel,
            type: payload.attachment?.attachmentType || "TEXT",
            mediaUrl: payload.attachment?.url ?? null,
            fileName: payload.attachment?.originalName ?? null,
            audioDurationSec: payload.attachment?.durationSec ?? null,
            fileSizeBytes: payload.attachment?.size ?? null,
            stream: true,
          }),
          signal: controller.signal,
        },
      );

      if (!res.ok || !res.body) {
        throw new Error("AI_STREAM_UNAVAILABLE");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\n\n/);
        buffer = events.pop() || "";

        for (const ev of events) {
          const isError =
            ev.startsWith("event: error") || ev.includes("\nevent: error");
          const dataLine = ev
            .split(/\r?\n/)
            .find((l) => l.trim().startsWith("data:"));
          if (!dataLine) continue;
          const raw = dataLine.trim().slice(5).trim();
          let parsed: {
            delta?: string;
            error?: string;
            userMessageId?: string | null;
            assistantMessageId?: string | null;
          } = {};
          try {
            parsed = JSON.parse(raw);
          } catch {
            continue;
          }

          if (isError) {
            throw new Error(parsed.error || "سرویس هوش مصنوعی در دسترس نیست.");
          }

          if (typeof parsed.delta === "string") {
            accumulated += parsed.delta;
            setMessages((current) =>
              current.map((m) =>
                m.id === tempAiId
                  ? { ...m, content: accumulated, status: "pending" }
                  : m,
              ),
            );
          }

          if (ev.startsWith("event: done") || ev.includes("\nevent: done")) {
            setMessages((current) =>
              current.map((m) => {
                if (m.id === tempUserId && parsed.userMessageId) {
                  return { ...m, id: parsed.userMessageId };
                }
                if (m.id === tempAiId) {
                  return {
                    ...m,
                    id: parsed.assistantMessageId || m.id,
                    content: accumulated,
                    status: "sent",
                  };
                }
                return m;
              }),
            );
          }
        }
      }

      if (!accumulated.trim()) {
        setMessages((current) =>
          current.map((m) =>
            m.id === tempAiId
              ? {
                  ...m,
                  content: "پاسخی از سرویس هوشمند دریافت نشد.",
                  status: "failed",
                }
              : m,
          ),
        );
      }
    } catch (err) {
      if (controller.signal.aborted) {
        setMessages((current) =>
          current.map((m) =>
            m.id === tempAiId
              ? {
                  ...m,
                  content: m.content || "پاسخ متوقف شد.",
                  status: "sent",
                }
              : m,
          ),
        );
      } else {
        const message =
          err instanceof Error && err.message !== "AI_STREAM_UNAVAILABLE"
            ? err.message
            : "دریافت پاسخ هوشمند ناموفق بود. دوباره تلاش کن.";
        setAiError(message);
        setMessages((current) =>
          current.map((m) =>
            m.id === tempAiId ? { ...m, content: message, status: "failed" } : m,
          ),
        );
      }
    } finally {
      aiAbort.current = null;
      setIsStreaming(false);
    }
  }

  async function retryFailedMessage(failed: ChatMessage) {
    if (failed.isAi && lastAiPrompt.current) {
      setMessages((current) => current.filter((m) => m.id !== failed.id));
      await handleAiSubmit(lastAiPrompt.current);
      return;
    }
    const clientMessageId =
      failed.clientMessageId || window.crypto.randomUUID();
    setMessages((current) =>
      current.map((m) =>
        m.id === failed.id ? { ...m, status: "pending" } : m,
      ),
    );
    const result = await send(roomId, {
      content: failed.content,
      replyId: failed.replyToMessageId ?? undefined,
      clientMessageId,
      type:
        (failed.type as "TEXT" | "IMAGE" | "VIDEO" | "AUDIO" | "VOICE" | "FILE") ||
        "TEXT",
      mediaUrl: failed.mediaUrl ?? null,
      fileName: failed.fileName ?? null,
      fileSizeBytes: failed.fileSizeBytes ?? null,
      audioDurationSec: failed.audioDurationSec ?? null,
    });
    if ("message" in result && result.message) {
      setMessages((current) =>
        mergeMessages(
          current.filter((m) => m.id !== failed.id),
          [result.message],
        ),
      );
    } else {
      setMessages((current) =>
        current.map((m) =>
          m.id === failed.id ? { ...m, status: "failed" } : m,
        ),
      );
    }
  }

  async function runConfirmedAction() {
    if (!confirmState || confirmBusy) return;
    setConfirmBusy(true);
    setActionStatus("");
    try {
      if (confirmState.kind === "delete-message") {
        const res = await deleteMessage(roomId, confirmState.messageId);
        if ("error" in res && res.error) {
          setActionStatus(res.error);
        } else {
          setMessages((current) =>
            current.filter((m) => m.id !== confirmState.messageId),
          );
          setActionStatus("پیام حذف شد.");
        }
      } else if (confirmState.kind === "clear-room") {
        const res = await fetch(
          `/api/learn/chat/rooms/${encodeURIComponent(roomId)}?scope=messages`,
          { method: "DELETE" },
        );
        if (!res.ok) {
          setActionStatus("پاک‌سازی پیام‌ها انجام نشد.");
        } else {
          setMessages([]);
          setOlder(false);
          setActionStatus("تاریخچه گفتگو پاک شد.");
        }
      } else if (confirmState.kind === "delete-room") {
        const res = await fetch(
          `/api/learn/chat/rooms/${encodeURIComponent(roomId)}`,
          { method: "DELETE" },
        );
        if (!res.ok) {
          setActionStatus("حذف گفتگو انجام نشد.");
        } else {
          router.push("/learn/chat");
          router.refresh();
        }
      }
    } catch {
      setActionStatus("عملیات انجام نشد. دوباره تلاش کن.");
    } finally {
      setConfirmBusy(false);
      setConfirmState(null);
    }
  }

  if (error === "expired" || error === "removed") {
    return (
      <div className="learn-chat-empty" role="alert">
        <p>
          {error === "expired"
            ? "برای دیدن پیام‌ها دوباره وارد شو."
            : "این گفتگو دیگر در دسترس نیست."}
        </p>
        <Link
          className="cta"
          href={
            error === "expired"
              ? `/login?redirectUrl=/learn/chat/${roomId}`
              : "/learn/chat"
          }
        >
          {error === "expired" ? "ورود دوباره" : "بازگشت به گفتگوها"}
        </Link>
      </div>
    );
  }

  const roomTypeLabel = isAi
    ? "دستیار هوش مصنوعی"
    : roomType === "CHANNEL"
      ? "کانال"
      : roomType === "GROUP"
        ? "گروه"
        : roomType === "SUPPORT"
          ? "پشتیبانی"
          : "گفتگوی خصوصی";

  return (
    <>
      <div className="learn-chat-room-heading">
        <Link
          className="learn-chat-back learn-chat-icon"
          href="/learn/chat"
          aria-label="بازگشت به گفتگوها"
        >
          <ArrowRight size={21} aria-hidden />
        </Link>
        <div className="learn-chat-room-title-block">
          <h2 id="learn-chat-room-title">
            {roomTitle}
            {isAi && (
              <span className="learn-chat-pill-ai">
                <Feather size={12} aria-hidden />
                دستیار هوشمند
              </span>
            )}
          </h2>
          {roomSubtitle && <small>{roomSubtitle}</small>}
        </div>
        <div className="learn-chat-room-tools">
          <div className="learn-chat-tools-group">
            {!isAi && (
              <button
                className="learn-chat-quiet"
                type="button"
                onClick={() => {
                  void refresh(true);
                }}
                disabled={catchingUp}
              >
                <RotateCw size={16} aria-hidden />
                {catchingUp ? "در حال دریافت…" : "به‌روزرسانی"}
              </button>
            )}
            <button
              className="learn-chat-quiet learn-chat-icon-btn"
              type="button"
              aria-label="جستجو در پیام‌ها"
              aria-pressed={searchOpen}
              onClick={() => setSearchOpen((v) => !v)}
            >
              <Search size={17} aria-hidden />
            </button>
            <button
              className="learn-chat-quiet learn-chat-icon-btn"
              type="button"
              aria-label="اطلاعات گفتگو"
              aria-pressed={infoOpen}
              onClick={() => setInfoOpen((v) => !v)}
            >
              <Info size={17} aria-hidden />
            </button>
          </div>
        </div>
      </div>

      {!online && (
        <div className="learn-chat-offline" role="status">
          <WifiOff size={16} aria-hidden />
          اتصال اینترنت برقرار نیست. پیام‌های ذخیره‌شده نمایش داده می‌شوند.
        </div>
      )}

      {(error === "retry" || actionStatus || aiError) && (
        <div className="learn-chat-tools-status-row">
          <span role="status" className="learn-chat-tool-status">
            {aiError ||
              actionStatus ||
              "دریافت پیام‌ها کامل نشد. دوباره تلاش کن."}
          </span>
        </div>
      )}

      {searchOpen && (
        <div className="learn-chat-inroom-search">
          <Search size={15} aria-hidden />
          <label className="sr-only" htmlFor="learn-chat-msg-search">
            جستجو در پیام‌های این گفتگو
          </label>
          <input
            id="learn-chat-msg-search"
            type="search"
            dir="auto"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در پیام‌های این گفتگو…"
            autoFocus
          />
          {searchQuery.trim() && (
            <small>
              {matchedIds.size > 0
                ? `${matchedIds.size.toLocaleString("fa-IR")} نتیجه`
                : "یافت نشد"}
            </small>
          )}
          <button
            type="button"
            className="learn-chat-quiet learn-chat-icon"
            aria-label="بستن جستجو"
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery("");
            }}
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      )}

      {infoOpen && (
        <aside className="learn-chat-info-panel" aria-label="اطلاعات گفتگو">
          <div className="learn-chat-info-head">
            <strong>{roomTitle}</strong>
            <button
              type="button"
              className="learn-chat-quiet learn-chat-icon"
              aria-label="بستن اطلاعات گفتگو"
              onClick={() => setInfoOpen(false)}
            >
              <X size={17} aria-hidden />
            </button>
          </div>
          <p className="learn-chat-info-type">{roomTypeLabel}</p>
          {roomSubtitle && <p className="learn-chat-info-sub">{roomSubtitle}</p>}
          <div className="learn-chat-info-actions">
            <button
              type="button"
              className="learn-chat-danger-btn"
              onClick={() => setConfirmState({ kind: "clear-room" })}
            >
              <Trash2 size={15} aria-hidden />
              پاک‌سازی تاریخچه پیام‌ها
            </button>
            <button
              type="button"
              className="learn-chat-danger-btn"
              onClick={() => setConfirmState({ kind: "delete-room" })}
            >
              <Trash2 size={15} aria-hidden />
              حذف یا ترک گفتگو
            </button>
          </div>
        </aside>
      )}

      <div className="learn-chat-history-wrap">
        <div
          className="learn-chat-history"
          ref={scroll}
          tabIndex={0}
          aria-label="تاریخچهٔ پیام‌ها"
          onScroll={({ currentTarget: viewport }) => {
            const distanceFromBottom =
              viewport.scrollHeight -
              viewport.scrollTop -
              viewport.clientHeight;
            pinToBottom.current = distanceFromBottom < 48;
            setShowScrollBottom(distanceFromBottom > 220);
          }}
        >
          {older && (
            <button
              className="learn-chat-quiet learn-chat-load"
              type="button"
              onClick={loadOlder}
              disabled={loadingOlder}
            >
              {loadingOlder ? "در حال دریافت…" : "پیام‌های قبل‌تر"}
            </button>
          )}
          {messages.length ? (
            <ol role="log" aria-label="پیام‌ها" aria-relevant="additions text">
              {messages.map((message, index) => {
                const received = new Date(message.createdAt);
                const stamp = fullDate.format(received);
                const preceding = messages[index - 1];
                const showDay =
                  !preceding ||
                  stamp !== fullDate.format(new Date(preceding.createdAt));
                const isAiMessage =
                  !message.isFromMe && (message.isAi || Boolean(isAi));
                const isMatched = matchedIds.has(message.id);
                const isHighlighted = highlightedId === message.id;

                return (
                  <li key={message.id} id={`chat-msg-${message.id}`}>
                    {showDay && (
                      <time
                        className="learn-chat-day"
                        dateTime={message.createdAt}
                      >
                        {stamp}
                      </time>
                    )}
                    <div
                      className="learn-chat-line"
                      data-own={message.isFromMe || undefined}
                      data-ai={isAiMessage || undefined}
                      data-match={isMatched || undefined}
                      data-highlight={isHighlighted || undefined}
                      data-status={message.status || undefined}
                    >
                      <div className="learn-chat-bubble">
                        <strong className="learn-chat-sender">
                          {isAiMessage && <Bot size={13} aria-hidden />}
                          <span>
                            {message.isFromMe ? "من" : message.senderName}
                          </span>
                          {isAiMessage && (
                            <span className="learn-chat-pill-ai">AI</span>
                          )}
                        </strong>

                        {message.replyToMessageSnippet && (
                          <button
                            type="button"
                            className="learn-chat-reply-quote"
                            onClick={() => {
                              if (message.replyToMessageId) {
                                jumpToMessage(message.replyToMessageId);
                              }
                            }}
                          >
                            <blockquote dir="auto">
                              {message.replyToMessageSnippet}
                            </blockquote>
                          </button>
                        )}

                        <MessageAttachment
                          message={message}
                          onOpenImage={(url, alt) => setLightbox({ url, alt })}
                        />

                        {(() => {
                          const msgType = (message.type || "TEXT").toUpperCase();
                          const hasMedia = Boolean(
                            message.mediaUrl ?? message.attachmentUrl,
                          );
                          const isDefaultVoiceLabel =
                            hasMedia &&
                            (msgType === "VOICE" || msgType === "AUDIO") &&
                            /^🎤?\s*پیام صوتی(\s*\([^)]*\))?$/.test(
                              message.content.trim(),
                            );
                          if (isDefaultVoiceLabel) return null;
                          if (message.content) {
                            return isAiMessage ? (
                              <SafeAiMarkdown content={message.content} />
                            ) : (
                              <p dir="auto">{message.content}</p>
                            );
                          }
                          if (isStreaming && isAiMessage) {
                            return (
                              <p className="learn-chat-streaming-dots">
                                در حال نوشتن پاسخ…
                              </p>
                            );
                          }
                          return null;
                        })()}

                        <div className="learn-chat-bubble-meta">
                          <time dateTime={message.createdAt}>
                            {clock.format(received)}
                          </time>
                          {message.isFromMe && message.status === "pending" && (
                            <span aria-label="در حال ارسال">…</span>
                          )}
                          {message.isFromMe &&
                            (message.status === "sent" ||
                              message.status === "SENT") && (
                              <Check size={13} aria-label="ارسال شده" />
                            )}
                          {message.isFromMe &&
                            (message.status === "DELIVERED" ||
                              message.status === "READ") && (
                              <CheckCheck size={13} aria-label="تحویل شده" />
                            )}
                          {message.status === "failed" && (
                            <button
                              type="button"
                              className="learn-chat-retry-btn"
                              onClick={() => void retryFailedMessage(message)}
                            >
                              <AlertCircle size={13} aria-hidden />
                              تلاش مجدد
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="learn-chat-msg-actions">
                        {canWrite && !isAi && (
                          <button
                            aria-label={`پاسخ به پیام ${message.senderName}`}
                            className="learn-chat-icon learn-chat-quiet"
                            type="button"
                            onClick={() => setReply(message)}
                          >
                            <Reply size={16} aria-hidden />
                          </button>
                        )}
                        {message.isFromMe && !message.id.startsWith("tmp_") && (
                          <button
                            aria-label="حذف پیام"
                            className="learn-chat-icon learn-chat-quiet"
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                kind: "delete-message",
                                messageId: message.id,
                              })
                            }
                          >
                            <Trash2 size={15} aria-hidden />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="learn-chat-empty">
              <p>
                {isAi
                  ? "هر سؤالی از درس‌ها یا تمرین‌ها داری از هدهد بپرس."
                  : "هنوز پیامی در این گفتگو نیست."}
              </p>
            </div>
          )}
          <div ref={end} className="learn-chat-tail" />
        </div>

        {showScrollBottom && (
          <button
            type="button"
            className="learn-chat-scroll-bottom"
            aria-label="رفتن به آخرین پیام"
            onClick={() => {
              if (scroll.current) {
                pinToBottom.current = true;
                scroll.current.scrollTo({
                  top: scroll.current.scrollHeight,
                  behavior: "smooth",
                });
              }
            }}
          >
            <ArrowDown size={19} aria-hidden />
          </button>
        )}
      </div>

      {isStreaming && (
        <div className="learn-chat-stream-bar" role="status">
          <span>هدهد در حال پاسخ‌دهی است…</span>
          <button
            type="button"
            className="learn-chat-quiet"
            onClick={() => aiAbort.current?.abort()}
          >
            <Square size={14} aria-hidden />
            توقف
          </button>
        </div>
      )}

      {canWrite ? (
        <Composer
          id={roomId}
          voice={voice}
          reply={reply}
          cancelReply={() => setReply(null)}
          isAi={isAi}
          isStreaming={isStreaming}
          onStopStream={() => aiAbort.current?.abort()}
          onAiSubmit={handleAiSubmit}
          onOptimistic={(optimistic) => {
            pinToBottom.current = true;
            setMessages((current) => mergeMessages(current, [optimistic]));
          }}
          onSent={(message, clientMessageId) => {
            pinToBottom.current = true;
            setMessages((current) =>
              mergeMessages(
                clientMessageId
                  ? current.filter((m) => m.id !== clientMessageId)
                  : current,
                [message],
              ),
            );
          }}
          onFailed={(clientMessageId) => {
            setMessages((current) =>
              current.map((m) =>
                m.id === clientMessageId ? { ...m, status: "failed" } : m,
              ),
            );
          }}
        />
      ) : (
        <p className="learn-chat-read-only">
          در این گفتگو می‌توانی پیام‌ها را بخوانی.
        </p>
      )}

      {lightbox && (
        <div
          className="learn-chat-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.alt}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightbox(null);
          }}
        >
          <div className="learn-chat-lightbox-inner">
            <div className="learn-chat-lightbox-bar">
              <a
                href={lightbox.url}
                download={lightbox.alt}
                target="_blank"
                rel="noopener noreferrer"
                className="learn-chat-quiet"
              >
                <Download size={18} aria-hidden />
                دانلود تصویر
              </a>
              <button
                type="button"
                className="learn-chat-icon learn-chat-quiet"
                aria-label="بستن نمایش تصویر"
                onClick={() => setLightbox(null)}
              >
                <X size={20} aria-hidden />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightbox.url} alt={lightbox.alt} />
          </div>
        </div>
      )}

      {confirmState && (
        <div
          className="learn-chat-modal-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="learn-chat-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !confirmBusy) {
              setConfirmState(null);
            }
          }}
        >
          <div className="learn-chat-modal learn-chat-confirm">
            <h2 id="learn-chat-confirm-title">
              {confirmState.kind === "delete-message"
                ? "حذف پیام"
                : confirmState.kind === "clear-room"
                  ? "پاک‌سازی تاریخچه"
                  : "حذف یا ترک گفتگو"}
            </h2>
            <p>
              {confirmState.kind === "delete-message"
                ? "این پیام حذف می‌شود. مطمئن هستی؟"
                : confirmState.kind === "clear-room"
                  ? "تمام پیام‌های این گفتگو پاک می‌شوند. ادامه می‌دهی؟"
                  : "این گفتگو از فهرست تو حذف می‌شود. ادامه می‌دهی؟"}
            </p>
            <div className="learn-chat-confirm-actions">
              <button
                type="button"
                className="learn-chat-quiet"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="learn-chat-danger-btn"
                disabled={confirmBusy}
                onClick={() => void runConfirmedAction()}
              >
                {confirmBusy ? "در حال انجام…" : "تأیید"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
