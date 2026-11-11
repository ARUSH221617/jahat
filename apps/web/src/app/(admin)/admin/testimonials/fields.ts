import { MessageSquare } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const testimonialIcon = MessageSquare;

export const testimonialFields: FieldDefinition[] = [
  { name: "avatar", label: "تصویر کاربر / آواتار", type: "image" },
  { name: "name", label: "نام و نام خانوادگی", type: "text", gridCols: 2 },
  { name: "role", label: "سمت یا نقش (مثلاً دانشجوی دوره ریاضی)", type: "text", gridCols: 2 },
  {
    name: "status",
    label: "وضعیت تایید نظر",
    type: "select",
    gridCols: 2,
    defaultValue: "APPROVED",
    options: [
      { label: "در انتظار بررسی (Pending)", value: "PENDING" },
      { label: "تایید شده (Approved)", value: "APPROVED" },
      { label: "رد شده (Rejected)", value: "REJECTED" },
    ],
  },
  {
    name: "showOnLanding",
    label: "نمایش در صفحه اصلی (رضایت‌نامه دانش‌آموزان)",
    type: "switch",
    placeholder: "این نظر به عنوان رضایت‌نامه در صفحه اصلی نمایش داده شود",
  },
  { name: "content", label: "متن نظر و رضایت‌نامه", type: "editor" },
];
