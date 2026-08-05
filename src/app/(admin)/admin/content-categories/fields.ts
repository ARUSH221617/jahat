import { Tag } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const contentCategoryIcon = Tag;

export const contentCategoryFields: FieldDefinition[] = [
  { name: "name", label: "Name", type: "text", gridCols: 2 },
  { name: "slug", label: "Slug (URL)", type: "slug", sourceField: "name", gridCols: 2 },
  { name: "description", label: "Description", type: "textarea" },
];
