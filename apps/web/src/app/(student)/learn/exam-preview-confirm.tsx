"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, Clock3, Play, X } from "lucide-react";
import { begin } from "./exam-actions";

const faNumber = new Intl.NumberFormat("fa-IR");

export default function ExamPreviewConfirm({
  examId,
  title,
  questionCount,
  durationMin,
  passScore,
}: {
  examId: string;
  title: string;
  questionCount: number;
  durationMin: number;
  passScore: number;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    confirmRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        event.preventDefault();
        setOpen(false);
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      (triggerRef.current ?? prevFocused)?.focus();
    };
  }, [open, isPending]);

  function handleConfirm() {
    setError("");
    startTransition(async () => {
      try {
        await begin(examId);
      } catch {
        setError("شروع آزمون انجام نشد. اتصال خود را بررسی کن و دوباره تلاش کن.");
      }
    });
  }

  return (
    <>
      <div className="exam-sticky-bar" role="region" aria-label="اقدام شروع آزمون">
        <span className="exam-duration-pill">
          <Clock3 size={18} aria-hidden="true" />
          {durationMin > 0
            ? `${faNumber.format(durationMin)} دقیقه`
            : "بدون محدودیت زمان"}
        </span>
        <button
          ref={triggerRef}
          type="button"
          className="exam-btn-primary"
          onClick={() => {
            setError("");
            setOpen(true);
          }}
        >
          <Play size={18} aria-hidden="true" />
          شروع آزمون
        </button>
      </div>

      {open && (
        <div
          className="exam-dialog-backdrop"
          onClick={() => {
            if (!isPending) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exam-start-dialog-title"
            className="exam-dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="exam-dialog-head">
              <h2 id="exam-start-dialog-title">تأیید شروع آزمون</h2>
              <button
                type="button"
                className="exam-dialog-close"
                aria-label="بستن پنجره"
                disabled={isPending}
                onClick={() => setOpen(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <p className="exam-dialog-body">
              آیا آمادهٔ شروع آزمون <strong>{title}</strong> هستی؟
            </p>

            <ul className="exam-dialog-summary">
              <li>تعداد پرسش‌ها: {faNumber.format(questionCount)} پرسش</li>
              <li>
                مدت آزمون:{" "}
                {durationMin > 0
                  ? `${faNumber.format(durationMin)} دقیقه (زمان‌سنج بلافاصله فعال می‌شود)`
                  : "بدون محدودیت زمان"}
              </li>
              <li>حد نصاب قبولی: {faNumber.format(passScore)}٪</li>
            </ul>

            <p className="exam-dialog-warning">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                هر بار خروج از صفحهٔ آزمون ثبت می‌شود. با خروج چهارم نمرهٔ آزمون صفر
                خواهد شد.
              </span>
            </p>

            {error && (
              <p role="alert" className="exam-dialog-error">
                {error}
              </p>
            )}

            <div className="exam-dialog-actions">
              <button
                type="button"
                className="exam-btn-secondary"
                disabled={isPending}
                onClick={() => setOpen(false)}
              >
                انصراف
              </button>
              <button
                ref={confirmRef}
                type="button"
                className="exam-btn-primary"
                disabled={isPending}
                onClick={handleConfirm}
              >
                {isPending ? "در حال شروع آزمون…" : "تأیید و شروع آزمون"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
