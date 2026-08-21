export type CourseGradeAdminData = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  _count?: {
    courses: number;
  };
};

export function getCourseGradeColumns(
  onEdit?: (grade: CourseGradeAdminData) => void,
  onDelete?: (grade: CourseGradeAdminData) => Promise<void>,
) {
  const baseColumns = [
    {
      key: "name",
      title: "نام پایه تحصیلی",
      render: (grade: CourseGradeAdminData) => (
        <span className="font-semibold">{grade.name}</span>
      ),
    },
    {
      key: "slug",
      title: "پیوند یکتا (Slug)",
      className: "hidden md:table-cell font-mono text-xs",
      render: (grade: CourseGradeAdminData) => grade.slug || "-",
    },
    {
      key: "courses",
      title: "تعداد دوره‌ها",
      className: "hidden lg:table-cell",
      render: (grade: CourseGradeAdminData) =>
        grade._count?.courses !== undefined
          ? `${grade._count.courses} دوره`
          : "-",
    },
    {
      key: "description",
      title: "توضیحات",
      className: "hidden xl:table-cell",
      render: (grade: CourseGradeAdminData) => grade.description || "-",
    },
  ];

  return baseColumns;
}
