import { FileText } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const blogIcon = FileText;

export const blogFields: FieldDefinition[] = [
  { name: "title", label: "Title", type: "text", gridCols: 2 },
  { name: "slug", label: "Slug (URL)", type: "slug", sourceField: "title", gridCols: 2 },
  { name: "featuredImage", label: "Featured Image", type: "image" },
  { name: "excerpt", label: "Excerpt", type: "textarea", placeholder: "Short summary for SEO and previews" },
  { name: "content", label: "Content", type: "editor" },
  {
    name: "categoryIds",
    label: "Categories",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/categories",
    inlineCreation: {
      title: "Category",
      placeholderName: "e.g., Programming",
      apiEndpoint: "/api/admin/categories",
    },
  },
  { name: "tags", label: "Tags (comma separated)", type: "text", placeholder: "nextjs, react, seo" },
  { name: "metaTitle", label: "SEO Meta Title", type: "text", gridCols: 2, placeholder: "Custom Title for Search Engines" },
  { name: "metaDescription", label: "SEO Meta Description", type: "textarea", gridCols: 2, placeholder: "Custom Description for Search Engines" },
  { name: "published", label: "Publish Status", type: "switch", placeholder: "Publish immediately" },
];
