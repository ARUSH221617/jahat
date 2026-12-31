import { GraduationCap } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const courseIcon = GraduationCap;

export const courseFields: FieldDefinition[] = [
  { name: "title", label: "عنوان دوره", type: "text", gridCols: 2 },
  { name: "slug", label: "پیوند یکتا (Slug)", type: "slug", sourceField: "title", gridCols: 2 },
  { name: "description", label: "توضیحات و معرفی کامل دوره", type: "editor" },
  { name: "price", label: "قیمت اصلی", type: "number", gridCols: 2, placeholder: "۰" },
  { name: "discountPercent", label: "درصد تخفیف (%)", type: "number", gridCols: 2, placeholder: "مثلاً: ۱۰" },
  { name: "discountPrice", label: "قیمت با تخفیف (قیمت نهایی)", type: "number", gridCols: 2, placeholder: "محاسبه خودکار بر اساس درصد تخفیف" },
  { name: "duration", label: "مدت زمان دوره (مثلاً ۱۰ ساعت)", type: "text", gridCols: 2 },
  {
    name: "instructorId",
    label: "مدرس دوره",
    type: "instructor",
    gridCols: 2,
  },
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
    relationOptionsFetchUrl: "/api/admin/content-categories?type=CONTENT&all=true",
    inlineCreation: {
      title: "دسته‌بندی",
      placeholderName: "مثلاً: هوش مصنوعی، طراحی وب",
      apiEndpoint: "/api/admin/content-categories",
    },
  },
  {
    name: "tags",
    label: "هشتگ‌ها و برچسب‌های دوره",
    type: "relation-badges",
    gridCols: 2,
    relationOptionsFetchUrl: "/api/admin/product-tags",
    inlineCreation: {
      title: "هشتگ",
      placeholderName: "مثلاً: ریاضی، کنکور، پایه هفتم",
      apiEndpoint: "/api/admin/product-tags",
    },
  },
  { name: "thumbnail", label: "تصویر شاخص دوره (کاور)", type: "image" },
  { name: "targetAudience", label: "این دوره مناسب چه کسانی است؟", type: "editor" },
  { name: "videoUrl", label: "ویدیوی معرفی و تیزر دوره", type: "video" },
  { name: "gallery", label: "گالری تصاویر دوره", type: "gallery" },
  { name: "features", label: "ویژگی‌ها و دستاوردهای دوره", type: "features" },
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
