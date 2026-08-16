import { User } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const userIcon = User;

export const getUserFields = (isEdit: boolean): FieldDefinition[] => {
  const baseFields: FieldDefinition[] = [
    { name: "name", label: "نام و نام خانوادگی", type: "text" },
    { name: "mobile", label: "شماره موبایل", type: "text" },
  ];

  baseFields.push({
    name: "role",
    label: "نقش و سطح دسترسی",
    type: "select",
    options: [
      { label: "کاربر عادی (User)", value: "USER" },
      { label: "مدیر کل (Admin)", value: "ADMIN" },
      { label: "نویسنده (Writer)", value: "WRITER" },
      { label: "نویسنده ارشد (Super Writer)", value: "SUPER_WRITER" },
      { label: "ایجنت هوش مصنوعی (Agent)", value: "AGENT" },
    ],
  });

  return baseFields;
};
