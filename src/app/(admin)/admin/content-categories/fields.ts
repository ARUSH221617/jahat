import { Tag } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const contentCategoryIcon = Tag;

export const contentCategoryFields: FieldDefinition[] = [
  { name: "name", label: "نام دسته‌بندی", type: "text", gridCols: 2 },
  { name: "slug", label: "پیوند یکتا (Slug)", type: "slug", sourceField: "name", gridCols: 2 },
  { name: "description", label: "توضیحات دسته‌بندی", type: "textarea" },
];
