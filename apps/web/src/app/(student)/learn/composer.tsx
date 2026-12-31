"use client";

import {
  FileText,
  Keyboard,
  Mic,
  Paperclip,
  SendHorizontal,
  Smile,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { send } from "./message";
import type { ChatMessage } from "./chat-types";

const EMOJI_ITEMS: Array<{ char: string; keywords: string }> = [
  { char: "😀", keywords: "لبخند خنده شاد smile happy" },
  { char: "😁", keywords: "خنده خوشحال grin happy" },
  { char: "😂", keywords: "خنده زیاد گریه خنده laugh joy" },
  { char: "🤣", keywords: "خنده شدید rofl laugh" },
  { char: "😊", keywords: "لبخند مهربان blush smile" },
  { char: "😇", keywords: "فرشته خوب angel halo" },
  { char: "😍", keywords: "عاشق قلب چشم heart eyes love" },
  { char: "🥰", keywords: "مهربانی عشق hearts love" },
  { char: "🤩", keywords: "هیجان ستاره star excited" },
  { char: "😘", keywords: "بوسه kiss love" },
  { char: "😎", keywords: "عینک خفن cool sunglasses" },
  { char: "🤔", keywords: "فکر سوال think hmm" },
  { char: "🧐", keywords: "دقت بررسی inspect monocle" },
  { char: "😮", keywords: "تعجب wow surprised" },
  { char: "😴", keywords: "خواب خسته sleep tired" },
  { char: "😢", keywords: "ناراحت گریه sad cry" },
  { char: "😅", keywords: "خجالت عرق sweat smile" },
  { char: "🙏", keywords: "تشکر دعا ممنون thanks please" },
  { char: "👍", keywords: "لایک عالی موافق thumbs up ok" },
  { char: "👎", keywords: "مخالف thumbs down" },
  { char: "👏", keywords: "تشویق آفرین clap bravo" },
  { char: "🙌", keywords: "هورا جشن praise" },
  { char: "🤝", keywords: "دست همکاری handshake" },
  { char: "💪", keywords: "قدرت قوی تلاش strong muscle" },
  { char: "❤️", keywords: "قلب عشق قرمز heart love red" },
  { char: "💙", keywords: "قلب آبی blue heart" },
  { char: "💚", keywords: "قلب سبز green heart" },
  { char: "💛", keywords: "قلب زرد yellow heart" },
  { char: "🔥", keywords: "آتش عالی فوق‌العاده fire lit" },
  { char: "✨", keywords: "درخشش ستاره sparkles magic" },
  { char: "⭐", keywords: "ستاره امتیاز star" },
  { char: "🎉", keywords: "جشن تبریک party tada" },
  { char: "🏆", keywords: "جام قهرمان trophy winner" },
  { char: "🎯", keywords: "هدف دقیق target goal" },
  { char: "💡", keywords: "ایده لامپ هوشمند idea bulb" },
  { char: "📚", keywords: "کتاب درس مطالعه books study" },
  { char: "📖", keywords: "کتاب خواندن book read" },
  { char: "✏️", keywords: "مداد نوشتن pencil write" },
  { char: "📝", keywords: "یادداشت تمرین note memo" },
  { char: "✅", keywords: "تیک انجام درست check done" },
  { char: "❌", keywords: "غلط حذف خطا cross x" },
  { char: "🚀", keywords: "موشک سریع پیشرفت rocket launch" },
];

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

export type PendingAttachment = {
  url: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  attachmentType: "IMAGE" | "VIDEO" | "AUDIO" | "VOICE" | "FILE";
  durationSec?: number;
};

const LIVE_WAVE_BARS = 24;
const IDLE_WAVE = () => Array.from({ length: LIVE_WAVE_BARS }, () => 0.14);

function formatDuration(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Composer({
  id,
  voice,
  reply,
  cancelReply,
  onSent,
  onOptimistic,
  onFailed,
  isAi,
  isStreaming,
  onAiSubmit,
  onStopStream,
}: {
  id: string;
  voice: boolean;
  reply: ChatMessage | null;
  cancelReply: () => void;
  onSent: (message: ChatMessage, clientMessageId?: string) => void;
  onOptimistic?: (message: ChatMessage) => void;
  onFailed?: (clientMessageId: string, errorMessage: string) => void;
  isAi?: boolean;
  isStreaming?: boolean;
  onAiSubmit?: (payload: {
    content: string;
    attachment?: PendingAttachment | null;
  }) => Promise<void> | void;
  onStopStream?: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState("");
  const [recordingMode, setRecordingMode] = useState<"none" | "audio" | "stt">(
    "none",
  );
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [liveWave, setLiveWave] = useState<number[]>(IDLE_WAVE);
  const [partial, setPartial] = useState("");
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiQuery, setEmojiQuery] = useState("");

  const speech = useRef<Speech | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const mediaStream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const meterTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recordSecondsRef = useRef(0);
  const discardRecording = useRef(false);

  const formRef = useRef<HTMLFormElement | null>(null);
  const input = useRef<HTMLTextAreaElement | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const gifInput = useRef<HTMLInputElement | null>(null);
  const attempt = useRef<{
    content: string;
    replyId?: string;
    clientMessageId: string;
  } | null>(null);
  const sending = useRef(false);

  const filteredEmojis = useMemo(() => {
    const q = emojiQuery.trim().toLowerCase();
    if (!q) return EMOJI_ITEMS;
    return EMOJI_ITEMS.filter((item) => item.keywords.includes(q));
  }, [emojiQuery]);

  // Auto-resize textarea between 1 and 4 lines (matches Flutter minLines: 1, maxLines: 4)
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  // Close emoji popover on outside click or Escape
  useEffect(() => {
    if (!emojiOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (formRef.current && !formRef.current.contains(event.target as Node)) {
        setEmojiOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEmojiOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [emojiOpen]);

  function insertEmoji(char: string) {
    const el = input.current;
    if (!el) {
      setText((prev) => `${prev}${char}`.slice(0, 4000));
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = `${text.slice(0, start)}${char}${text.slice(end)}`.slice(
      0,
      4000,
    );
    setText(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const caret = Math.min(start + char.length, next.length);
      el.setSelectionRange(caret, caret);
    });
  }

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopAudioVisualizer = () => {
    if (meterTimerRef.current !== null) {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    const ctx = audioCtxRef.current;
    audioCtxRef.current = null;
    if (ctx && ctx.state !== "closed") {
      void ctx.close().catch(() => {});
    }
  };

  const startAudioVisualizer = (stream: MediaStream) => {
    stopAudioVisualizer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      const samples = new Uint8Array(analyser.fftSize);
      meterTimerRef.current = window.setInterval(() => {
        analyser.getByteTimeDomainData(samples);
        let sumSquares = 0;
        for (let i = 0; i < samples.length; i++) {
          const normalized = (samples[i] - 128) / 128;
          sumSquares += normalized * normalized;
        }
        const rms = Math.sqrt(sumSquares / samples.length);
        // Scale RMS aggressively enough for normal laptop/phone mic speech
        const amp = Math.max(0.14, Math.min(1, rms * 4.2));
        setLiveWave((prev) => [...prev.slice(1), amp]);
      }, 75);
    } catch {
      stopAudioVisualizer();
    }
  };

  const stopStreamTracks = () => {
    stopAudioVisualizer();
    mediaStream.current?.getTracks().forEach((track) => track.stop());
    mediaStream.current = null;
  };

  useEffect(() => {
    return () => {
      clearTimer();
      discardRecording.current = true;
      if (recorder.current && recorder.current.state !== "inactive") {
        recorder.current.stop();
      }
      stopStreamTracks();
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

  async function uploadFile(
    file: File | Blob,
    filename: string,
    kind: "file" | "voice" = "file",
    durationSec?: number,
  ): Promise<PendingAttachment | null> {
    setUploading(true);
    setStatus(kind === "voice" ? "در حال ارسال پیام صوتی…" : "در حال بارگذاری پیوست…");
    try {
      const form = new FormData();
      form.append("file", file, filename);
      form.append("kind", kind);
      const res = await fetch("/api/learn/chat/upload", {
        method: "POST",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setStatus(data.error || "بارگذاری فایل ناموفق بود.");
        return null;
      }
      const uploaded: PendingAttachment = {
        url: data.url,
        filename: data.filename || filename,
        originalName: data.originalName || filename,
        mimeType: data.mimeType || file.type || "application/octet-stream",
        size: data.size ?? file.size,
        attachmentType:
          kind === "voice"
            ? "VOICE"
            : (data.attachmentType as PendingAttachment["attachmentType"]) ||
              "FILE",
        durationSec,
      };
      setStatus("پیوست آماده ارسال است.");
      return uploaded;
    } catch {
      setStatus("ارتباط با سرور فایل برقرار نشد.");
      return null;
    } finally {
      setUploading(false);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setStatus("حجم فایل نباید بیشتر از ۲۵ مگابایت باشد.");
      return;
    }
    const uploaded = await uploadFile(file, file.name, "file");
    if (uploaded) {
      setAttachment(uploaded);
    }
  }

  function startSpeechFallback() {
    const browser = window as unknown as {
      SpeechRecognition?: new () => Speech;
      webkitSpeechRecognition?: new () => Speech;
    };
    const SpeechApi =
      browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!SpeechApi) {
      setStatus("این مرورگر از ضبط صدا یا گفتار پشتیبانی نمی‌کند. پیام را بنویس.");
      return;
    }
    const recognition = new SpeechApi();
    speech.current = recognition;
    recognition.lang = "fa-IR";
    recognition.interimResults = true;
    setStatus("حالت تبدیل گفتار به متن فعال شد.");
    recognition.onresult = ({ resultIndex, results }) => {
      let final = "";
      let interim = "";
      for (let i = resultIndex; i < results.length; i++) {
        const words = results[i][0].transcript;
        if (results[i].isFinal) final += words;
        else interim += words;
      }
      if (final) {
        setText((value) =>
          `${value.trimEnd()} ${final}`.trimStart().slice(0, 4000),
        );
      }
      setPartial(interim);
    };
    recognition.onend = () => {
      speech.current = null;
      setRecordingMode("none");
      setPartial("");
    };
    recognition.onerror = () => {
      setRecordingMode("none");
      setPartial("");
      setStatus("صدا دریافت نشد. پیام را بنویس.");
    };
    try {
      recognition.start();
      setRecordingMode("stt");
    } catch {
      recognition.onerror();
    }
  }

  async function toggleRecord() {
    if (recordingMode === "stt") {
      speech.current?.stop();
      return;
    }
    if (recordingMode === "audio") {
      discardRecording.current = false;
      recorder.current?.stop();
      return;
    }

    const canRecordAudio =
      typeof window !== "undefined" &&
      typeof MediaRecorder !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia);

    if (!canRecordAudio) {
      startSpeechFallback();
      return;
    }

    if (
      !window.confirm(
        "برای ضبط پیام صوتی، مرورگر به میکروفون دسترسی می‌خواهد. ضبط شروع شود؟",
      )
    ) {
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStream.current = stream;
      chunks.current = [];
      discardRecording.current = false;
      recordSecondsRef.current = 0;
      setRecordSeconds(0);

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/ogg")
          ? "audio/ogg"
          : "";
      const mediaRecorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.current = mediaRecorder;
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.current.push(event.data);
      };
      mediaRecorder.onstop = () => {
        clearTimer();
        stopStreamTracks();
        const shouldDiscard = discardRecording.current;
        const duration = Math.max(1, recordSecondsRef.current);
        const blobType = mediaRecorder.mimeType || "audio/ogg";
        const ext = blobType.includes("webm") ? "webm" : "ogg";
        const recorded = new Blob(chunks.current, { type: blobType });
        chunks.current = [];
        recorder.current = null;
        setRecordingMode("none");
        setRecordSeconds(0);
        setLiveWave(IDLE_WAVE());
        if (shouldDiscard || recorded.size === 0) {
          setStatus("ضبط صوتی لغو شد.");
          return;
        }
        void (async () => {
          const uploaded = await uploadFile(
            recorded,
            `voice_${Date.now()}.${ext}`,
            "voice",
            duration,
          );
          if (uploaded) {
            setAttachment(uploaded);
          }
        })();
      };

      setLiveWave(IDLE_WAVE());
      startAudioVisualizer(stream);
      mediaRecorder.start();
      setRecordingMode("audio");
      setStatus("");
      timerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }, 1000);
    } catch {
      stopStreamTracks();
      setStatus("دسترسی به میکروفون رد شد. در صورت امکان تبدیل گفتار را امتحان کن یا پیام را بنویس.");
      startSpeechFallback();
    }
  }

  function cancelAudioRecording() {
    discardRecording.current = true;
    recorder.current?.stop();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = text.trim();
    if ((!content && !attachment) || sending.current || recordingMode !== "none" || uploading) {
      return;
    }

    if (isAi && onAiSubmit) {
      const currentAttachment = attachment;
      setText("");
      setAttachment(null);
      cancelReply();
      setStatus("");
      await onAiSubmit({ content, attachment: currentAttachment });
      return;
    }

    sending.current = true;
    setBusy(true);
    setStatus("در حال ارسال پیام…");

    const key = attempt.current;
    const clientMessageId =
      key?.content === content && key.replyId === replyId && !attachment
        ? key.clientMessageId
        : window.crypto.randomUUID();
    const currentAttachment = attachment;

    attempt.current = { content, replyId, clientMessageId };

    if (onOptimistic) {
      onOptimistic({
        id: clientMessageId,
        clientMessageId,
        content: content || (currentAttachment?.attachmentType === "VOICE" ? "پیام صوتی" : currentAttachment?.originalName || "پیوست"),
        senderName: "من",
        isFromMe: true,
        type: currentAttachment?.attachmentType || "TEXT",
        mediaUrl: currentAttachment?.url ?? null,
        attachmentUrl: currentAttachment?.url ?? null,
        fileName: currentAttachment?.originalName ?? null,
        attachmentName: currentAttachment?.originalName ?? null,
        fileSizeBytes: currentAttachment?.size ?? null,
        audioDurationSec: currentAttachment?.durationSec ?? null,
        durationSeconds: currentAttachment?.durationSec ?? null,
        replyToMessageId: replyId ?? null,
        replyToMessageSnippet: reply?.content ?? null,
        createdAt: new Date().toISOString(),
        status: "pending",
      });
    }

    try {
      const result = await send(id, {
        content,
        replyId,
        clientMessageId,
        type: currentAttachment?.attachmentType || "TEXT",
        mediaUrl: currentAttachment?.url ?? null,
        fileName: currentAttachment?.originalName ?? null,
        fileSizeBytes: currentAttachment?.size ?? null,
        audioDurationSec: currentAttachment?.durationSec ?? null,
      });
      if ("message" in result && result.message) {
        onSent(result.message, clientMessageId);
        attempt.current = null;
        setText("");
        setAttachment(null);
        cancelReply();
        setStatus("پیام ارسال شد.");
      } else {
        const errText = result.error || "ارسال تأیید نشد. دوباره تلاش کن.";
        setStatus(errText);
        onFailed?.(clientMessageId, errText);
      }
    } catch {
      const errText = "ارسال تأیید نشد. دوباره تلاش کن.";
      setStatus(errText);
      onFailed?.(clientMessageId, errText);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const hasContent = Boolean(text.trim() || attachment);
  const showSendAction = hasContent || (!voice && !isAi);

  return (
    <form ref={formRef} className="learn-chat-compose" onSubmit={submit}>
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

      {attachment && (
        <div className="learn-chat-pending-attachment">
          {attachment.attachmentType === "VOICE" ? (
            <Mic size={16} aria-hidden />
          ) : (
            <FileText size={16} aria-hidden />
          )}
          <span dir="auto">{attachment.originalName}</span>
          {attachment.durationSec ? (
            <small dir="ltr">{formatDuration(attachment.durationSec)}</small>
          ) : null}
          <button
            type="button"
            className="learn-chat-icon learn-chat-quiet"
            aria-label="حذف پیوست"
            onClick={() => setAttachment(null)}
            disabled={busy}
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      )}

      {emojiOpen && (
        <div
          className="learn-chat-emoji-panel"
          role="dialog"
          aria-label="انتخاب ایموجی و GIF"
        >
          <div className="learn-chat-emoji-head">
            <button
              type="button"
              className="learn-chat-pill-icon"
              aria-label="صفحه کلید"
              onClick={() => {
                setEmojiOpen(false);
                input.current?.focus();
              }}
            >
              <Keyboard size={20} aria-hidden />
            </button>
            <span className="learn-chat-emoji-preview" dir="auto">
              {text}
            </span>
            <button
              type="button"
              className="learn-chat-emoji-gif"
              disabled={busy || uploading || recordingMode !== "none"}
              onClick={() => {
                setEmojiOpen(false);
                gifInput.current?.click();
              }}
            >
              GIF
            </button>
          </div>
          <input
            type="search"
            dir="auto"
            className="learn-chat-emoji-search"
            value={emojiQuery}
            onChange={(e) => setEmojiQuery(e.target.value)}
            placeholder="جستجوی ایموجی"
            aria-label="جستجوی ایموجی"
          />
          <div className="learn-chat-emoji-grid" role="listbox">
            {filteredEmojis.length > 0 ? (
              filteredEmojis.map((item) => (
                <button
                  key={item.char}
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="learn-chat-emoji-cell"
                  onClick={() => insertEmoji(item.char)}
                >
                  {item.char}
                </button>
              ))
            ) : (
              <p className="learn-chat-emoji-empty">ایموجی پیدا نشد.</p>
            )}
          </div>
        </div>
      )}

      <input
        ref={fileInput}
        type="file"
        className="sr-only"
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip"
        onChange={(e) => void handleFileChange(e)}
      />
      <input
        ref={gifInput}
        type="file"
        className="sr-only"
        accept="image/gif"
        onChange={(e) => void handleFileChange(e)}
      />

      {recordingMode === "audio" ? (
        <div className="learn-chat-recording-bar" dir="ltr" role="status">
          <button
            type="button"
            className="learn-chat-rec-cancel"
            aria-label="لغو ضبط"
            onClick={cancelAudioRecording}
          >
            <Trash2 size={20} aria-hidden />
          </button>
          <span className="learn-chat-rec-dot" aria-hidden />
          <strong className="learn-chat-rec-timer" dir="ltr">
            {formatDuration(recordSeconds)}
          </strong>
          <div className="learn-chat-rec-wave" aria-hidden>
            {liveWave.map((amp, i) => (
              <span
                key={i}
                style={{ height: `${Math.round(amp * 100)}%` }}
              />
            ))}
          </div>
          <button
            type="button"
            className="learn-chat-action-btn"
            aria-label="ارسال صدا"
            onClick={() => void toggleRecord()}
          >
            <SendHorizontal size={20} aria-hidden />
          </button>
        </div>
      ) : (
        <>
          <label className="sr-only" htmlFor="student-chat-draft">
            پیام
          </label>
          <div className="learn-chat-input" dir="ltr">
            <div className="learn-chat-pill" dir="ltr">
              <button
                className="learn-chat-pill-icon"
                type="button"
                aria-label="ایموجی و GIF"
                aria-expanded={emojiOpen}
                disabled={
                  busy || uploading || recordingMode !== "none" || isStreaming
                }
                onClick={() => setEmojiOpen((open) => !open)}
              >
                <Smile size={22} aria-hidden />
              </button>

              <textarea
                ref={input}
                id="student-chat-draft"
                dir="auto"
                rows={1}
                value={text}
                readOnly={busy || Boolean(isStreaming)}
                onChange={(event) => setText(event.target.value)}
                name="text"
                maxLength={4000}
                placeholder={
                  attachment
                    ? "افزودن توضیح…"
                    : isAi
                      ? "پرسش خود را از هدهد بپرس…"
                      : "پیام…"
                }
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />

              <button
                className="learn-chat-pill-icon"
                type="button"
                aria-label="پیوست"
                disabled={
                  busy || uploading || recordingMode !== "none" || isStreaming
                }
                onClick={() => fileInput.current?.click()}
              >
                <Paperclip size={21} aria-hidden />
              </button>
            </div>

            {isStreaming && onStopStream ? (
              <button
                className="learn-chat-action-btn"
                data-variant="stop"
                type="button"
                aria-label="توقف پاسخ"
                title="توقف پاسخ"
                onClick={onStopStream}
              >
                <span className="learn-chat-action-icon" key="stop">
                  <Square size={18} aria-hidden />
                </span>
              </button>
            ) : showSendAction ? (
              <button
                className="learn-chat-action-btn"
                type="submit"
                aria-label="ارسال پیام"
                title="ارسال پیام"
                disabled={
                  busy ||
                  uploading ||
                  recordingMode !== "none" ||
                  (!text.trim() && !attachment)
                }
              >
                <span className="learn-chat-action-icon" key="send">
                  <SendHorizontal size={21} aria-hidden />
                </span>
              </button>
            ) : (
              <button
                className="learn-chat-action-btn"
                type="button"
                aria-label={
                  recordingMode !== "none" ? "توقف ضبط صدا" : "ضبط صدا"
                }
                title={recordingMode !== "none" ? "توقف ضبط صدا" : "ضبط صدا"}
                aria-pressed={recordingMode !== "none"}
                disabled={busy || uploading || isStreaming}
                onClick={() => void toggleRecord()}
              >
                <span
                  className="learn-chat-action-icon"
                  key={recordingMode !== "none" ? "rec-stop" : "mic"}
                >
                  {recordingMode !== "none" ? (
                    <Square size={18} aria-hidden />
                  ) : (
                    <Mic size={22} aria-hidden />
                  )}
                </span>
              </button>
            )}
          </div>
        </>
      )}

      <p className="learn-chat-status" role="status">
        {recordingMode === "stt" ? partial || "در حال دریافت صدا…" : status}
      </p>
    </form>
  );
}
