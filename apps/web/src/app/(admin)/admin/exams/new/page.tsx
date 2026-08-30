import { db } from "@/lib/db";
import { ExamForm } from "../components/ExamForm";

export const dynamic = "force-dynamic";

export default async function NewExamPage() {
  const courses = await db.course.findMany({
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
  });

  const formattedCourses = courses.map((c) => ({
    id: c.id,
    title: c.product?.title || "دوره بدون عنوان",
  }));

  return (
    <div className="p-4 md:p-6">
      <ExamForm courses={formattedCourses} />
    </div>
  );
}
