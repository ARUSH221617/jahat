import Link from "next/link";
import { BookOpen, Clock3, ShieldCheck, Swords } from "lucide-react";
import { db } from "@/lib/db";
import { eligible, student } from "./data";
import { begin } from "./exam-actions";
import BossArenaClient, {
  BossStartButton,
  type BossArenaQuestion,
} from "./boss-arena-client";
import "./boss-arena.css";

export async function BossArena({ id }: { id: string }) {
  const exam = await eligible(id);
  const { id: userId } = await student();
  const active = await db.examSubmission.findFirst({
    where: { examId: id, userId, submittedAt: null },
    include: { answers: true },
    orderBy: { startedAt: "desc" },
  });

  if (!active) {
    return (
      <div className="boss-arena">
        <section className="boss-arena-preview">
          <Link className="boss-arena-back" href="/learn/exams">
            همهٔ آزمون‌ها
          </Link>
          <div className="boss-arena-preview-head">
            <span className="boss-arena-emblem" aria-hidden="true">
              <Swords size={32} />
            </span>
            <div>
              <span className="boss-arena-kicker">میدان نبرد با غول</span>
              <h1>{exam.title}</h1>
            </div>
          </div>
          {exam.description && <p>{exam.description}</p>}
          <ul className="boss-arena-facts">
            <li>
              <BookOpen size={18} aria-hidden="true" />
              <span>
                <bdi dir="ltr">{exam._count.questions}</bdi> پرسش
              </span>
            </li>
            <li>
              <Clock3 size={18} aria-hidden="true" />
              <span>
                {exam.durationMin ? (
                  <>
                    <bdi dir="ltr">{exam.durationMin}</bdi> دقیقه
                  </>
                ) : (
                  "بدون محدودیت زمان"
                )}
              </span>
            </li>
            <li>
              <ShieldCheck size={18} aria-hidden="true" />
              <span>
                حد نصاب <bdi dir="ltr">{exam.passScore}</bdi>٪
              </span>
            </li>
          </ul>
          <p className="boss-arena-rule">
            {exam.durationMin > 0 && "با شروع نبرد زمان‌سنج فعال می‌شود. "}
            هر خروج از صفحه ثبت می‌شود. با خروج چهارم نمرهٔ آزمون صفر می‌شود.
            نمره و امتیاز نهایی فقط پس از ثبت در سرور محاسبه می‌شوند.
          </p>
          {exam._count.questions > 0 && (
            <form action={begin.bind(null, id)}>
              <BossStartButton />
            </form>
          )}
        </section>
      </div>
    );
  }

  const rawQuestions = await db.examQuestion.findMany({
    where: { examId: id },
    orderBy: { order: "asc" },
    select: {
      id: true,
      questionText: true,
      options: true,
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

  const questions: BossArenaQuestion[] = rawQuestions.map((q) => {
    const answer = active.answers.find((a) => a.questionId === q.id);
    const rawOptions = Array.isArray(q.options) ? q.options : [];
    const options = rawOptions.map((o, j) =>
      typeof o === "string"
        ? o
        : String((o as { text?: string })?.text ?? j + 1),
    );
    return {
      id: q.id,
      questionText: q.questionText,
      options,
      mediaUrl: q.mediaUrl ?? null,
      submissionType: q.submissionType ?? null,
      initialAnswer: answer?.answerText || "",
      hasPaperImage: Boolean(answer?.uploadedFileUrl),
    };
  });

  return (
    <BossArenaClient
      key={active.id}
      id={active.id}
      title={exam.title}
      remaining={remaining}
      questions={questions}
    />
  );
}
