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
      { label: "User", value: "user" },
      { label: "Admin", value: "admin" },
      { label: "Writer", value: "writer" },
      { label: "Agent", value: "agent" },
    ],
  });

  return baseFields;
};
