import { GraduationCap } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const courseIcon = GraduationCap;

export const courseFields: FieldDefinition[] = [
  { name: "title", label: "عنوان دوره", type: "text", gridCols: 2 },
  { name: "slug", label: "پیوند یکتا (Slug)", type: "slug", sourceField: "title", gridCols: 2 },
  { name: "description", label: "توضیحات و معرفی کامل دوره", type: "editor" },
  { name: "instructorId", label: "مدرس دوره", type: "instructor" },
  { name: "price", label: "قیمت (ریال)", type: "number" },
  { name: "duration", label: "مدت زمان دوره (مثلاً ۱۰ ساعت)", type: "text", gridCols: 2 },
  {
    name: "gradeId",
    label: "پایه تحصیلی",
    type: "relation",
    gridCols: 2,
    relationOptionsFetchUrl: "/api/admin/course-grades",
    inlineCreation: {
      title: "پایه تحصیلی",
      placeholderName: "مثلاً: پایه هفتم، متوسطه اول",
      apiEndpoint: "/api/admin/course-grades",
    },
  },
  {
    name: "categoryId",
    label: "دسته‌بندی موضوعی",
    type: "relation",
    gridCols: 2,
    relationOptionsFetchUrl: "/api/admin/content-categories",
    inlineCreation: {
      title: "دسته‌بندی",
      placeholderName: "مثلاً: هوش مصنوعی، طراحی وب",
      apiEndpoint: "/api/admin/content-categories",
    },
  },
  {
    name: "levelId",
    label: "سطح دوره",
    type: "relation",
    gridCols: 2,
    relationOptionsFetchUrl: "/api/admin/course-levels",
    inlineCreation: {
      title: "سطح",
      placeholderName: "مثلاً: مقدماتی، پیشرفته",
      apiEndpoint: "/api/admin/course-levels",
    },
  },
  { name: "thumbnail", label: "تصویر شاخص دوره (کاور)", type: "image" },
  { name: "targetAudience", label: "این دوره مناسب چه کسانی است؟", type: "editor" },
  { name: "videoUrl", label: "ویدیوی معرفی و تیزر دوره", type: "file" },
  { name: "gallery", label: "گالری تصاویر دوره", type: "gallery" },
  { name: "features", label: "ویژگی‌ها و دستاوردهای دوره", type: "features" },
  { name: "chapters", label: "سرفصل‌ها و جلسات آموزشی", type: "syllabus" },
  { name: "selectedComments", label: "نظرات و بازخوردهای منتخب", type: "comments-selector" },
  {
    name: "ratingMode",
    label: "نحوه محاسبه امتیاز دوره",
    type: "select",
    options: [
      { label: "خودکار بر اساس نظرات تایید شده", value: "approved_comments" },
      { label: "خودکار بر اساس تمام نظرات", value: "all_comments" },
      { label: "امتیاز دستی مدیر", value: "manual" },
    ],
  },
  { name: "manualRating", label: "امتیاز دستی دوره (از ۵)", type: "number", placeholder: "مثلاً: 4.8" },
];
