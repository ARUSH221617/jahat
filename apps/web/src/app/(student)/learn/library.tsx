import { Rewards, aura } from "./rewards";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowDown,
  ArrowLeft,
  Bell,
  BookOpen,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ClipboardList,
  Crown,
  Diamond,
  Flame,
  Layers,
  LockKeyhole,
  Map as MapIcon,
  Play,
  Route,
  Star,
  Zap,
} from "lucide-react";
import { db } from "@/lib/db";
import { student, courses, lesson, game, owned, pathFor } from "./data";
import { read } from "./actions";
import { destination } from "./policy";
import "./world.css";

const numbers = new Intl.NumberFormat("fa-IR");
const num = (value: number) => numbers.format(value);
export const date = (d: Date) => d.toLocaleDateString("fa-IR");
const roadmapHref = (id: string) => "/learn/roadmap/" + encodeURIComponent(id);

export async function Hero({ children }: { children: React.ReactNode }) {
  const glow = await aura();
  return (
    <section className="learning-hero">
      <div className="learning-hero-content">{children}</div>
      <div className="learning-hodhod-stage">
        <Image
          src="/images/hodhod-pointing.svg"
          alt="هدهد"
          width={283}
          height={283}
          style={glow ? { filter: `drop-shadow(0 0 16px ${glow})` } : undefined}
          preload
        />
      </div>
    </section>
  );
}

export async function Hud() {
  const g = await game().catch(() => null);
  if (!g)
    return (
      <Link className="learning-hud-retry" href="/learn/gamification">
        مشاهده وضعیت پاداش‌ها در جهت‌یار{" "}
        <ArrowLeft aria-hidden="true" size={16} />
      </Link>
    );

  return (
    <Link className="learning-hud" href="/learn/gamification">
      <span className="learning-hud-item">
        <span
          className="learning-hud-icon"
          data-stat={g.totalXp > 0 ? "xp" : undefined}
        >
          <Zap aria-hidden="true" size={19} />
        </span>
        <span>
          <small>سطح {num(g.currentLevel)}</small>
          <strong>{num(g.totalXp)} تجربه</strong>
        </span>
      </span>
      <span className="learning-hud-item">
        <span className="learning-hud-icon" data-stat="gems">
          <Diamond aria-hidden="true" size={18} />
        </span>
        <span>
          <small>موجودی</small>
          <strong>{num(g.gems)} الماس</strong>
        </span>
      </span>
      <span className="learning-hud-item">
        <span className="learning-hud-icon" data-stat="streak">
          <Flame aria-hidden="true" size={19} />
        </span>
        <span>
          <small>تداوم یادگیری</small>
          <strong>{num(g.streakDays)} روز</strong>
        </span>
      </span>
    </Link>
  );
}

export async function Library({ home = false }: { home?: boolean }) {
  const [list, { id: userId, name }] = await Promise.all([
    courses(),
    student(),
  ]);
  const ids = list.map((c) => c.id);
  const enrolledLesson = { chapter: { courseId: { in: ids } } };
  const lessonProgress = { userId, lesson: enrolledLesson };
  const [chapters, done, last, due] = await Promise.all([
    db.courseChapter.findMany({
      where: { courseId: { in: ids } },
      select: { courseId: true, _count: { select: { lessons: true } } },
    }),
    db.lessonProgress.findMany({
      where: { ...lessonProgress, completed: true },
      select: {
        lesson: { select: { chapter: { select: { courseId: true } } } },
      },
    }),
    home
      ? db.lessonProgress.findFirst({
          where: { ...lessonProgress, completed: false, progress: { gt: 0 } },
          orderBy: { lastWatchedAt: "desc" },
          select: {
            lessonId: true,
            progress: true,
            lesson: {
              select: { title: true, chapter: { select: { courseId: true } } },
            },
          },
        })
      : null,
    home
      ? db.reviewCard.count({ where: { userId, dueAt: { lte: new Date() } } })
      : 0,
  ]);
  const current =
    last && list.find((c) => c.id === last.lesson.chapter.courseId);
  const totals = new Map<string, number>();
  const completed = new Map<string, number>();
  for (const chapter of chapters)
    totals.set(
      chapter.courseId,
      (totals.get(chapter.courseId) ?? 0) + chapter._count.lessons,
    );
  for (const record of done) {
    const { courseId } = record.lesson.chapter;
    completed.set(courseId, (completed.get(courseId) ?? 0) + 1);
  }

  return (
    <div className="learning-world-page">
      {home ? (
        <>
          <Hero>
            <h1>
              {name ? (
                <>
                  سلام <bdi>{name}</bdi>!
                </>
              ) : (
                "سلام، خوش اومدی!"
              )}
            </h1>
            {last && current ? (
              <>
                <p className="learning-hero-lead">{last.lesson.title}</p>
                <p className="learning-hero-meta">
                  {current.product.title} · {num(last.progress)}٪ تماشا شده
                </p>
                <Link
                  className="learning-hero-action"
                  href={lesson(
                    current.product.slug || current.id,
                    last.lessonId,
                  )}
                >
                  <Play aria-hidden="true" size={17} /> ادامه درس
                </Link>
              </>
            ) : (
              <>
                <p className="learning-hero-lead">
                  {list.length
                    ? "قدم بعدی را از نقشهٔ دوره‌ات پیدا کن."
                    : "برای شروع، دوره‌های مناسب خودت را ببین."}
                </p>
                <Link
                  className="learning-hero-action"
                  href={list.length ? "/learn/roadmap" : "/courses"}
                >
                  {list.length ? "رفتن به نقشه راه" : "دیدن دوره‌ها"}{" "}
                  <ArrowLeft aria-hidden="true" size={18} />
                </Link>
              </>
            )}
          </Hero>
          <Hud />
        </>
      ) : (
        <div className="learning-page-heading">
          <span className="learning-heading-icon">
            <MapIcon aria-hidden="true" size={23} />
          </span>
          <div>
            <h1>نقشه راه</h1>
            <p>برای دیدن گام‌ها و پیشرفت، یک دوره را انتخاب کن.</p>
          </div>
        </div>
      )}

      <div className="learning-section-heading">
        <h2>دوره‌های من</h2>
        {home && list.length > 0 && (
          <Link href="/learn/roadmap">
            نقشهٔ دوره‌ها <ArrowLeft aria-hidden="true" size={16} />
          </Link>
        )}
      </div>
      {list.length ? (
        <div className="learning-course-grid">
          {list.map((c) => {
            const total = totals.get(c.id) ?? 0;
            const count = completed.get(c.id) ?? 0;
            return (
              <article className="learning-course" key={c.id}>
                <div className="learning-course-title">
                  <span className="learning-heading-icon">
                    <BookOpen aria-hidden="true" size={20} />
                  </span>
                  <h3>{c.product.title}</h3>
                </div>
                {total > 0 ? (
                  <div>
                    <p>
                      {num(count)} از {num(total)} درس کامل شده
                    </p>
                    <progress
                      aria-label={`پیشرفت در ${c.product.title}`}
                      max={total}
                      value={count}
                    />
                  </div>
                ) : (
                  <p>هنوز درسی در این دوره منتشر نشده.</p>
                )}
                <div className="learning-course-actions">
                  <Link className="cta" href={roadmapHref(c.id)}>
                    ورود به نقشه <ArrowLeft aria-hidden="true" size={16} />
                  </Link>
                  <Link href={lesson(c.product.slug || c.id)}>
                    فهرست درس‌ها
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="learning-empty">
          <span className="learning-heading-icon">
            <MapIcon aria-hidden="true" size={24} />
          </span>
          <div>
            <h3>هنوز دوره‌ای نداری</h3>
            <p>وقتی در دوره‌ای ثبت‌نام کنی، مسیرش اینجا نمایش داده می‌شود.</p>
          </div>
          <Link href="/courses">
            دیدن دوره‌ها <ArrowLeft aria-hidden="true" size={16} />
          </Link>
        </section>
      )}

      {home && (
        <>
          <div className="learning-tools">
            <Link href="/learn/review">
              <span className="learning-heading-icon">
                <Layers aria-hidden="true" size={21} />
              </span>
              <span>
                <strong>مرور لایتنر</strong>
                <small>
                  {due
                    ? `${num(due)} کارت آمادهٔ مرور`
                    : "کارتی برای مرور نداری"}
                </small>
              </span>
            </Link>
            <Link href="/learn/exams">
              <span className="learning-heading-icon">
                <ClipboardList aria-hidden="true" size={21} />
              </span>
              <span>
                <strong>آزمون‌ها</strong>
                <small>آزمون‌ها و نتایج</small>
              </span>
            </Link>
            <Link href="/learn/reports">
              <span className="learning-heading-icon">
                <ChartNoAxesCombined aria-hidden="true" size={21} />
              </span>
              <span>
                <strong>گزارش یادگیری</strong>
                <small>درس‌ها و پیشرفت</small>
              </span>
            </Link>
          </div>
          <div className="learning-home-side">
            <Rewards home />
            <Alerts short />
          </div>
        </>
      )}
    </div>
  );
}

const states: Record<string, string> = {
  LOCKED: "قفل",
  COMPLETED: "کامل شده",
  AVAILABLE: "آماده شروع",
  IN_PROGRESS: "در حال یادگیری",
  FAILED: "نیاز به تمرین",
};

const activities: Record<string, string> = {
  VIDEO_LESSON: "درس ویدیویی",
  READING_LESSON: "مطالعه",
  MINI_EXAM: "آزمون کوتاه",
  BOSS_BATTLE: "نبرد با غول",
  FINAL_EXAM: "آزمون پایانی",
  CONSULTATION: "مشاوره",
  TASK: "تمرین",
};

type RoadNode = NonNullable<
  Awaited<ReturnType<typeof pathFor>>
>["nodes"][number] & {
  chapter?: { id?: string; title: string };
  requiredNodeId?: string | null;
  unlockType?:
    | "PREVIOUS_COMPLETED"
    | "MIN_SCORE"
    | "STARS_COUNT"
    | "MANUAL_BY_ADMIN";
};

function lockHint(node: RoadNode, previous: RoadNode | undefined) {
  if (node.unlockType === "MANUAL_BY_ADMIN")
    return "مربی باید این گام را باز کند.";
  if (node.unlockType === "MIN_SCORE" && node.unlockScore != null)
    return `برای باز شدن این گام، در ${previous ? `«${previous.title}»` : "گام پیش‌نیاز"} دست‌کم ${num(node.unlockScore)}٪ بگیر.`;
  if (node.unlockType === "STARS_COUNT" && node.unlockScore != null)
    return `برای باز شدن این گام، از ${previous ? `«${previous.title}»` : "گام پیش‌نیاز"} دست‌کم ${num(node.unlockScore)} ستاره بگیر.`;
  return previous
    ? `ابتدا «${previous.title}» را کامل کن.`
    : "پیش‌نیازهای گام را کامل کن.";
}

export async function Road({ id }: { id: string }) {
  const [list, c, map] = await Promise.all([courses(), owned(id), pathFor(id)]);
  const slug = c.product.slug || id;
  const nodes: RoadNode[] = map?.nodes ?? [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const active =
    nodes.find((n) => n.state?.status === "IN_PROGRESS") ??
    nodes.find((n) => n.state?.status === "AVAILABLE");
  const completed = nodes.filter((n) => n.state?.status === "COMPLETED").length;
  return (
    <div className="learning-world-page">
      <nav className="learning-course-switcher" aria-label="تغییر دوره">
        <Link href="/learn/roadmap">
          <MapIcon aria-hidden="true" size={17} /> همه دوره‌ها
        </Link>
        {list.map((course) => (
          <Link
            key={course.id}
            href={roadmapHref(course.id)}
            aria-current={course.id === id ? "page" : undefined}
          >
            {course.product.title}
          </Link>
        ))}
      </nav>
      <div className="learning-road-heading">
        <div className="learning-page-heading">
          <span className="learning-heading-icon">
            <Route aria-hidden="true" size={26} />
          </span>
          <div>
            {map?.title && map.title !== c.product.title && (
              <p>{c.product.title}</p>
            )}
            <h1>{map?.title || c.product.title}</h1>
          </div>
        </div>
        {nodes.length > 0 && (
          <div className="learning-road-progress">
            <p>
              {num(completed)} از {num(nodes.length)} گام کامل شده
            </p>
            <progress
              aria-label="پیشرفت نقشه راه"
              max={nodes.length}
              value={completed}
            />
          </div>
        )}
      </div>
      {nodes.length ? (
        <>
          {active && (
            <a
              className="learning-road-jump"
              href={`#${encodeURIComponent(active.id)}`}
            >
              رفتن به گام بعدی <ArrowDown aria-hidden="true" size={16} />
            </a>
          )}
          <ol aria-label="گام‌های مسیر" className="learning-road-steps">
            {nodes.map((node, index) => {
              const previous = nodes[index - 1];
              const status = node.state?.status;
              const boss = node.type === "BOSS_BATTLE";
              const canOpen =
                status === "AVAILABLE" ||
                status === "IN_PROGRESS" ||
                status === "FAILED" ||
                status === "COMPLETED";
              const isActive = node.id === active?.id;
              const Icon =
                status === "LOCKED"
                  ? LockKeyhole
                  : status === "COMPLETED"
                    ? Check
                    : boss
                      ? Crown
                      : node.lessonId
                        ? Play
                        : node.examId
                          ? ClipboardList
                          : BookOpen;
              const target = node.examId
                ? "/learn/exam/" +
                  (boss ? "boss/" : "") +
                  encodeURIComponent(node.examId)
                : node.lessonId
                  ? lesson(slug, node.lessonId)
                  : null;
              const prerequisite = node.requiredNodeId
                ? byId.get(node.requiredNodeId)
                : previous;
              const newChapter =
                !previous ||
                (node.chapter?.id || node.chapter?.title) !==
                  (previous.chapter?.id || previous.chapter?.title);

              return (
                <li
                  key={node.id}
                  id={node.id}
                  className="learning-road-step"
                  data-state={status}
                  data-boss={boss || undefined}
                  aria-current={isActive ? "step" : undefined}
                >
                  {newChapter && node.chapter && (
                    <h2 className="learning-chapter-label">
                      {node.chapter.title}
                    </h2>
                  )}
                  <div className="learning-road-stop">
                    <div className="learning-road-rail" aria-hidden="true">
                      <span className="learning-road-marker">
                        <Icon size={23} />
                      </span>
                    </div>
                    <details className="learning-road-node" open={isActive}>
                      <summary>
                        <span className="learning-road-node-label">
                          <span>{node.title}</span>
                          <small>
                            {activities[node.type] || "فعالیت"} ·{" "}
                            {status && states[status]
                              ? states[status]
                              : "وضعیت در دسترس نیست"}
                          </small>
                        </span>
                        {status === "COMPLETED" && !!node.state?.stars && (
                          <span className="learning-earned-stars">
                            <Star
                              aria-hidden="true"
                              size={15}
                              fill="currentColor"
                            />
                            {num(node.state.stars)} ستاره
                          </span>
                        )}
                        <ChevronDown
                          className="learning-road-chevron"
                          aria-hidden="true"
                          size={17}
                        />
                      </summary>
                      <div className="learning-road-details">
                        {node.description && <p>{node.description}</p>}
                        {status === "LOCKED" && (
                          <p>{lockHint(node, prerequisite)}</p>
                        )}
                        {status !== "COMPLETED" && node.xpReward > 0 && (
                          <p>پاداش تکمیل گام: {num(node.xpReward)} تجربه</p>
                        )}
                        {canOpen &&
                          (target ? (
                            <Link className="cta" href={target}>
                              {node.examId
                                ? "ورود به آزمون"
                                : status === "IN_PROGRESS"
                                  ? "ادامه درس"
                                  : "مشاهده درس"}
                              <ArrowLeft aria-hidden="true" size={16} />
                            </Link>
                          ) : (
                            <Link href="/learn/chat">
                              پیگیری با مربی{" "}
                              <ArrowLeft aria-hidden="true" size={16} />
                            </Link>
                          ))}
                      </div>
                    </details>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <section className="learning-empty">
          <span className="learning-heading-icon">
            <MapIcon aria-hidden="true" size={24} />
          </span>
          <div>
            <h2>نقشهٔ این دوره هنوز منتشر نشده</h2>
            <p>درس‌های دوره را از فهرست درس‌ها باز کن.</p>
          </div>
          <Link href={lesson(slug)}>
            مشاهده درس‌ها <ArrowLeft aria-hidden="true" size={16} />
          </Link>
        </section>
      )}
    </div>
  );
}

export async function Alerts({ short = false }: { short?: boolean }) {
  const { id: userId } = await student();
  const list = await db.notification.findMany({
    where: { userId, ...(short ? { read: false } : {}) },
    orderBy: { createdAt: "desc" },
    take: short ? 3 : 100,
  });
  const Heading = short ? "h2" : "h1";
  return (
    <section
      className="learning-alerts"
      aria-labelledby="learning-alerts-title"
    >
      <div className="learning-alert-heading">
        <span className="learning-heading-icon">
          <Bell aria-hidden="true" size={20} />
        </span>
        <Heading id="learning-alerts-title">اعلان‌ها</Heading>
        {short && (
          <Link href="/learn/notifications">
            همه اعلان‌ها <ArrowLeft aria-hidden="true" size={15} />
          </Link>
        )}
      </div>
      {!list.length && <p>اعلان تازه‌ای نداری.</p>}
      {list.length > 0 && (
        <ul className="learning-alert-list">
          {list.map((n) => {
            const href = destination(n.url);
            const Title = short ? "h3" : "h2";
            return (
              <li key={n.id}>
                <small>
                  {date(n.createdAt)} · {n.read ? "خوانده شده" : "جدید"}
                </small>
                <Title>{n.title}</Title>
                <p>{n.body}</p>
                <div className="row">
                  {href && (
                    <Link href={href}>
                      مشاهده <ArrowLeft aria-hidden="true" size={15} />
                    </Link>
                  )}
                  {!n.read && (
                    <form action={read.bind(null, n.id)}>
                      <button>خواندم</button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
