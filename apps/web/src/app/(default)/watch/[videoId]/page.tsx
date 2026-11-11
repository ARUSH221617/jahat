import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkUserCourseAccess } from "@/lib/enrollment";
import { redirect } from "next/navigation";
import { WatchClient } from "./watch-client";

export const dynamic = "force-dynamic";

/**
 * V1 — secure watch page (/watch/:videoId, task V1-WEB-1/2).
 *
 * Server-side: authenticates the user and verifies they actually own the
 * course that contains this lesson before rendering the secure player.
 */
export default async function WatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ videoId: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { videoId } = await params;
  const { t } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const lesson = await db.courseLesson.findUnique({
    where: { id: videoId },
    include: {
      mediaAsset: true,
      chapter: {
        include: {
          course: {
            select: {
              id: true,
              product: { select: { title: true } },
            },
          },
        },
      },
    },
  });

  if (!lesson) {
    // Fallback: video could still live in a course-less product; treat missing as 404.
    return (
      <LayoutShell>
        <div dir="rtl" className="text-center py-20 text-slate-500 font-bold">
          ویدیو یافت نشد.
        </div>
      </LayoutShell>
    );
  }

  const courseId = lesson.chapter.course.id;

  const role = (session.user as any)?.role?.toUpperCase();
  const isAdmin = role === "ADMIN";

  // Ownership: check free preview first, then admin access, direct purchase, or bundle purchase
  const hasAccess =
    lesson.isFreePreview ||
    (await checkUserCourseAccess(session.user.id, courseId, isAdmin));

  if (!hasAccess) {
    return (
      <LayoutShell>
        <Denied current={false} />
      </LayoutShell>
    );
  }

  const course = lesson.chapter.course;
  const courseTitle = course.product?.title || "درس جهت";

  return (
    <LayoutShell>
      <WatchClient
        lessonId={lesson.id}
        lessonTitle={lesson.title}
        courseTitle={courseTitle}
        userEmail={(session.user as any)?.mobile || ""}
        initialTime={t ? parseInt(t.replace(/\D/g, ""), 10) : 0}
        watermark={`${courseTitle} — ${session.user.name || session.user.mobile || "جهت"}`}
        hlsMasterUrl={lesson.mediaAsset?.hlsMasterUrl || null}
      />
    </LayoutShell>
  );
}

function LayoutShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 pt-24 pb-16 font-sans">
      <div className="container mx-auto px-4 max-w-5xl">{children}</div>
    </div>
  );
}

function Denied({ current }: { current: boolean }) {
  return (
    <div dir="rtl" className="rounded-3xl bg-white border border-slate-100 p-10 text-center">
      <h2 className="text-xl font-extrabold text-[#004e75] mb-2">
        {current ? "محدودیت نشست" : "دسترسی به این ویدیو ندارید"}
      </h2>
      <p className="text-sm text-slate-500">
        {current
          ? "حداکثر ۳ دستگاه و ۲ نشست همزمان مجاز است."
          : "برای پخش این ویدیو ابتدا باید دوره مربوطه را خریداری کنید."}
      </p>
    </div>
  );
}
