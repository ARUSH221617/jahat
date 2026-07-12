import { User } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const userIcon = User;

export const getUserFields = (isEdit: boolean): FieldDefinition[] => {
  const baseFields: FieldDefinition[] = [
    { name: "name", label: "Name", type: "text" },
    { name: "email", label: "Email", type: "text" },
  ];

  if (!isEdit) {
    baseFields.push(
      { name: "password", label: "Password", type: "text", placeholder: "Enter password" },
      { name: "confirmPassword", label: "Confirm Password", type: "text", placeholder: "Confirm password" }
    );
  }

  baseFields.push({
    name: "role",
    label: "Role",
    type: "select",
    options: [
      { label: "User", value: "user" },
      { label: "Admin", value: "admin" },
    ],
  });

  return baseFields;
};
