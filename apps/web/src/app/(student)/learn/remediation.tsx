"use client";

import { useActionState } from "react";
import { Sparkles } from "lucide-react";
import { suggestReview } from "./remediation-action";

const messages = {
  ineligible:
    "این آزمون برای پیشنهاد خودکار آماده نیست. می‌توانی پاسخ‌ها را مرور کنی.",
  unavailable: "پیشنهاد آماده نشد. دوباره تلاش کن یا پاسخ‌ها را مرور کن. (R01)",
  limited:
    "فعلاً درخواست تازه پذیرفته نمی‌شود. کمی بعد دوباره تلاش کن یا پاسخ‌ها را مرور کن. (R02)",
};

export function Remediation({ submissionId }: { submissionId: string }) {
  const [result, run, pending] = useActionState(
    suggestReview.bind(null, submissionId),
    { status: "idle" },
  );
  return (
    <div className="study-remediation">
      <h3>
        <Sparkles aria-hidden="true" size={20} /> پیشنهاد مرور هدهد
      </h3>
      {result.status !== "ready" && (
        <>
          <p>
            با درخواست تو، سؤال‌ها و وضعیت درستی پاسخ‌ها برای ساخت پیشنهاد مرور
            بررسی می‌شوند.
          </p>
          <form action={run}>
            <button
              type="submit"
              className="study-quiet"
              disabled={pending || result.status === "ineligible"}
            >
              {pending
                ? "در حال آماده‌سازی پیشنهاد…"
                : result.status === "idle"
                  ? "دریافت پیشنهاد مرور"
                  : "تلاش دوباره"}
            </button>
          </form>
        </>
      )}
      <div role="status" aria-live="polite" aria-busy={pending}>
        {result.status === "ready" ? (
          <>
            <p className="study-muted">پیشنهاد هوش مصنوعی برای تمرین</p>
            <p dir="auto">{result.analysis.summary}</p>
            <ul>
              {result.analysis.recommendedStudyTopics.map((topic, index) => (
                <li key={index}>
                  <strong dir="auto">{topic.topic}</strong>
                  <p dir="auto">{topic.reason}</p>
                  <p dir="auto">{topic.suggestedReviewActions}</p>
                </li>
              ))}
            </ul>
          </>
        ) : result.status !== "idle" && !pending ? (
          <p>{messages[result.status]}</p>
        ) : null}
      </div>
    </div>
  );
}
