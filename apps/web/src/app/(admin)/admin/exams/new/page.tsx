import { ExamForm } from "../components/ExamForm";
import { loadExamCourses } from "../load-courses";

export const dynamic = "force-dynamic";

export default async function NewExamPage() {
  const courses = await loadExamCourses();

  return <ExamForm courses={courses} />;
}
