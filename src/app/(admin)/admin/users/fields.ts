import { User } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const userIcon = User;

export const getUserFields = (isEdit: boolean): FieldDefinition[] => {
  const baseFields: FieldDefinition[] = [
    { name: "name", label: "Name", type: "text" },
    { name: "mobile", label: "Mobile", type: "text" },
  ];

  baseFields.push({
    name: "role",
    label: "Role",
    type: "select",
    options: [
      { label: "User", value: "USER" },
      { label: "Admin", value: "ADMIN" },
      { label: "Writer", value: "WRITER" },
      { label: "SUPER Writer", value: "SUPER_WRITER" },
      { label: "Agent", value: "AGENT" },
    ],
  });

  return baseFields;
};
