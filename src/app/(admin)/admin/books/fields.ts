import { BookOpen } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const bookIcon = BookOpen;

export const bookFields: FieldDefinition[] = [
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
      placeholderName: "e.g., کتاب دبیرستان",
      apiEndpoint: "/api/admin/content-categories",
    },
  },
  { name: "author", label: "Author (نویسنده / استاد)", type: "instructor", gridCols: 2 },
  { name: "pages", label: "Pages", type: "number", gridCols: 2 },
  { name: "pdfUrl", label: "PDF File (کتاب الکترونیکی)", type: "file" },
  { name: "thumbnail", label: "Thumbnail", type: "image" },
];
