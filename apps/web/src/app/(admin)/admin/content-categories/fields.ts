import { Tag } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const contentCategoryIcon = Tag;

export const contentCategoryFields: FieldDefinition[] = [
  { name: "name", label: "نام دسته‌بندی", type: "text", gridCols: 2 },
  { name: "slug", label: "پیوند یکتا (Slug)", type: "slug", sourceField: "name", gridCols: 2 },
  {
    name: "type",
    label: "نوع دسته‌بندی",
    type: "select",
    options: [
      { label: "محتوا و دوره (Courses, Books, Podcasts)", value: "CONTENT" },
      { label: "وبلاگ و مقالات (Blog Posts)", value: "BLOG" },
      { label: "پایه تحصیلی (Grade Levels)", value: "GRADE" },
    ],
    gridCols: 2,
  },
  { name: "description", label: "توضیحات دسته‌بندی", type: "textarea" },
];
