import { db } from "@/lib/db";

/**
 * Courses with their lessons, for the course picker and — for in-video
 * checkpoints — the lesson picker. One query each, assembled in memory.
 */
export async function loadExamCourses() {
  const [courses, lessons] = await Promise.all([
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
    db.courseLesson.findMany({
      select: {
        id: true,
        title: true,
        duration: true,
        chapter: {
          select: {
            courseId: true,
          },
        },
      },
      orderBy: [{ chapter: { order: "asc" } }, { order: "asc" }],
    }),
  ]);

  return courses.map((course) => ({
    id: course.id,
    title: course.product?.title || "دوره بدون عنوان",
    lessons: lessons
      .filter((lesson) => lesson.chapter.courseId === course.id)
      .map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        durationMin: lesson.duration,
      })),
  }));
}
