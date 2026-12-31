import Paper from "./paper";
import Link from "next/link";
import { db } from "@/lib/db";
import { eligible, student, courses } from "./data";
import Timer from "./timer";
import ExamsListClient, { type ExamLatestSubmission } from "./exams-list-client";
import ExamPreviewConfirm from "./exam-preview-confirm";
import { Results } from "./study";
import { BookOpen, Clock3, ShieldCheck } from "lucide-react";
import "./exam.css";

const faNumber = new Intl.NumberFormat("fa-IR");
const persianDate = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});

export async function Exams() {
  const [{ id: userId }, enrolled] = await Promise.all([student(), courses()]);
  const ids = enrolled.map((c) => c.id);
  const courseTitles = new Map(enrolled.map((c) => [c.id, c.product.title]));

  const exams = ids.length
    ? await db.exam.findMany({
        where: { courseId: { in: ids }, questions: { some: {} } },
        include: { _count: { select: { questions: true } } },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const examIds = exams.map((e) => e.id);
  const submissions = examIds.length
    ? await db.examSubmission.findMany({
        where: { userId, examId: { in: examIds } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          examId: true,
          status: true,
          totalScore: true,
          isPassed: true,
          submittedAt: true,
          exitPenaltyApplied: true,
        },
      })
    : [];

  const latestByExam = new Map<string, ExamLatestSubmission>();
  for (const sub of submissions) {
    const existing = latestByExam.get(sub.examId);
    // Prefer an active in-progress submission if one exists, otherwise most recent.
    if (!existing || (!sub.submittedAt && existing.submittedAt)) {
      latestByExam.set(sub.examId, {
        id: sub.id,
        status: sub.status,
        totalScore: sub.totalScore,
        isPassed: sub.isPassed,
        submittedAt: sub.submittedAt ? sub.submittedAt.toISOString() : null,
        exitPenaltyApplied: sub.exitPenaltyApplied,
      });
    }
  }

  return (
    <>
      <h1>آزمون‌ها</h1>
      <ExamsListClient
        exams={exams.map((e) => ({
          id: e.id,
          title: e.title,
          courseId: e.courseId,
          courseTitle: courseTitles.get(e.courseId) ?? "دوره",
          type: e.type,
          questionCount: e._count.questions,
          durationMin: e.durationMin,
          scheduledDate: e.createdAt ? persianDate.format(e.createdAt) : null,
          latest: latestByExam.get(e.id) ?? null,
        }))}
        courses={enrolled.map((c) => ({ id: c.id, title: c.product.title }))}
      />
      <Results />
    </>
  );
}
export async function Exam({ id }: { id: string }) {
  const exam = await eligible(id),
    { id: userId } = await student();
  const active = await db.examSubmission.findFirst({
    where: { examId: id, userId, submittedAt: null },
    include: {
      answers: true,
      _count: { select: { exitEvents: true } },
    },
    orderBy: { startedAt: "desc" },
  });
  if (!active)
    return (
      <section className="exam-preview">
        <Link href="/learn/exams">همهٔ آزمون‌ها</Link>
        <h1>{exam.title}</h1>
        {exam.description && <p>{exam.description}</p>}
        <ul className="exam-facts">
          <li>
            <BookOpen aria-hidden="true" />
            {faNumber.format(exam._count.questions)} پرسش
          </li>
          <li>
            <Clock3 aria-hidden="true" />
            {exam.durationMin
              ? faNumber.format(exam.durationMin) + " دقیقه"
              : "بدون محدودیت زمان"}
          </li>
          <li>
            <ShieldCheck aria-hidden="true" />
            حد نصاب {faNumber.format(exam.passScore)}٪
          </li>
        </ul>
        <p>
          {exam.durationMin > 0 && "با شروع آزمون زمان‌سنج فعال می‌شود. "}
          هر خروج از صفحه ثبت می‌شود. با خروج چهارم نمرهٔ آزمون صفر می‌شود.
        </p>
        {exam._count.questions > 0 && (
          <ExamPreviewConfirm
            examId={id}
            title={exam.title}
            questionCount={exam._count.questions}
            durationMin={exam.durationMin}
            passScore={exam.passScore}
          />
        )}
      </section>
    );
  const questions = await db.examQuestion.findMany({
    where: { examId: id },
    orderBy: { order: "asc" },
    select: {
      id: true,
      questionText: true,
      options: true,
      type: true,
      mediaUrl: true,
      submissionType: true,
    },
  });
  const remaining = exam.durationMin
    ? Math.max(
        0,
        Math.ceil(
          (active.startedAt.getTime() + exam.durationMin * 60000 - Date.now()) /
            1000,
        ),
      )
    : null;
  return (
    <>
      <h1>{exam.title}</h1>
      <Timer
        key={active.id}
        id={active.id}
        remaining={remaining}
        initialExitCount={active._count.exitEvents}
        questions={questions.map((q) => {
          const answer = active.answers.find((a) => a.questionId === q.id);
          return { id: q.id, answered: Boolean(answer?.answerText?.trim()) };
        })}
      >
        {questions.map((q, i) => {
          const options = Array.isArray(q.options) ? q.options : [];
          const answer =
            active.answers.find((a) => a.questionId === q.id)?.answerText || "";
          return (
            <section
              key={q.id}
              id={"exam-question-" + q.id}
              tabIndex={-1}
              className="exam-question"
            >
              <fieldset>
                <legend>
                  <span className="exam-question-number">پرسش {i + 1}</span>
                  <bdi>{q.questionText}</bdi>
                </legend>
                {q.mediaUrl && /^https:\/\//.test(q.mediaUrl) && (
                  <a href={q.mediaUrl} rel="noreferrer" target="_blank">
                    مشاهده تصویر
                  </a>
                )}
                {q.submissionType === "PAPER_UPLOAD" && (
                  <Paper
                    url={"/api/learn/paper/" + active.id + "/" + q.id}
                    hasImage={Boolean(
                      active.answers.find((a) => a.questionId === q.id)
                        ?.uploadedFileUrl,
                    )}
                  />
                )}
                {options.length ? (
                  options.map((o, j) => {
                    const value =
                      typeof o === "string"
                        ? o
                        : String((o as { text?: string })?.text ?? j + 1);
                    return (
                      <label key={j} className="exam-option">
                        <input
                          type="radio"
                          name={q.id}
                          value={value}
                          defaultChecked={answer === value}
                        />{" "}
                        <bdi>{value}</bdi>
                      </label>
                    );
                  })
                ) : (
                  <textarea
                    aria-label="پاسخ"
                    name={q.id}
                    maxLength={8000}
                    defaultValue={answer}
                  />
                )}
              </fieldset>
            </section>
          );
        })}
      </Timer>
    </>
  );
}
