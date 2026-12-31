"use client";
import { Mic, Send, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { send } from "./message";
import type { ChatMessage } from "./chat-types";

type SpeechResult = {
  isFinal: boolean;
  [index: number]: { transcript: string };
};
type Speech = {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<SpeechResult>;
      }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

export default function Composer({
  id,
  voice,
  reply,
  cancelReply,
  onSent,
}: {
  id: string;
  voice: boolean;
  reply: ChatMessage | null;
  cancelReply: () => void;
  onSent: (message: ChatMessage) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [recording, setRecording] = useState(false);
  const [partial, setPartial] = useState("");
  const speech = useRef<Speech | null>(null);
  const input = useRef<HTMLTextAreaElement | null>(null);
  const attempt = useRef<{
    content: string;
    replyId?: string;
    clientMessageId: string;
  } | null>(null);
  const sending = useRef(false);

  useEffect(() => {
    return () => {
      if (speech.current) {
        speech.current.onend = null;
        speech.current.onerror = null;
        speech.current.onresult = null;
        speech.current.abort();
      }
    };
  }, []);

  const replyId = reply?.id;
  useEffect(() => {
    if (replyId) input.current?.focus();
  }, [replyId]);

  function speak() {
    if (recording) {
      speech.current?.stop();
      return;
    }
    const browser = window as unknown as {
      SpeechRecognition?: new () => Speech;
      webkitSpeechRecognition?: new () => Speech;
    };
    const SpeechApi =
      browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!SpeechApi) {
      setStatus("این مرورگر از گفتار پشتیبانی نمی‌کند. پیام را بنویس.");
      return;
    }
    if (
      !window.confirm(
        "مرورگر ممکن است صدا را برای تبدیل به متن به سرویس گفتار بفرستد. شروع شود؟",
      )
    )
      return;

    const recognition = new SpeechApi();
    speech.current = recognition;
    recognition.lang = "fa-IR";
    recognition.interimResults = true;
    setStatus("");
    recognition.onresult = ({ resultIndex, results }) => {
      let final = "";
      let interim = "";
      for (let i = resultIndex; i < results.length; i++) {
        const words = results[i][0].transcript;
        if (results[i].isFinal) final += words;
        else interim += words;
      }
      if (final)
        setText((value) =>
          `${value.trimEnd()} ${final}`.trimStart().slice(0, 4000),
        );
      setPartial(interim);
    };
    recognition.onend = () => {
      speech.current = null;
      setRecording(false);
      setPartial("");
    };
    recognition.onerror = () => {
      setRecording(false);
      setPartial("");
      setStatus("صدا دریافت نشد. پیام را بنویس.");
    };
    try {
      recognition.start();
      setRecording(true);
    } catch {
      recognition.onerror();
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = text.trim();
    if (!content || sending.current || recording) return;
    sending.current = true;
    setBusy(true);
    setStatus("در حال ارسال پیام…");
    try {
      const key = attempt.current;
      const draft =
        key?.content === content && key.replyId === replyId
          ? key
          : { content, replyId, clientMessageId: window.crypto.randomUUID() };
      attempt.current = draft;
      const result = await send(id, draft);
      if ("message" in result) {
        onSent(result.message);
        attempt.current = null;
        setText("");
        cancelReply();
        setStatus("پیام ارسال شد.");
      } else {
        setStatus(result.error || "ارسال تأیید نشد. دوباره تلاش کن.");
      }
    } catch {
      setStatus("ارسال تأیید نشد. دوباره تلاش کن.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <form className="learn-chat-compose" onSubmit={submit}>
      {reply && (
        <div className="learn-chat-reply">
          <div>
            <strong>
              پاسخ به {reply.isFromMe ? "پیام خودم" : reply.senderName}
            </strong>
            <p dir="auto">{reply.content || "پیوست پیام"}</p>
          </div>
          <button
            className="learn-chat-icon learn-chat-quiet"
            type="button"
            onClick={cancelReply}
            disabled={busy}
            aria-label="لغو پاسخ"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
      )}
      <label className="sr-only" htmlFor="student-chat-draft">
        پیام
      </label>
      <div className="learn-chat-input">
        <textarea
          ref={input}
          id="student-chat-draft"
          dir="auto"
          rows={2}
          value={text}
          readOnly={busy}
          onChange={(event) => setText(event.target.value)}
          required
          name="text"
          maxLength={4000}
          placeholder="پیام بنویس…"
        />
        {voice && (
          <button
            className="learn-chat-quiet learn-chat-icon"
            type="button"
            aria-label={recording ? "توقف دریافت صدا" : "تبدیل گفتار به متن"}
            aria-pressed={recording}
            disabled={busy}
            onClick={speak}
          >
            {recording ? (
              <Square size={18} aria-hidden />
            ) : (
              <Mic size={19} aria-hidden />
            )}
          </button>
        )}
        <button
          className="learn-chat-send"
          type="submit"
          disabled={busy || recording || !text.trim()}
        >
          <Send size={18} aria-hidden />
          ارسال
        </button>
      </div>
      <p className="learn-chat-status" role="status">
        {recording ? partial || "در حال دریافت صدا…" : status}
      </p>
    </form>
  );
}
