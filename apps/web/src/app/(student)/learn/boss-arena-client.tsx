"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flame,
  Shield,
  Swords,
} from "lucide-react";
import Paper from "./paper";
import { draft, leave, finish } from "./exam-actions";

export type BossArenaQuestion = {
  id: string;
  questionText: string;
  options: string[];
  mediaUrl: string | null;
  submissionType: string | null;
  initialAnswer: string;
  hasPaperImage: boolean;
};

type DraftJob = {
  timer?: ReturnType<typeof setTimeout>;
  request?: Promise<void>;
};

const MAX_SHIELDS = 3;
const MAX_HP_SEGMENTS = 12;
const clockDigits = new Intl.NumberFormat("fa-IR", {
  minimumIntegerDigits: 2,
});

export function BossStartButton() {
  const { pending } = useFormStatus();
  return (
    <button className="boss-arena-start-btn" type="submit" disabled={pending}>
      <Swords size={20} aria-hidden="true" />
      {pending ? "در حال شروع نبرد…" : "شروع نبرد"}
    </button>
  );
}

function consecutiveStreak(
  questions: BossArenaQuestion[],
  answered: Set<string>,
) {
  let best = 0;
  let current = 0;
  for (const question of questions) {
    if (answered.has(question.id)) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  return best;
}

export default function BossArenaClient({
  id,
  title,
  remaining,
  questions,
}: {
  id: string;
  title: string;
  remaining: number | null;
  questions: BossArenaQuestion[];
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const automatic = useRef(false);
  const submitted = useRef(false);
  const inFlight = useRef(false);
  const jobs = useRef(new Map<string, DraftJob>());

  const [clock, setClock] = useState({ remaining });
  const [seconds, setSeconds] = useState(remaining);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionExits, setSessionExits] = useState(0);
  const [message, setMessage] = useState("");
  const [exitMessage, setExitMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [answered, setAnswered] = useState(
    () =>
      new Set(
        questions
          .filter((q) => Boolean(q.initialAnswer.trim()))
          .map((q) => q.id),
      ),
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
      setSessionExits((count) => count + 1);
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
    if (!timedOut && !confirm("پاسخ‌های نبرد را ثبت و نهایی می‌کنی؟")) return;
    const values = new FormData(event.currentTarget);
    inFlight.current = true;
    setBusy(true);
    setMessage("در حال ثبت پاسخ‌ها و دریافت نتیجه…");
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

  const total = questions.length;
  const answeredCount = answered.size;
  const bossRemaining = Math.max(0, total - answeredCount);
  const segmentCount = Math.max(1, Math.min(total, MAX_HP_SEGMENTS));
  const activeSegments =
    total > 0 ? Math.ceil((bossRemaining / total) * segmentCount) : 0;
  const shieldsLeft = Math.max(0, MAX_SHIELDS - sessionExits);
  const streak = consecutiveStreak(questions, answered);
  const isFirst = currentIndex === 0;
  const isLast = currentIndex >= total - 1;

  const hodhodHint = busy
    ? "در حال ارسال پاسخ‌ها به سرور برای بررسی نهایی…"
    : seconds !== null && seconds <= 60
      ? "کمتر از یک دقیقه مانده! پاسخ‌هایت را مرور کن و نبرد را ثبت کن."
      : bossRemaining === 0
        ? "به همهٔ پرسش‌ها پاسخ دادی. هر وقت آماده بودی نبرد را پایان بده."
        : "با آرامش روی این پرسش تمرکز کن؛ امتیاز نهایی پس از ثبت در سرور محاسبه می‌شود.";

  return (
    <form
      className="boss-arena"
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
      <section className="boss-arena-header" aria-label="وضعیت نبرد">
        <div className="boss-arena-boss-row">
          <div className="boss-arena-title-group">
            <span className="boss-arena-icon" aria-hidden="true">
              <Swords size={24} />
            </span>
            <div>
              <span className="boss-arena-kicker">میدان نبرد با غول</span>
              <h1>{title}</h1>
            </div>
          </div>
          <div
            className="boss-arena-timer"
            data-urgent={seconds !== null && seconds <= 60}
          >
            <Clock3 size={18} aria-hidden="true" />
            {seconds === null ? (
              <span>بدون محدودیت زمان</span>
            ) : (
              <>
                <span>زمان باقی‌مانده</span>
                <strong dir="ltr" role="timer">
                  {clockDigits.format(Math.floor(seconds / 60))}:
                  {clockDigits.format(seconds % 60)}
                </strong>
              </>
            )}
          </div>
        </div>

        <div className="boss-arena-hp-wrap">
          <div className="boss-arena-hp-label">
            <span>انرژی باقی‌مانده غول (بر اساس پرسش‌های بی‌پاسخ)</span>
            <bdi dir="ltr">
              {bossRemaining} / {total}
            </bdi>
          </div>
          <div
            className="boss-arena-hp-track"
            style={
              { "--boss-segments": segmentCount } as React.CSSProperties
            }
            role="progressbar"
            aria-label="انرژی باقی‌مانده غول"
            aria-valuenow={bossRemaining}
            aria-valuemin={0}
            aria-valuemax={total}
          >
            {Array.from({ length: segmentCount }).map((_, idx) => (
              <span
                key={idx}
                className="boss-arena-hp-segment"
                data-active={idx < activeSegments}
              />
            ))}
          </div>
        </div>

        <div className="boss-arena-status-strip">
          <span
            className="boss-arena-pill boss-arena-pill--shields"
            aria-label={`سپر حضور در این نشست: ${shieldsLeft} از ${MAX_SHIELDS}`}
          >
            <span>سپر حضور</span>
            <span className="boss-arena-shields-list" aria-hidden="true">
              {Array.from({ length: MAX_SHIELDS }).map((_, idx) => (
                <Shield
                  key={idx}
                  size={16}
                  className="boss-arena-shield-pip"
                  data-lost={idx >= shieldsLeft}
                  fill={idx < shieldsLeft ? "currentColor" : "none"}
                />
              ))}
            </span>
          </span>

          <span
            className="boss-arena-pill boss-arena-pill--combo"
            aria-label={`بیشترین زنجیره پاسخ متوالی: ${streak}`}
          >
            <Flame size={16} aria-hidden="true" />
            <span>زنجیره پاسخ</span>
            <bdi dir="ltr">x{streak}</bdi>
          </span>

          <span className="boss-arena-pill boss-arena-pill--progress">
            <span>
              پرسش <bdi dir="ltr">{currentIndex + 1}</bdi> از{" "}
              <bdi dir="ltr">{total}</bdi>
            </span>
          </span>
        </div>

        <aside className="boss-arena-hodhod" aria-label="راهنمای هدهد">
          <img
            src={
              seconds !== null && seconds <= 60
                ? "/images/hodhod-pointing.svg"
                : "/images/hodhod.svg"
            }
            alt="هدهد همراه آموزشی"
            width={44}
            height={44}
          />
          <p>{hodhodHint}</p>
        </aside>

        {exitMessage && (
          <p role="alert" className="boss-arena-exit">
            {exitMessage}
          </p>
        )}
        <p role="status" className="boss-arena-save">
          {message}
        </p>
      </section>

      <fieldset
        className="boss-arena-questions-fieldset"
        disabled={busy || seconds === 0}
      >
        {questions.map((q, i) => (
          <section
            key={q.id}
            id={"boss-question-" + q.id}
            hidden={i !== currentIndex}
            className="boss-arena-question-card"
          >
            <fieldset>
              <legend>
                <span className="boss-arena-question-number">
                  پرسش <bdi dir="ltr">{i + 1}</bdi> از{" "}
                  <bdi dir="ltr">{total}</bdi>
                </span>
                <div>
                  <bdi>{q.questionText}</bdi>
                </div>
              </legend>
              {q.mediaUrl && /^https:\/\//.test(q.mediaUrl) && (
                <a
                  className="boss-arena-media-link"
                  href={q.mediaUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  مشاهده تصویر
                </a>
              )}
              {q.submissionType === "PAPER_UPLOAD" && (
                <Paper
                  url={"/api/learn/paper/" + id + "/" + q.id}
                  hasImage={q.hasPaperImage}
                />
              )}
              {q.options.length ? (
                q.options.map((value, j) => (
                  <label key={j} className="boss-arena-option">
                    <input
                      type="radio"
                      name={q.id}
                      value={value}
                      defaultChecked={q.initialAnswer === value}
                    />
                    <bdi>{value}</bdi>
                  </label>
                ))
              ) : (
                <textarea
                  aria-label="پاسخ"
                  name={q.id}
                  maxLength={8000}
                  defaultValue={q.initialAnswer}
                />
              )}
            </fieldset>
          </section>
        ))}
      </fieldset>

      <div className="boss-arena-nav">
        <div className="boss-arena-nav-group">
          <button
            type="button"
            className="boss-arena-nav-btn"
            disabled={isFirst || busy}
            onClick={() => setCurrentIndex((idx) => Math.max(0, idx - 1))}
          >
            <ChevronRight size={18} aria-hidden="true" />
            پرسش قبلی
          </button>
          <button
            type="button"
            className="boss-arena-nav-btn"
            disabled={isLast || busy}
            onClick={() =>
              setCurrentIndex((idx) => Math.min(total - 1, idx + 1))
            }
          >
            پرسش بعدی
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
        </div>

        <button
          type="submit"
          className="boss-arena-submit-btn"
          disabled={busy}
        >
          {busy
            ? "در حال ثبت نبرد…"
            : seconds === 0
              ? "ثبت پاسخ‌های ذخیره‌شده"
              : "ثبت و پایان نبرد"}
        </button>
      </div>

      <details className="boss-arena-jump">
        <summary>
          فهرست پرسش‌ها (<bdi dir="ltr">{answeredCount}</bdi> از{" "}
          <bdi dir="ltr">{total}</bdi> پاسخ‌داده‌شده)
        </summary>
        <div className="boss-arena-jump-grid">
          {questions.map((question, index) => (
            <button
              key={question.id}
              type="button"
              className="boss-arena-jump-btn"
              data-answered={answered.has(question.id)}
              data-current={index === currentIndex}
              aria-current={index === currentIndex ? "step" : undefined}
              aria-label={`پرسش ${index + 1}${answered.has(question.id) ? "، پاسخ وارد شده" : ""}`}
              onClick={() => setCurrentIndex(index)}
            >
              <bdi dir="ltr">{index + 1}</bdi>
            </button>
          ))}
        </div>
      </details>
    </form>
  );
}
