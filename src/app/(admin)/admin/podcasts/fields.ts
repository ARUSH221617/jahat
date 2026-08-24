import { Headphones } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const podcastIcon = Headphones;

export const podcastFields: FieldDefinition[] = [
  { name: "title", label: "عنوان پادکست", type: "text", gridCols: 2 },
  { name: "slug", label: "پیوند یکتا (Slug)", type: "slug", sourceField: "title", gridCols: 2 },
  { name: "description", label: "توضیحات و معرفی پادکست", type: "editor" },
  { name: "price", label: "قیمت (ریال)", type: "number" },
  {
    name: "categoryId",
    label: "دسته‌بندی موضوعی",
    type: "relation",
    relationOptionsFetchUrl: "/api/admin/content-categories?type=CONTENT&all=true",
    inlineCreation: {
      title: "دسته‌بندی",
      placeholderName: "مثلاً: انگیزشی، مصاحبه",
      apiEndpoint: "/api/admin/content-categories",
    },
  },
  { name: "host", label: "میزبان / گوینده", type: "text", gridCols: 2 },
  { name: "episodes", label: "تعداد قسمت‌ها (اپیزودها)", type: "number", gridCols: 2 },
  { name: "audioUrl", label: "فایل صوتی پادکست (Audio)", type: "file" },
  { name: "thumbnail", label: "تصویر کاور پادکست", type: "image" },
];
