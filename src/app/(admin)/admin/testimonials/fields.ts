import { MessageSquare } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const testimonialIcon = MessageSquare;

export const testimonialFields: FieldDefinition[] = [
  { name: "avatar", label: "تصویر کاربر / آواتار", type: "image" },
  { name: "name", label: "نام و نام خانوادگی", type: "text", gridCols: 2 },
  { name: "role", label: "سمت یا نقش (مثلاً دانشجوی دوره ریاضی)", type: "text", gridCols: 2 },
  { name: "content", label: "متن نظر و رضایت‌نامه", type: "editor" },
];
