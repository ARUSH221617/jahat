"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Clock3,
  Search,
  Swords,
  X,
} from "lucide-react";

export type ExamLatestSubmission = {
  id: string;
  status: string;
  totalScore: number;
  isPassed: boolean;
  submittedAt: string | null;
  exitPenaltyApplied: boolean;
};

export type ExamListItem = {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  type: string;
  questionCount: number;
  durationMin: number;
  scheduledDate: string | null;
  latest: ExamLatestSubmission | null;
};

const faNumber = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });
const formatNum = (value: number) => faNumber.format(value);

function statusInfo(latest: ExamLatestSubmission | null): {
  label: string;
  outcome: "idle" | "active" | "pending" | "pass" | "practice" | "penalty";
} {
  if (!latest) return { label: "شروع نشده", outcome: "idle" };
  if (!latest.submittedAt) return { label: "در حال انجام", outcome: "active" };
  if (latest.exitPenaltyApplied) {
    return {
      label: `صفر به دلیل خروج · ${formatNum(latest.totalScore)}٪`,
      outcome: "penalty",
    };
  }
  if (latest.status === "PENDING_REVIEW") {
    return { label: "در انتظار تصحیح", outcome: "pending" };
  }
  if (latest.isPassed) {
    return {
      label: `قبول · ${formatNum(latest.totalScore)}٪`,
      outcome: "pass",
    };
  }
  return {
    label: `نیاز به تمرین · ${formatNum(latest.totalScore)}٪`,
    outcome: "practice",
  };
}

export default function ExamsListClient({
  exams,
  courses,
}: {
  exams: ExamListItem[];
  courses: { id: string; title: string }[];
}) {
  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exams.filter((exam) => {
      if (courseFilter && exam.courseId !== courseFilter) return false;
      if (q && !exam.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [exams, query, courseFilter]);

  const hasFilters = Boolean(query.trim() || courseFilter);

  return (
    <div className="exam-list-wrap">
      <div className="exam-filters" role="search" aria-label="جستجو و فیلتر آزمون‌ها">
        <div className="exam-search-box">
          <Search size={18} aria-hidden="true" className="exam-search-icon" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جستجوی عنوان آزمون…"
            aria-label="جستجوی عنوان آزمون"
          />
          {query && (
            <button
              type="button"
              className="exam-search-clear"
              onClick={() => setQuery("")}
              aria-label="پاک کردن جستجو"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        {courses.length > 1 && (
          <label className="exam-course-filter">
            <span className="exam-sr-only">فیلتر دوره</span>
            <select
              value={courseFilter}
              onChange={(event) => setCourseFilter(event.target.value)}
              aria-label="فیلتر بر اساس دوره"
            >
              <option value="">همه دوره‌ها</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {!filtered.length ? (
        <section className="exam-list-empty">
          <p>
            {hasFilters
              ? "آزمونی با این جستجو یا فیلتر پیدا نشد."
              : "فعلاً آزمونی برای دوره‌هایت ثبت نشده است."}
          </p>
          {hasFilters ? (
            <button
              type="button"
              className="exam-btn-secondary"
              onClick={() => {
                setQuery("");
                setCourseFilter("");
              }}
            >
              پاک کردن فیلترها
            </button>
          ) : (
            <Link href="/learn/roadmap">بازگشت به مسیر یادگیری</Link>
          )}
        </section>
      ) : (
        <div className="tiles">
          {filtered.map((exam) => {
            const isBoss = exam.type === "BOSS_BATTLE";
            const examHref =
              "/learn/exam/" + (isBoss ? "boss/" : "") + exam.id;
            const status = statusInfo(exam.latest);
            const hasCompletedResult = Boolean(exam.latest?.submittedAt);
            const isActive = Boolean(exam.latest && !exam.latest.submittedAt);

            return (
              <article key={exam.id} className="exam-card">
                <div className="exam-card-head">
                  <span className="exam-card-type" data-boss={isBoss}>
                    {isBoss ? (
                      <Swords size={16} aria-hidden="true" />
                    ) : (
                      <BookOpen size={16} aria-hidden="true" />
                    )}
                    {isBoss ? "نبرد غول" : "آزمون"}
                  </span>
                  <span
                    className="exam-status-badge"
                    data-outcome={status.outcome}
                  >
                    {status.label}
                  </span>
                </div>

                <h2>
                  <Link href={examHref}>{exam.title}</Link>
                </h2>

                <p className="exam-card-course">{exam.courseTitle}</p>

                <ul className="exam-card-meta">
                  <li>
                    <BookOpen size={15} aria-hidden="true" />
                    <span>{formatNum(exam.questionCount)} پرسش</span>
                  </li>
                  <li>
                    <Clock3 size={15} aria-hidden="true" />
                    <span>
                      {exam.durationMin > 0
                        ? `${formatNum(exam.durationMin)} دقیقه`
                        : "بدون محدودیت زمان"}
                    </span>
                  </li>
                  {exam.scheduledDate && (
                    <li>
                      <CalendarDays size={15} aria-hidden="true" />
                      <span>{exam.scheduledDate}</span>
                    </li>
                  )}
                </ul>

                <div className="exam-card-actions">
                  <Link href={examHref} className="exam-card-primary">
                    {isActive
                      ? "ادامه آزمون"
                      : isBoss
                        ? "ورود به نبرد"
                        : hasCompletedResult
                          ? "شروع دوباره"
                          : "مشاهده و شروع"}
                    <ArrowLeft size={16} aria-hidden="true" />
                  </Link>
                  {hasCompletedResult && exam.latest && (
                    <Link
                      href={`/learn/exam/result/${exam.latest.id}`}
                      className="exam-card-secondary"
                    >
                      مشاهده نتیجه
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
