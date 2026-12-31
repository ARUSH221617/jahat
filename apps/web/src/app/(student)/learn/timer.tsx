"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3 } from "lucide-react";
import { draft, leave, finish } from "./exam-actions";

type Question = { id: string; answered: boolean };
type DraftJob = {
  timer?: ReturnType<typeof setTimeout>;
  request?: Promise<void>;
};

const digits = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2 });

export default function Timer({
  id,
  remaining,
  questions,
  children,
}: {
  id: string;
  remaining: number | null;
  questions: Question[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const automatic = useRef(false);
  const submitted = useRef(false);
  const inFlight = useRef(false);
  const jobs = useRef(new Map<string, DraftJob>());
  const [clock, setClock] = useState({ remaining });
  const [seconds, setSeconds] = useState(remaining);
  const [message, setMessage] = useState("");
  const [exitMessage, setExitMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [answered, setAnswered] = useState(
    () => new Set(questions.filter((q) => q.answered).map((q) => q.id)),
  );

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

  useEffect(() => {
    const drafts = jobs.current;
    function hidden() {
      if (!document.hidden || submitted.current) return;
      setExitMessage(
        "خروج از صفحه ثبت می‌شود. با خروج چهارم نمرهٔ آزمون صفر می‌شود.",
      );
      void leave(id).catch(() =>
        setExitMessage("ثبت خروج انجام نشد. اتصال را بررسی کن."),
      );
    }
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      if (submitted.current) return;
      event.preventDefault();
    }
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("beforeunload", warnBeforeLeaving);
      drafts.forEach((job) => clearTimeout(job.timer));
    };
  }, [id]);

  useEffect(() => {
    if (seconds !== 0 || busy || automatic.current || submitted.current) return;
    automatic.current = true;
    form.current?.requestSubmit();
  }, [seconds, busy]);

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

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || submitted.current) return;
    const timedOut = seconds === 0;
    if (!timedOut && form.current?.querySelector('[data-paper="busy"]')) {
      setMessage("تا پایان بارگذاری تصویر صبر کن.");
      return;
    }
    if (!timedOut && !confirm("پاسخ‌ها را نهایی می‌کنی؟")) return;
    const values = new FormData(event.currentTarget);
    inFlight.current = true;
    setBusy(true);
    const drafts = [...jobs.current.values()];
    drafts.forEach((job) => clearTimeout(job.timer));
    try {
      await Promise.all(drafts.map((job) => job.request));
      const result = await finish(id, timedOut, values);
      if (result.wait === undefined) {
        submitted.current = true;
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
  }

  return (
    <form
      className="exam-attempt"
      ref={form}
      onSubmit={submit}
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
      <section className="exam-console">
        <div className="exam-console-line">
          <div
            className="exam-clock"
            data-urgent={seconds !== null && seconds <= 60}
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
          </div>
          <p>
            {answered.size} از {questions.length} پاسخ متنی یا گزینه‌ای
          </p>
        </div>
        <details className="exam-jump">
          <summary>رفتن به پرسش</summary>
          <div className="exam-question-links">
            {questions.map((question, index) => (
              <a
                key={question.id}
                href={"#exam-question-" + question.id}
                data-answered={answered.has(question.id)}
                aria-label={`پرسش ${index + 1}${answered.has(question.id) ? "، پاسخ وارد شده" : ""}`}
              >
                {index + 1}
              </a>
            ))}
          </div>
        </details>
        {exitMessage && (
          <p role="alert" className="exam-exit">
            {exitMessage}
          </p>
        )}
        <p role="status" className="exam-save">
          {message}
        </p>
      </section>
      <fieldset disabled={busy || seconds === 0}>{children}</fieldset>
      <button disabled={busy}>
        {busy
          ? "در حال ارسال…"
          : seconds === 0
            ? "ثبت پاسخ‌های ذخیره‌شده"
            : "ثبت نهایی"}
      </button>
    </form>
  );
}
