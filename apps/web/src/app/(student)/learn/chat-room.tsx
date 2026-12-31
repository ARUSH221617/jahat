"use client";
import Link from "next/link";
import { Reply, RotateCw } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Composer from "./composer";
import { markRead } from "./message";
import type { ChatMessage, MessagePage } from "./chat-types";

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
  for (const message of incoming) messages.set(message.id, message);
  return [...messages.values()].sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

export function Room({
  roomId,
  initial,
  canWrite,
  auto,
  voice,
}: {
  roomId: string;
  initial: MessagePage;
  canWrite: boolean;
  auto: boolean;
  voice: boolean;
}) {
  const [messages, setMessages] = useState(initial.messages);
  const [older, setOlder] = useState(initial.hasMore);
  const [catchingUp, setCatchingUp] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<"expired" | "removed" | "retry" | null>(
    null,
  );
  const [reply, setReply] = useState<ChatMessage | null>(null);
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
        return page;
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
      if (!navigator.onLine || polling.current || document.hidden) return;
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
    [load],
  );

  useEffect(() => {
    const requests = pending.current;
    return () => {
      for (const controller of requests) controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!auto || error === "expired" || error === "removed") return;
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
  }, [auto, error, refresh]);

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
        noticed.current === last
      )
        return;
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

  return (
    <>
      <div className="learn-chat-room-tools">
        <button
          className="learn-chat-quiet"
          type="button"
          onClick={() => {
            void refresh(true);
          }}
          disabled={catchingUp}
        >
          <RotateCw size={17} aria-hidden />
          {catchingUp ? "در حال دریافت پیام‌ها…" : "دریافت پیام‌های تازه"}
        </button>
        {error === "retry" && (
          <span role="status">دریافت پیام‌ها کامل نشد. دوباره تلاش کن.</span>
        )}
      </div>
      <div
        className="learn-chat-history"
        ref={scroll}
        tabIndex={0}
        aria-label="تاریخچهٔ پیام‌ها"
        onScroll={({ currentTarget: viewport }) => {
          pinToBottom.current =
            viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <
            48;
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
              return (
                <li key={message.id}>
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
                  >
                    <div className="learn-chat-bubble">
                      <strong>
                        {message.isFromMe ? "من" : message.senderName}
                      </strong>
                      {message.replyToMessageSnippet && (
                        <blockquote dir="auto">
                          {message.replyToMessageSnippet}
                        </blockquote>
                      )}
                      {message.content && <p dir="auto">{message.content}</p>}
                      {message.type !== "TEXT" && (
                        <p className="learn-chat-attachment">
                          پیوست این پیام در وب در دسترس نیست.
                        </p>
                      )}
                      <time dateTime={message.createdAt}>
                        {clock.format(received)}
                      </time>
                    </div>
                    {canWrite && (
                      <button
                        aria-label={`پاسخ به پیام ${message.senderName}`}
                        className="learn-chat-icon learn-chat-quiet"
                        type="button"
                        onClick={() => setReply(message)}
                      >
                        <Reply size={17} aria-hidden />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="learn-chat-empty">
            <p>هنوز پیامی در این گفتگو نیست.</p>
          </div>
        )}
        <div ref={end} className="learn-chat-tail" />
      </div>
      {canWrite ? (
        <Composer
          id={roomId}
          voice={voice}
          reply={reply}
          cancelReply={() => setReply(null)}
          onSent={(message) => {
            pinToBottom.current = true;
            setMessages((current) => mergeMessages(current, [message]));
          }}
        />
      ) : (
        <p className="learn-chat-read-only">
          در این گفتگو می‌توانی پیام‌ها را بخوانی.
        </p>
      )}
    </>
  );
}
