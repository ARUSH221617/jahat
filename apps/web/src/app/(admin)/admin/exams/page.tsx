import { db } from "@/lib/db";
import { ExamsTable, ExamRowItem } from "./exams-table";

export const dynamic = "force-dynamic";

export default async function AdminExamsPage() {
  const [exams, courses] = await Promise.all([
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

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-extrabold tracking-tight text-foreground">
          مدیریت آزمون‌ها و باس‌بتل
        </h1>
        <p className="text-xs text-muted-foreground">
          بانک آزمون‌های دوره‌ها، کوییزهای چندگزینه‌ای، باس‌بتل‌های گیمیفیکیشن و تصحیح هوشمند برگه
        </p>
      </div>

      <ExamsTable initialData={formattedExams} courses={formattedCourses} />
    </div>
  );
}
