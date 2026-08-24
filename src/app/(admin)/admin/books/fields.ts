import { BookOpen } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const bookIcon = BookOpen;

export const bookFields: FieldDefinition[] = [
  { name: "title", label: "عنوان کتاب", type: "text", gridCols: 2 },
  { name: "slug", label: "پیوند یکتا (Slug)", type: "slug", sourceField: "title", gridCols: 2 },
  { name: "description", label: "توضیحات و معرفی کتاب", type: "editor" },
  { name: "price", label: "قیمت (ریال)", type: "number" },
  {
    name: "categoryId",
    label: "دسته‌بندی موضوعی",
    type: "relation",
    relationOptionsFetchUrl: "/api/admin/content-categories?type=CONTENT&all=true",
    inlineCreation: {
      title: "دسته‌بندی",
      placeholderName: "مثلاً: کتاب‌های کنکور",
      apiEndpoint: "/api/admin/content-categories",
    },
  },
  { name: "author", label: "نویسنده / مولف", type: "instructor", gridCols: 2 },
  { name: "pages", label: "تعداد صفحات", type: "number", gridCols: 2 },
  { name: "pdfUrl", label: "فایل PDF کتاب الکترونیکی", type: "file" },
  { name: "thumbnail", label: "تصویر جلد کتاب", type: "image" },
];
