"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Send,
  X,
} from "lucide-react";
import { draft, leave, finish } from "./exam-actions";

type Question = { id: string; answered: boolean };
type DraftJob = {
  timer?: ReturnType<typeof setTimeout>;
  request?: Promise<void>;
};
type ExitQueueItem = { eventId: string };

const MAX_EXITS = 3;
const digits = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2 });
const faNumber = new Intl.NumberFormat("fa-IR");

function readExitQueue(submissionId: string): ExitQueueItem[] {
  try {
    const raw = window.sessionStorage.getItem(`jahat_exam_exits:${submissionId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is ExitQueueItem =>
            item && typeof item.eventId === "string" && item.eventId.length > 0,
        )
      : [];
  } catch {
    return [];
  }
}

function writeExitQueue(submissionId: string, items: ExitQueueItem[]) {
  try {
    const key = `jahat_exam_exits:${submissionId}`;
    if (!items.length) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export default function Timer({
  id,
  remaining,
  initialExitCount = 0,
  questions,
  children,
}: {
  id: string;
  remaining: number | null;
  initialExitCount?: number;
  questions: Question[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const questionsStage = useRef<HTMLDivElement>(null);
  const submitTriggerRef = useRef<HTMLButtonElement>(null);
  const submitConfirmRef = useRef<HTMLButtonElement>(null);
  const automatic = useRef(false);
  const submitted = useRef(false);
  const inFlight = useRef(false);
  const syncingExits = useRef(false);
  const jobs = useRef(new Map<string, DraftJob>());

  const [clock, setClock] = useState({ remaining });
  const [seconds, setSeconds] = useState(remaining);
  const [clockExpanded, setClockExpanded] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [exitCount, setExitCount] = useState(initialExitCount);
  const [queuedExitCount, setQueuedExitCount] = useState(0);
  const [exitZeroed, setExitZeroed] = useState(initialExitCount > MAX_EXITS);
  const [message, setMessage] = useState("");
  const [exitMessage, setExitMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [answered, setAnswered] = useState(
    () => new Set(questions.filter((q) => q.answered).map((q) => q.id)),
  );

  // Keep all question inputs and Paper uploads mounted; show only current question.
  useEffect(() => {
    const stage = questionsStage.current;
    if (!stage) return;
    const nodes = stage.querySelectorAll<HTMLElement>(":scope > .exam-question");
    nodes.forEach((node, idx) => {
      node.hidden = idx !== currentIndex;
    });
  }, [currentIndex, questions.length]);

  useEffect(() => {
    if (clock.remaining === null) return;
    const end = performance.now() + clock.remaining * 1000;
    const tick = () =>
      setSeconds(Math.max(0, Math.ceil((end - performance.now()) / 1000)));
    const interval = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [clock]);

  const syncExamExits = useCallback(async () => {
    if (syncingExits.current || submitted.current) return;
    const queue = readExitQueue(id);
    if (!queue.length) {
      setQueuedExitCount(0);
      return;
    }
    syncingExits.current = true;
    const pending: ExitQueueItem[] = [];
    let failed = false;
    try {
      for (const item of queue) {
        if (failed) {
          pending.push(item);
          continue;
        }
        try {
          const result = await leave(id, item.eventId);
          if (typeof result?.exitCount === "number") {
            setExitCount(result.exitCount);
          }
          if (result?.zeroed) {
            setExitZeroed(true);
            setExitMessage(
              "تعداد خروج‌های ثبت‌شده از ۳ بار گذشت و نمرهٔ آزمون صفر خواهد شد.",
            );
          }
        } catch {
          failed = true;
          pending.push(item);
        }
      }
      writeExitQueue(id, pending);
      setQueuedExitCount(pending.length);
      if (failed) {
        setExitMessage(
          "ثبت خروج در صف ماند؛ به محض برقراری اتصال دوباره ارسال می‌شود.",
        );
      } else {
        setExitMessage((prev) =>
          prev.includes("صف ماند")
            ? "خروج از صفحه ثبت شد. با خروج چهارم نمرهٔ آزمون صفر می‌شود."
            : prev,
        );
      }
    } finally {
      syncingExits.current = false;
    }
  }, [id]);

  useEffect(() => {
    const drafts = jobs.current;
    const existing = readExitQueue(id);
    setQueuedExitCount(existing.length);
    if (existing.length) {
      void syncExamExits();
    }

    function handleVisibility() {
      if (submitted.current) return;
      if (document.hidden) {
        const queue = readExitQueue(id);
        const eventId =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const nextQueue = [...queue, { eventId }];
        writeExitQueue(id, nextQueue);
        setQueuedExitCount(nextQueue.length);
        setExitMessage(
          "خروج از صفحه ثبت می‌شود. با خروج چهارم نمرهٔ آزمون صفر می‌شود.",
        );
        void syncExamExits();
      } else {
        void syncExamExits();
      }
    }

    function handleOnline() {
      void syncExamExits();
    }

    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      if (submitted.current) return;
      event.preventDefault();
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("beforeunload", warnBeforeLeaving);
      drafts.forEach((job) => clearTimeout(job.timer));
    };
  }, [id, syncExamExits]);

  useEffect(() => {
    if (!confirmOpen) return;
    submitConfirmRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        setConfirmOpen(false);
        submitTriggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [confirmOpen, busy]);

  const performSubmit = useCallback(
    async (timedOut: boolean) => {
      if (inFlight.current || submitted.current || !form.current) return;
      if (!timedOut && form.current.querySelector('[data-paper="busy"]')) {
        setConfirmOpen(false);
        setMessage("تا پایان بارگذاری تصویر صبر کن.");
        return;
      }
      const values = new FormData(form.current);
      inFlight.current = true;
      setBusy(true);
      setConfirmOpen(false);
      setMessage("در حال ثبت نهایی پاسخ‌ها…");
      const drafts = [...jobs.current.values()];
      drafts.forEach((job) => clearTimeout(job.timer));
      try {
        await Promise.all(drafts.map((job) => job.request));
        await syncExamExits();
        const result = await finish(id, timedOut, values);
        if (result.wait === undefined) {
          submitted.current = true;
          writeExitQueue(id, []);
          router.replace(result.resultPath);
          return;
        }
        setClock({ remaining: result.wait });
        setSeconds(result.wait);
        automatic.current = false;
      } catch {
        setMessage("ارسال انجام نشد. دوباره تلاش کن.");
      } finally {
        if (!submitted.current) {
          inFlight.current = false;
          setBusy(false);
        }
      }
    },
    [id, router, syncExamExits],
  );

  useEffect(() => {
    if (seconds !== 0 || busy || automatic.current || submitted.current) return;
    automatic.current = true;
    void performSubmit(true);
  }, [seconds, busy, performSubmit]);

  function persist(name: string, value: string, delay = 0) {
    if (!questions.some((q) => q.id === name) || seconds === 0) return;
    setAnswered((current) => {
      const next = new Set(current);
      if (value.trim()) next.add(name);
      else next.delete(name);
      return next;
    });
    const previous = jobs.current.get(name);
    clearTimeout(previous?.timer);
    const job: DraftJob = { request: previous?.request };
    setMessage("در حال ذخیره…");
    job.timer = setTimeout(() => {
      job.request = (job.request ?? Promise.resolve())
        .then(() => draft(id, name, value))
        .then((ok) => setMessage(ok ? "پاسخ ذخیره شد." : "پاسخ ذخیره نشد."))
        .catch(() => setMessage("پاسخ ذخیره نشد. اتصال را بررسی کن."));
    }, delay);
    jobs.current.set(name, job);
  }

  function openSubmitDialog() {
    if (inFlight.current || submitted.current || busy) return;
    if (form.current?.querySelector('[data-paper="busy"]')) {
      setMessage("تا پایان بارگذاری تصویر صبر کن.");
      return;
    }
    setConfirmOpen(true);
  }

  const total = questions.length;
  const answeredCount = answered.size;
  const unansweredCount = Math.max(0, total - answeredCount);
  const displayedExits = exitCount + queuedExitCount;
  const exitLevel =
    exitZeroed || displayedExits >= MAX_EXITS
      ? "urgent"
      : displayedExits >= 1
        ? "warn"
        : "ok";
  const isUrgentClock = seconds !== null && seconds <= 120;
  const isFirst = currentIndex === 0;
  const isLast = currentIndex >= total - 1;

  return (
    <form
      className="exam-attempt"
      ref={form}
      onSubmit={(event) => {
        event.preventDefault();
        if (seconds === 0) {
          void performSubmit(true);
        } else {
          openSubmitDialog();
        }
      }}
      onChange={(event) => {
        const el = event.target;
        if (el instanceof HTMLInputElement && el.type === "radio")
          persist(el.name, el.value);
        if (el instanceof HTMLTextAreaElement) persist(el.name, el.value, 450);
      }}
      onBlur={(event) => {
        const el = event.target;
        if (el instanceof HTMLTextAreaElement && jobs.current.has(el.name))
          persist(el.name, el.value);
      }}
    >
      <section className="exam-console" aria-label="کنترل آزمون">
        <div className="exam-console-line">
          <button
            type="button"
            className="exam-clock"
            data-urgent={isUrgentClock}
            aria-expanded={clockExpanded}
            onClick={() => setClockExpanded((v) => !v)}
          >
            <Clock3 size={18} aria-hidden="true" />
            {seconds === null ? (
              <span>بدون محدودیت زمان</span>
            ) : (
              <>
                <span>زمان باقی‌مانده</span>
                <strong dir="ltr" role="timer">
                  {digits.format(Math.floor(seconds / 60))}:
                  {digits.format(seconds % 60)}
                </strong>
              </>
            )}
          </button>

          <span className="exam-progress-pill">
            پرسش {faNumber.format(Math.min(currentIndex + 1, total))} از{" "}
            {faNumber.format(total)}
          </span>

          <span
            className="exam-exit-pill"
            data-level={exitLevel}
            aria-live="polite"
          >
            <AlertTriangle size={15} aria-hidden="true" />
            خروج {faNumber.format(displayedExits)} از {faNumber.format(MAX_EXITS)}
          </span>
        </div>

        {clockExpanded && seconds !== null && (
          <p className="exam-clock-detail">
            {isUrgentClock
              ? "کمتر از ۲ دقیقه باقی مانده! پاسخ‌هایت را مرور و ثبت کن."
              : "با پایان زمان، پاسخ‌های ذخیره‌شده به‌صورت خودکار ثبت می‌شوند."}
            {queuedExitCount > 0 &&
              ` · ${faNumber.format(queuedExitCount)} رویداد خروج در صف ارسال`}
          </p>
        )}

        <details className="exam-jump">
          <summary>
            فهرست پرسش‌ها ({faNumber.format(answeredCount)} پاسخ داده‌شده،{" "}
            {faNumber.format(unansweredCount)} بدون پاسخ)
          </summary>
          <div className="exam-palette-legend" aria-hidden="true">
            <span>
              <i className="exam-legend-dot" data-kind="current" />
              فعلی
            </span>
            <span>
              <i className="exam-legend-dot" data-kind="answered" />
              پاسخ داده‌شده
            </span>
            <span>
              <i className="exam-legend-dot" data-kind="empty" />
              بدون پاسخ
            </span>
          </div>
          <div className="exam-question-links" role="navigation" aria-label="ناوبری پرسش‌ها">
            {questions.map((question, index) => {
              const isCurrent = index === currentIndex;
              const isAnswered = answered.has(question.id);
              return (
                <button
                  key={question.id}
                  type="button"
                  className="exam-palette-btn"
                  data-current={isCurrent}
                  data-answered={isAnswered}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`پرسش ${faNumber.format(index + 1)}${isAnswered ? "، پاسخ وارد شده" : "، بدون پاسخ"}`}
                  onClick={() => setCurrentIndex(index)}
                >
                  {faNumber.format(index + 1)}
                </button>
              );
            })}
          </div>
        </details>

        {exitMessage && (
          <p role="alert" className="exam-exit" data-level={exitLevel}>
            {exitMessage}
          </p>
        )}
        <p role="status" className="exam-save">
          {message}
        </p>
      </section>

      <fieldset disabled={busy || seconds === 0} className="exam-stage-fieldset">
        <div ref={questionsStage} className="exam-questions-stage">
          {children}
        </div>
      </fieldset>

      <div className="exam-runner-nav">
        <button
          type="button"
          className="exam-btn-secondary"
          disabled={isFirst || busy}
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
        >
          <ChevronRight size={18} aria-hidden="true" />
          قبلی
        </button>

        {!isLast ? (
          <button
            type="button"
            className="exam-btn-primary"
            disabled={busy}
            onClick={() => setCurrentIndex((i) => Math.min(total - 1, i + 1))}
          >
            بعدی
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
        ) : (
          <button
            ref={submitTriggerRef}
            type="button"
            className="exam-btn-primary"
            disabled={busy}
            onClick={openSubmitDialog}
          >
            <Send size={16} aria-hidden="true" />
            {busy
              ? "در حال ارسال…"
              : seconds === 0
                ? "ثبت پاسخ‌های ذخیره‌شده"
                : "ثبت نهایی آزمون"}
          </button>
        )}
      </div>

      {!isLast && (
        <div className="exam-submit-secondary-wrap">
          <button
            ref={submitTriggerRef}
            type="button"
            className="exam-btn-secondary"
            disabled={busy}
            onClick={openSubmitDialog}
          >
            <Send size={16} aria-hidden="true" />
            {busy ? "در حال ارسال…" : "ثبت نهایی آزمون"}
          </button>
        </div>
      )}

      {confirmOpen && (
        <div
          className="exam-dialog-backdrop"
          onClick={() => {
            if (!busy) setConfirmOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exam-submit-dialog-title"
            className="exam-dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="exam-dialog-head">
              <h2 id="exam-submit-dialog-title">تأیید ثبت نهایی آزمون</h2>
              <button
                type="button"
                className="exam-dialog-close"
                aria-label="بستن پنجره"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <ul className="exam-dialog-summary">
              <li>پاسخ داده‌شده: {faNumber.format(answeredCount)} پرسش</li>
              <li>بدون پاسخ: {faNumber.format(unansweredCount)} پرسش</li>
            </ul>

            {unansweredCount > 0 && (
              <p className="exam-dialog-warning">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>
                  هنوز به {faNumber.format(unansweredCount)} پرسش پاسخ نداده‌ای.
                  مطمئنی می‌خواهی آزمون را نهایی کنی؟
                </span>
              </p>
            )}

            <div className="exam-dialog-actions">
              <button
                type="button"
                className="exam-btn-secondary"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
              >
                بازگشت به آزمون
              </button>
              <button
                ref={submitConfirmRef}
                type="button"
                className="exam-btn-primary"
                disabled={busy}
                onClick={() => void performSubmit(false)}
              >
                {busy ? "در حال ارسال…" : "تأیید و ثبت نهایی"}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
