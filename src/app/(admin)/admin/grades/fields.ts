import { GraduationCap } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const courseGradeIcon = GraduationCap;

export const courseGradeFields: FieldDefinition[] = [
  { name: "name", label: "نام پایه تحصیلی", type: "text", gridCols: 2 },
  { name: "slug", label: "پیوند یکتا (Slug)", type: "slug", sourceField: "name", gridCols: 2 },
  { name: "description", label: "توضیحات", type: "textarea" },
];
