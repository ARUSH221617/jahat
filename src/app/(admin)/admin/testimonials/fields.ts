import { MessageSquare } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const testimonialIcon = MessageSquare;

export const testimonialFields: FieldDefinition[] = [
  { name: "avatar", label: "Avatar", type: "image" },
  { name: "name", label: "Name", type: "text", gridCols: 2 },
  { name: "role", label: "Role", type: "text", gridCols: 2 },
  { name: "content", label: "Content", type: "editor" },
];
