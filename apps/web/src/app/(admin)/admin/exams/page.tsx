import { db } from "@/lib/db";
import { ExamsTable, ExamRowItem, ExamStats } from "./exams-table";

export const dynamic = "force-dynamic";

export default async function AdminExamsPage() {
  const [exams, courses, pendingSubmissionsCount, totalSubmissionsCount] = await Promise.all([
    db.exam.findMany({
      orderBy: { createdAt: "desc" },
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
        _count: {
          select: {
            questions: true,
            submissions: true,
          },
        },
      },
    }),
    db.course.findMany({
      include: {
        product: {
          select: {
            title: true,
          },
        },
      },
      orderBy: {
        product: {
          createdAt: "desc",
        },
      },
    }),
    db.examSubmission.count({
      where: { status: "PENDING_REVIEW" },
    }).catch(() => 0),
    db.examSubmission.count().catch(() => 0),
  ]);

  const formattedExams: ExamRowItem[] = exams.map((exam) => ({
    id: exam.id,
    courseId: exam.courseId,
    courseTitle: exam.course?.product?.title || "دوره بدون عنوان",
    courseThumbnail: exam.course?.product?.thumbnail || null,
    title: exam.title,
    description: exam.description,
    type: exam.type,
    difficulty: exam.difficulty,
    isRandomDiff: exam.isRandomDiff,
    bossType: exam.bossType,
    isRandomBoss: exam.isRandomBoss,
    durationMin: exam.durationMin,
    passScore: exam.passScore,
    xpReward: exam.xpReward,
    questionsCount: exam._count.questions,
    submissionsCount: exam._count.submissions,
    createdAt: exam.createdAt.toISOString(),
  }));

  const formattedCourses = courses.map((c) => ({
    id: c.id,
    title: c.product?.title || "دوره بدون عنوان",
  }));

  const totalQuestions = exams.reduce((sum, e) => sum + e._count.questions, 0);
  const bossBattlesCount = exams.filter(
    (e) => e.type === "BOSS_BATTLE" || e.bossType || e.isRandomBoss
  ).length;
  const activeCoursesWithExams = new Set(exams.map((e) => e.courseId)).size;

  const stats: ExamStats = {
    totalExams: exams.length,
    bossBattlesCount,
    totalQuestions,
    totalSubmissions: totalSubmissionsCount,
    pendingSubmissions: pendingSubmissionsCount,
    activeCoursesCount: activeCoursesWithExams,
    totalCourses: courses.length,
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-8 font-sans text-right" dir="rtl">
      <ExamsTable
        initialData={formattedExams}
        courses={formattedCourses}
        stats={stats}
      />
    </div>
  );
}
