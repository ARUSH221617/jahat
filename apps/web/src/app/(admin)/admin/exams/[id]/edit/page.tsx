import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ExamForm } from "../../components/ExamForm";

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

  if (!exam) {
    notFound();
  }

  const formattedCourses = courses.map((c) => ({
    id: c.id,
    title: c.product?.title || "دوره بدون عنوان",
  }));

  return (
    <div className="p-4 md:p-6">
      <ExamForm initialData={exam} courses={formattedCourses} isEditing={true} />
    </div>
  );
}
