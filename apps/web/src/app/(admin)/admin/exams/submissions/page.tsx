import { db } from "@/lib/db";
import { SubmissionsTable, SubmissionRowItem } from "./submissions-table";

export const dynamic = "force-dynamic";

export default async function AdminSubmissionsPage() {
  const [submissions, courses, exams] = await Promise.all([
    db.examSubmission.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            mobile: true,
            avatar: true,
          },
        },
        exam: {
          include: {
            course: {
              include: {
                product: {
                  select: {
                    title: true,
                    thumbnail: true,
                  },
                },
              },
            },
            questions: {
              select: {
                id: true,
                score: true,
              },
            },
          },
        },
      },
    }),
    db.course.findMany({
      include: {
        product: { select: { title: true } },
      },
      orderBy: { product: { createdAt: "desc" } },
    }),
    db.exam.findMany({
      select: { id: true, title: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const formattedSubmissions: SubmissionRowItem[] = submissions.map((sub) => {
    const maxPossibleScore = sub.exam.questions.reduce((sum, q) => sum + (q.score || 0), 0);
    return {
      id: sub.id,
      examId: sub.examId,
      examTitle: sub.exam.title,
      examType: sub.exam.type,
      courseTitle: sub.exam.course?.product?.title || "دوره بدون عنوان",
      userId: sub.userId,
      userName: sub.user?.name || "دانش‌آموز ناشناس",
      userMobile: sub.user?.mobile || "",
      userAvatar: sub.user?.avatar || null,
      assignedBoss: sub.assignedBoss || sub.exam.bossType,
      assignedDiff: sub.assignedDiff || sub.exam.difficulty,
      totalScore: sub.totalScore,
      maxPossibleScore,
      passScore: sub.exam.passScore,
      isPassed: sub.isPassed,
      bossDefeated: sub.bossDefeated,
      status: sub.status,
      submittedAt: sub.submittedAt ? sub.submittedAt.toISOString() : null,
      createdAt: sub.createdAt.toISOString(),
    };
  });

  const formattedCourses = courses.map((c) => ({
    id: c.id,
    title: c.product?.title || "دوره بدون عنوان",
  }));

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-extrabold tracking-tight text-foreground">
          میز تصحیح پاسخنامه‌ها و کارنامه آزمون
        </h1>
        <p className="text-xs text-muted-foreground">
          بررسی پاسخ‌های ارسالی، تصحیح برگه‌های دست‌نویس با بینایی ماشین و ثبت نمرات نهایی
        </p>
      </div>

      <SubmissionsTable
        initialData={formattedSubmissions}
        courses={formattedCourses}
        exams={exams}
      />
    </div>
  );
}
