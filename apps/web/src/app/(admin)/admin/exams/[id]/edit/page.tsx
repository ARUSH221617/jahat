import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ExamForm } from "../../components/ExamForm";
import { loadExamCourses } from "../../load-courses";

export const dynamic = "force-dynamic";

interface EditExamPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function EditExamPage({ params }: EditExamPageProps) {
  const { id } = await params;

  const [exam, courses] = await Promise.all([
    db.exam.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { order: "asc" },
        },
      },
    }),
    loadExamCourses(),
  ]);

  if (!exam) {
    notFound();
  }

  return (
    <ExamForm
      initialData={{
        id: exam.id,
        courseId: exam.courseId,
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
        questions: exam.questions.map((q) => ({
          id: q.id,
          questionText: q.questionText,
          mediaUrl: q.mediaUrl,
          type: q.type,
          submissionType: q.submissionType,
          options: q.options,
          correctAnswer: q.correctAnswer,
          rubric: q.rubric,
          score: q.score,
          damagePoints: q.damagePoints,
          order: q.order,
        })),
      }}
      courses={courses}
      isEditing={true}
    />
  );
}
