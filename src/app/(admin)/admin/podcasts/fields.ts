import { Headphones } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const podcastIcon = Headphones;

export const podcastFields: FieldDefinition[] = [
  { name: "title", label: "Title", type: "text", gridCols: 2 },
  { name: "slug", label: "Slug (URL)", type: "slug", sourceField: "title", gridCols: 2 },
  { name: "description", label: "Description", type: "editor" },
  { name: "price", label: "Price (IRR / ریال)", type: "number" },
  {
    name: "categoryId",
    label: "Category (دسته‌بندی)",
    type: "relation",
    relationOptionsFetchUrl: "/api/admin/content-categories",
    inlineCreation: {
      title: "Category",
      placeholderName: "e.g., پادکست مهارتی",
      apiEndpoint: "/api/admin/content-categories",
    },
  },
  { name: "host", label: "Host / Speaker", type: "text", gridCols: 2 },
  { name: "episodes", label: "Episodes", type: "number", gridCols: 2 },
  { name: "audioUrl", label: "Audio File URL (پادکست شنیداری)", type: "file" },
  { name: "thumbnail", label: "Thumbnail", type: "image" },
];
