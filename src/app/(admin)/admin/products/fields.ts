import { ShoppingBag } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const productIcon = ShoppingBag;

export const productFields: FieldDefinition[] = [
  {
    name: "type",
    label: "Product Type",
    type: "select",
    gridCols: 2,
    options: [
      { label: "Book", value: "BOOK" },
      { label: "Podcast", value: "PODCAST" },
      { label: "Bundle", value: "BUNDLE" },
    ],
  },
  { name: "title", label: "Title", type: "text", gridCols: 2 },
  {
    name: "slug",
    label: "Slug (URL)",
    type: "slug",
    sourceField: "title",
    gridCols: 2,
  },
  { name: "price", label: "Price (IRR / ریال)", type: "number" },
  { name: "thumbnail", label: "Thumbnail Image", type: "image" },

  // ── Book-specific fields ──
  {
    name: "author",
    label: "Author",
    type: "text",
    gridCols: 2,
    visibleWhen: (formData) => formData.type === "BOOK",
  },
  {
    name: "pages",
    label: "Number of Pages",
    type: "number",
    gridCols: 2,
    visibleWhen: (formData) => formData.type === "BOOK",
  },

  // ── Podcast-specific fields ──
  {
    name: "host",
    label: "Host",
    type: "text",
    gridCols: 2,
    visibleWhen: (formData) => formData.type === "PODCAST",
  },
  {
    name: "episodes",
    label: "Number of Episodes",
    type: "number",
    gridCols: 2,
    visibleWhen: (formData) => formData.type === "PODCAST",
  },

  // ── Course-specific fields ──
  {
    name: "courseId",
    label: "Connect to Course",
    type: "relation",
    placeholder: "Select a course to link...",
    relationOptionsFetchUrl: "/api/admin/bundle-options?type=COURSE",
    visibleWhen: (formData) => formData.type === "COURSE",
  },

  // ── Bundle-specific fields ──
  {
    name: "courseIds",
    label: "Bundle Courses",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/bundle-options?type=COURSE",
    visibleWhen: (formData) => formData.type === "BUNDLE",
  },
  {
    name: "bookIds",
    label: "Bundle Books",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/bundle-options?type=BOOK",
    visibleWhen: (formData) => formData.type === "BUNDLE",
  },
  {
    name: "podcastIds",
    label: "Bundle Podcasts",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/bundle-options?type=PODCAST",
    visibleWhen: (formData) => formData.type === "BUNDLE",
  },

  // ── Common fields (always visible) ──
  { name: "description", label: "Description", type: "editor" },
  {
    name: "categoryIds",
    label: "Categories",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/content-categories",
    inlineCreation: {
      title: "Category",
      placeholderName: "e.g., Digital",
      apiEndpoint: "/api/admin/content-categories",
    },
  },
  {
    name: "tags",
    label: "Tags (comma separated)",
    type: "text",
    placeholder: "math, tutorial, freebie",
  },
];
