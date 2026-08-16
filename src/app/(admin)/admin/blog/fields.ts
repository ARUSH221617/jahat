import { FileText } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const blogIcon = FileText;

export const blogFields: FieldDefinition[] = [
  { name: "title", label: "عنوان مقاله", type: "text", gridCols: 2 },
  { name: "slug", label: "پیوند یکتا (Slug)", type: "slug", sourceField: "title", gridCols: 2 },
  { name: "featuredImage", label: "تصویر شاخص مقاله", type: "image" },
  { name: "excerpt", label: "چکیده و خلاصه کوتاه", type: "textarea", placeholder: "خلاصه کوتاه برای پیش‌نمایش و موتورهای جستجو" },
  { name: "content", label: "متن کامل مقاله", type: "editor" },
  {
    name: "categoryIds",
    label: "دسته‌بندی‌های مقاله",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/categories",
    inlineCreation: {
      title: "دسته‌بندی",
      placeholderName: "مثلاً: هوش مصنوعی",
      apiEndpoint: "/api/admin/categories",
    },
  },
  { name: "tags", label: "برچسب‌ها (با کاما جدا کنید)", type: "text", placeholder: "نکست جی اس، ری‌اکت، سئو" },
  { name: "metaTitle", label: "عنوان متاتگ سئو (Meta Title)", type: "text", gridCols: 2, placeholder: "عنوان بهینه برای موتورهای جستجو" },
  { name: "metaDescription", label: "توضیحات متاتگ سئو (Meta Description)", type: "textarea", gridCols: 2, placeholder: "توضیحات متاتگ برای گوگل (۱۲–۱۶۰ کاراکتر)" },
  { name: "published", label: "وضعیت انتشار عمومی", type: "switch", placeholder: "انتشار فوری" },
];
