import { GraduationCap } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const courseIcon = GraduationCap;

export const courseFields: FieldDefinition[] = [
  { name: "title", label: "Title", type: "text", gridCols: 2 },
  { name: "slug", label: "Slug (URL)", type: "slug", sourceField: "title", gridCols: 2 },
  { name: "description", label: "Description", type: "editor" },
  { name: "instructorId", label: "Instructor", type: "instructor" },
  { name: "price", label: "Price (IRR / ریال)", type: "number" },
  { name: "duration", label: "Duration", type: "text", gridCols: 2 },
  {
    name: "gradeId",
    label: "Grade (پایه تحصیلی)",
    type: "relation",
    gridCols: 2,
    relationOptionsFetchUrl: "/api/admin/course-grades",
    inlineCreation: {
      title: "Grade",
      placeholderName: "e.g., Grade 7, پایه هفتم",
      apiEndpoint: "/api/admin/course-grades",
    },
  },
  {
    name: "categoryId",
    label: "Category (دسته‌بندی)",
    type: "relation",
    gridCols: 2,
    relationOptionsFetchUrl: "/api/admin/course-categories",
    inlineCreation: {
      title: "Category",
      placeholderName: "e.g., طراحی وب",
      apiEndpoint: "/api/admin/course-categories",
    },
  },
  {
    name: "levelId",
    label: "Level (سطح / پایه)",
    type: "relation",
    gridCols: 2,
    relationOptionsFetchUrl: "/api/admin/course-levels",
    inlineCreation: {
      title: "Level",
      placeholderName: "e.g., کلاس هفتم",
      apiEndpoint: "/api/admin/course-levels",
    },
  },
  { name: "thumbnail", label: "Thumbnail", type: "image" },
];
