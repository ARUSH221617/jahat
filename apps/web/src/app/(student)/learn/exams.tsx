import Paper from "./paper";
import Link from "next/link";
import { db } from "@/lib/db";
import { eligible, student, courses } from "./data";
import Timer from "./timer";
import { begin } from "./exam-actions";
import { Results } from "./study";
import { BookOpen, Clock3, ShieldCheck, Swords } from "lucide-react";
import "./exam.css";
export async function Exams() {
  const ids = (await courses()).map((c) => c.id);
  const exams = await db.exam.findMany({
    where: { courseId: { in: ids }, questions: { some: {} } },
    include: { _count: { select: { questions: true } } },
  });
  return (
    <>
      <h1>آزمون‌ها</h1>
      {!exams.length ? (
        <section>
          <p>فعلاً آزمونی برای دوره‌هایت ثبت نشده است.</p>
          <Link href="/learn/roadmap">بازگشت به مسیر یادگیری</Link>
        </section>
      ) : (
        <div className="tiles">
          {exams.map((e) => (
            <article key={e.id} className="exam-card">
              {e.type === "BOSS_BATTLE" ? (
                <Swords aria-hidden="true" />
              ) : (
                <BookOpen aria-hidden="true" />
              )}
              <h2>
                <Link
                  href={
                    "/learn/exam/" +
                    (e.type === "BOSS_BATTLE" ? "boss/" : "") +
                    e.id
                  }
                >
                  {e.title}
                </Link>
              </h2>
              <small>
                {e._count.questions} پرسش ·{" "}
                {e.durationMin ? e.durationMin + " دقیقه" : "بدون محدودیت زمان"}
              </small>
            </article>
          ))}
        </div>
      )}
      <Results />
    </>
  );
}
export async function Exam({ id }: { id: string }) {
  const exam = await eligible(id),
    { id: userId } = await student();
  const active = await db.examSubmission.findFirst({
    where: { examId: id, userId, submittedAt: null },
    include: { answers: true },
    orderBy: { startedAt: "desc" },
  });
  if (!active)
    return (
      <section className="exam-preview">
        <Link href="/learn/exams">همهٔ آزمون‌ها</Link>
        <h1>{exam.title}</h1>
        <p>{exam.description}</p>
        <ul className="exam-facts">
          <li>
            <BookOpen aria-hidden="true" />
            {exam._count.questions} پرسش
          </li>
          <li>
            <Clock3 aria-hidden="true" />
            {exam.durationMin
              ? exam.durationMin + " دقیقه"
              : "بدون محدودیت زمان"}
          </li>
          <li>
            <ShieldCheck aria-hidden="true" />
            حد نصاب {exam.passScore}٪
          </li>
        </ul>
        <p>
          {exam.durationMin > 0 && "با شروع آزمون زمان‌سنج فعال می‌شود. "}
          هر خروج از صفحه ثبت می‌شود. با خروج چهارم نمرهٔ آزمون صفر می‌شود.
        </p>
        {exam._count.questions > 0 && (
          <form action={begin.bind(null, id)}>
            <button>تأیید و شروع آزمون</button>
          </form>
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
