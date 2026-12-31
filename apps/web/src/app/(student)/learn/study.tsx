import {
  ArrowLeft,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  Layers3,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { student, courses, lesson } from "./data";
import { addCard, recall } from "./actions";
import { Remediation } from "./remediation";
import "./study.css";
import "./exam.css";

const numbers = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });
const dates = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  dateStyle: "medium",
  timeZone: "Asia/Tehran",
});
const number = (value: number) => numbers.format(value);
const date = (value: Date) => dates.format(value);
const percent = (value: number) => `${number(value)}٪`;

function answerLabel(value: string, options: unknown) {
  if (!Array.isArray(options)) return value;
  const match = options.find(
    (option) =>
      option && typeof option === "object" && String(option.id) === value,
  );
  return typeof match?.text === "string" ? match.text : value;
}

async function relatedLessons(
  userId: string,
  examId: string,
  courseId: string,
) {
  const scope = { courseId, isPublished: true };
  const examNodes = await db.roadmapNode.findMany({
    where: { examId, roadmap: scope },
    select: { chapterId: true },
  });
  const chapters = examNodes.flatMap((node) =>
    node.chapterId ? [node.chapterId] : [],
  );
  if (!chapters.length) return [];

  const nodes = await db.roadmapNode.findMany({
    where: {
      roadmap: scope,
      lesson: { chapterId: { in: chapters }, chapter: { courseId } },
      userProgress: { some: { userId, status: { not: "LOCKED" } } },
    },
    select: { lesson: { select: { id: true, title: true } } },
    orderBy: { order: "asc" },
    take: 5,
  });
  return [
    ...new Map(
      nodes.flatMap((node) =>
        node.lesson ? [[node.lesson.id, node.lesson] as const] : [],
      ),
    ).values(),
  ];
}

function StudyHeading({
  title,
  icon: Icon,
  action,
}: {
  title: string;
  icon: typeof BookOpen;
  action?: { href: string; label: string };
}) {
  return (
    <div className="study-heading">
      <div className="study-heading-title">
        <span className="study-heading-icon">
          <Icon aria-hidden="true" size={24} />
        </span>
        <h1>{title}</h1>
      </div>
      {action && (
        <Link href={action.href}>
          {action.label}
          <ArrowLeft aria-hidden="true" size={16} />
        </Link>
      )}
    </div>
  );
}

export async function Review() {
  const { id: userId } = await student();
  const now = new Date();
  const [card, dueCount, history] = await Promise.all([
    db.reviewCard.findFirst({ where: { userId }, orderBy: { dueAt: "asc" } }),
    db.reviewCard.count({ where: { userId, dueAt: { lte: now } } }),
    db.recall.findMany({
      where: { card: { userId } },
      include: { card: true },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);
  return (
    <div className="study-workspace">
      <StudyHeading
        title="مرور لایتنر"
        icon={Layers3}
        action={{ href: "/learn/remedial", label: "اشتباهات آزمون" }}
      />
      <div className="study-grid">
        <section className="study-review-card" aria-labelledby="review-queue">
          <div className="study-section-heading">
            <h2 id="review-queue">نوبت مرور</h2>
            <span className="study-chip">{number(dueCount)} کارت آماده</span>
          </div>
          {card && card.dueAt <= now ? (
            <div className="study-review-body" key={card.id}>
              <p className="study-muted">
                خانهٔ {number(card.box + 1)} از {number(6)}
              </p>
              <h3 dir="auto">{card.front}</h3>
              <details className="study-answer">
                <summary>نمایش پاسخ</summary>
                <p dir="auto">{card.back}</p>
                <form
                  className="row"
                  action={recall.bind(null, card.id, card.revision)}
                >
                  <button name="result" value="yes">
                    یادم بود
                  </button>
                  <button className="study-quiet" name="result" value="no">
                    مرور دوباره
                  </button>
                </form>
              </details>
            </div>
          ) : (
            <div className="study-empty">
              <RotateCcw aria-hidden="true" size={24} />
              <p>
                {card
                  ? `مرور بعدی در ${date(card.dueAt)}`
                  : "هنوز کارتی برای مرور نداری."}
              </p>
              {!card && (
                <Link href="/learn/remedial">افزودن از اشتباهات آزمون</Link>
              )}
            </div>
          )}
        </section>
        <section aria-labelledby="new-card">
          <h2 id="new-card">کارت تازه</h2>
          <form action={addCard}>
            <label>
              پرسش
              <textarea
                name="front"
                dir="auto"
                required
                rows={3}
                maxLength={1000}
              />
            </label>
            <label>
              پاسخ
              <textarea
                name="back"
                dir="auto"
                required
                rows={3}
                maxLength={1000}
              />
            </label>
            <button>ساخت کارت</button>
          </form>
        </section>
      </div>
      <section aria-labelledby="review-history">
        <h2 id="review-history">تاریخچه مرور</h2>
        {history.length ? (
          <ul className="study-records">
            {history.map((record) => (
              <li key={record.id}>
                <div>
                  <strong dir="auto">{record.card.front}</strong>
                  <p className="study-muted">{date(record.createdAt)}</p>
                </div>
                <span
                  className="study-chip"
                  data-outcome={record.remembered ? "pass" : "practice"}
                >
                  {record.remembered ? "یادآوری موفق" : "نیاز به مرور"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="study-muted">
            نتیجهٔ اولین مرور اینجا نمایش داده می‌شود.
          </p>
        )}
      </section>
    </div>
  );
}

export async function Results({
  id,
  mistakes = false,
}: {
  id?: string;
  mistakes?: boolean;
}) {
  const { id: userId } = await student();
  const list = await db.examSubmission.findMany({
    where: { userId, id, submittedAt: { not: null } },
    include: {
      exam: { select: { title: true, courseId: true } },
    },
    orderBy: { submittedAt: "desc" },
  });
  if (id && !list.length) notFound();
  const ownedCourse = id
    ? (await courses()).find((course) => course.id === list[0].exam.courseId)
    : undefined;
  const finalized = id && ownedCourse && list[0].status !== "PENDING_REVIEW";
  const [answers, chapterLessons] = await Promise.all([
    finalized
      ? db.questionAnswer.findMany({
          where: {
            submissionId: id,
            ...(mistakes ? { isCorrect: false } : {}),
          },
          orderBy: { question: { order: "asc" } },
          include: { question: true },
        })
      : [],
    finalized && mistakes
      ? relatedLessons(userId, list[0].examId, ownedCourse.id)
      : [],
  ]);
  const questionIds = answers
    .filter((answer) => answer.isCorrect === false)
    .map((answer) => answer.questionId);
  const saved = new Set(
    questionIds.length
      ? (
          await db.reviewCard.findMany({
            where: { userId, questionId: { in: questionIds } },
            select: { questionId: true },
          })
        ).map(({ questionId }) => questionId)
      : [],
  );
  return (
    <div className="study-workspace">
      <StudyHeading
        title={mistakes ? "رفع اشکال" : "نتایج آزمون"}
        icon={ClipboardList}
        action={{ href: "/learn/exams", label: "فهرست آزمون‌ها" }}
      />
      {!list.length && (
        <section className="study-empty">
          <ClipboardList aria-hidden="true" size={24} />
          <p>هنوز آزمونی ثبت نشده.</p>
          <Link href="/learn/exams">مشاهده آزمون‌ها</Link>
        </section>
      )}
      {list.map((submission) => {
        const pending = submission.status === "PENDING_REVIEW";
        const penalty = Boolean(submission.exitPenaltyApplied);
        const hasAnswer = (answer: (typeof answers)[number]) =>
          Boolean(
            answer.selectedOption?.trim() ||
              answer.answerText?.trim() ||
              answer.uploadedFileUrl?.trim(),
          );
        const correctCount = answers.filter(
          (answer) => hasAnswer(answer) && answer.isCorrect === true,
        ).length;
        const wrongCount = answers.filter(
          (answer) => hasAnswer(answer) && answer.isCorrect === false,
        ).length;
        const unansweredCount = answers.filter(
          (answer) => !hasAnswer(answer),
        ).length;
        return (
          <section key={submission.id} className="study-result">
            <div className="study-section-heading">
              <div>
                <h2>{submission.exam.title}</h2>
                {submission.submittedAt && (
                  <p className="study-muted">{date(submission.submittedAt)}</p>
                )}
              </div>
              <span
                className="study-chip"
                data-outcome={
                  penalty
                    ? "penalty"
                    : pending
                      ? "pending"
                      : submission.isPassed
                        ? "pass"
                        : "practice"
                }
              >
                {penalty
                  ? "صفر به دلیل خروج"
                  : pending
                    ? "در انتظار تصحیح"
                    : submission.isPassed
                      ? "قبول"
                      : "نیاز به تمرین"}
              </span>
            </div>
            {penalty && (
              <p className="study-penalty-banner" role="alert">
                به دلیل بیش از ۳ بار خروج از صفحهٔ آزمون، نمرهٔ این آزمون صفر ثبت شده است.
              </p>
            )}
            {!pending && (
              <p className="study-score">
                <strong>{percent(submission.totalScore)}</strong> نمرهٔ ثبت‌شده
              </p>
            )}
            {Boolean(finalized && !mistakes && answers.length > 0) && (
              <ul className="study-breakdown" aria-label="خلاصه پاسخ‌ها">
                <li data-kind="correct">
                  <span>پاسخ درست</span>
                  <strong>{number(correctCount)}</strong>
                </li>
                <li data-kind="wrong">
                  <span>پاسخ نادرست</span>
                  <strong>{number(wrongCount)}</strong>
                </li>
                <li data-kind="unanswered">
                  <span>بدون پاسخ</span>
                  <strong>{number(unansweredCount)}</strong>
                </li>
              </ul>
            )}
            {submission.feedback && <p dir="auto">{submission.feedback}</p>}
            {!id ? (
              <Link
                href={`${mistakes ? "/learn/remedial" : "/learn/exam/result"}/${submission.id}`}
              >
                {mistakes ? "مرور پاسخ‌ها" : "جزئیات پاسخ‌ها"}
                <ArrowLeft aria-hidden="true" size={16} />
              </Link>
            ) : !pending && ownedCourse ? (
              <>
                {!answers.length && (
                  <p>
                    {mistakes
                      ? "پاسخ اشتباهی برای مرور ثبت نشده است."
                      : "در این تلاش پاسخی برای مرور ثبت نشده است."}
                  </p>
                )}
                {mistakes &&
                  !submission.exitPenaltyApplied &&
                  answers.length > 0 && (
                    <Remediation submissionId={submission.id} />
                  )}
                {chapterLessons.length > 0 && (
                  <div>
                    <h3>درس‌های فصل این آزمون</h3>
                    <ul className="study-records">
                      {chapterLessons.map((item) => (
                        <li key={item.id}>
                          <Link
                            href={lesson(
                              ownedCourse.product.slug || ownedCourse.id,
                              item.id,
                            )}
                          >
                            {item.title}
                            <ArrowLeft aria-hidden="true" size={16} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <ul className="study-answers">
                  {answers.map((answer) => (
                    <li key={answer.id}>
                      <div className="study-section-heading">
                        <h3 dir="auto">{answer.question.questionText}</h3>
                        <span className="study-chip">
                          {number(answer.scoreAwarded)} از{" "}
                          {number(answer.question.score)} امتیاز
                        </span>
                      </div>
                      <dl>
                        <dt>پاسخ تو</dt>
                        <dd dir="auto">
                          {answer.selectedOption
                            ? answerLabel(
                                answer.selectedOption,
                                answer.question.options,
                              )
                            : answer.answerText || "بدون پاسخ متنی"}
                        </dd>
                        {answer.isCorrect === false &&
                          answer.question.correctAnswer && (
                            <>
                              <dt>پاسخ درست</dt>
                              <dd dir="auto">
                                {answerLabel(
                                  answer.question.correctAnswer,
                                  answer.question.options,
                                )}
                              </dd>
                            </>
                          )}
                        {answer.instructorNote && (
                          <>
                            <dt>بازخورد مدرس</dt>
                            <dd dir="auto">{answer.instructorNote}</dd>
                          </>
                        )}
                      </dl>
                      {answer.isCorrect === false &&
                        (answer.instructorNote ||
                          answer.question.correctAnswer) &&
                        (saved.has(answer.questionId) ? (
                          <Link href="/learn/review">مرور کارت</Link>
                        ) : (
                          <form action={addCard}>
                            <button
                              className="study-quiet"
                              name="answer"
                              value={answer.id}
                            >
                              افزودن به لایتنر
                            </button>
                          </form>
                        ))}
                    </li>
                  ))}
                </ul>
                <div className="row">
                  {!mistakes &&
                    answers.some((answer) => answer.isCorrect === false) && (
                      <Link href={`/learn/remedial/${submission.id}`}>
                        رفع اشکال این آزمون
                      </Link>
                    )}
                  <Link href={`/learn/roadmap/${submission.exam.courseId}`}>
                    بازگشت به نقشه
                  </Link>
                </div>
              </>
            ) : (
              !pending && <p>برای دیدن پاسخ‌ها، دسترسی به این دوره لازم است.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

export async function Reports({
  filter,
}: {
  filter: Record<string, string | string[] | undefined>;
}) {
  const [{ id: userId }, list] = await Promise.all([student(), courses()]);
  const byId = new Map(list.map((course) => [course.id, course]));
  const course =
    typeof filter.course === "string" && byId.has(filter.course)
      ? filter.course
      : "";
  const period = filter.days === "7" || filter.days === "30" ? filter.days : "";
  const since = period
    ? new Date(Date.now() - Number(period) * 86_400_000)
    : undefined;
  const ids = course ? [course] : [...byId.keys()];
  const [records, tests] = await Promise.all([
    db.lessonProgress.findMany({
      where: {
        userId,
        lastWatchedAt: { gte: since },
        lesson: { chapter: { courseId: { in: ids } } },
      },
      select: {
        id: true,
        lessonId: true,
        completed: true,
        progress: true,
        lastWatchedAt: true,
        lesson: {
          select: { title: true, chapter: { select: { courseId: true } } },
        },
      },
      orderBy: { lastWatchedAt: "desc" },
    }),
    db.examSubmission.findMany({
      where: {
        userId,
        submittedAt: { not: null, gte: since },
        exam: { courseId: { in: ids } },
      },
      select: {
        id: true,
        submittedAt: true,
        totalScore: true,
        status: true,
        exam: { select: { title: true } },
      },
      orderBy: { submittedAt: "desc" },
    }),
  ]);
  const graded = tests.filter((test) => test.status !== "PENDING_REVIEW");
  const average = graded.length
    ? graded.reduce((sum, test) => sum + test.totalScore, 0) / graded.length
    : null;
  return (
    <div className="study-workspace">
      <StudyHeading title="گزارش یادگیری" icon={ChartNoAxesColumnIncreasing} />
      <section aria-label="فیلتر گزارش">
        <form className="study-filter">
          <label>
            دوره
            <select name="course" defaultValue={course}>
              <option value="">همه دوره‌ها</option>
              {list.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.product.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            بازه
            <select name="days" defaultValue={period}>
              <option value="">همه زمان‌ها</option>
              <option value="7">هفت روز اخیر</option>
              <option value="30">سی روز اخیر</option>
            </select>
          </label>
          <button>نمایش گزارش</button>
        </form>
      </section>
      <dl className="study-kpis">
        <div>
          <dt>درس‌های تکمیل‌شده</dt>
          <dd>{number(records.filter((record) => record.completed).length)}</dd>
        </div>
        <div>
          <dt>آزمون‌های ثبت‌شده</dt>
          <dd>{number(tests.length)}</dd>
        </div>
        <div>
          <dt>میانگین نمرهٔ آزمون‌های تصحیح‌شده</dt>
          <dd>{average === null ? "—" : percent(average)}</dd>
        </div>
      </dl>
      {!records.length && !tests.length ? (
        <section className="study-empty">
          <BookOpen aria-hidden="true" size={24} />
          <p>در این بازه فعالیتی ثبت نشده است.</p>
          <Link href="/learn/roadmap">رفتن به نقشه راه</Link>
        </section>
      ) : (
        <div className="study-grid study-report-grid">
          <section aria-labelledby="report-lessons">
            <h2 id="report-lessons">درس‌ها</h2>
            {!records.length && (
              <p className="study-muted">در این بازه درسی ثبت نشده است.</p>
            )}
            <ul className="study-records">
              {records.map((record) => {
                const item = byId.get(record.lesson.chapter.courseId)!;
                return (
                  <li key={record.id}>
                    <Link
                      className="study-record-link"
                      href={lesson(
                        item.product.slug || item.id,
                        record.lessonId,
                      )}
                    >
                      <span>
                        <strong>{record.lesson.title}</strong>
                        <span className="study-record-date">
                          {date(record.lastWatchedAt)}
                        </span>
                      </span>
                      <span className="study-chip">
                        {record.completed
                          ? "کامل شده"
                          : percent(record.progress)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
          <section aria-labelledby="report-exams">
            <h2 id="report-exams">آزمون‌ها</h2>
            {!tests.length && (
              <p className="study-muted">در این بازه آزمونی ثبت نشده است.</p>
            )}
            <ul className="study-records">
              {tests.map((test) => (
                <li key={test.id} className="study-test-record">
                  <Link
                    className="study-record-link"
                    href={`/learn/exam/result/${test.id}`}
                  >
                    <span>
                      <strong>{test.exam.title}</strong>
                      {test.submittedAt && (
                        <span className="study-record-date">
                          {date(test.submittedAt)}
                        </span>
                      )}
                    </span>
                    <span className="study-chip">
                      {test.status === "PENDING_REVIEW"
                        ? "در حال تصحیح"
                        : percent(test.totalScore)}
                    </span>
                  </Link>
                  {test.status !== "PENDING_REVIEW" && (
                    <progress
                      aria-hidden="true"
                      max={100}
                      value={Math.max(0, Math.min(100, test.totalScore))}
                    />
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
