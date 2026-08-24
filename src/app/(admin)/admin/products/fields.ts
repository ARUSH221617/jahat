import { ShoppingBag } from "lucide-react";
import { FieldDefinition } from "@/components/admin/dynamic-form";

export const productIcon = ShoppingBag;

export const productFields: FieldDefinition[] = [
  {
    name: "type",
    label: "نوع محصول",
    type: "select",
    gridCols: 2,
    options: [
      { label: "کتاب الکترونیکی (Book)", value: "BOOK" },
      { label: "پادکست صوتی (Podcast)", value: "PODCAST" },
      { label: "بسته جامع (Bundle)", value: "BUNDLE" },
    ],
  },
  { name: "title", label: "عنوان محصول", type: "text", gridCols: 2 },
  {
    name: "slug",
    label: "پیوند یکتا (Slug)",
    type: "slug",
    sourceField: "title",
    gridCols: 2,
  },
  { name: "price", label: "قیمت (ریال)", type: "number" },
  { name: "thumbnail", label: "تصویر کاور محصول", type: "image" },

  // ── Book-specific fields ──
  {
    name: "author",
    label: "نویسنده / مولف",
    type: "text",
    gridCols: 2,
    visibleWhen: (formData) => formData.type === "BOOK",
  },
  {
    name: "pages",
    label: "تعداد صفحات",
    type: "number",
    gridCols: 2,
    visibleWhen: (formData) => formData.type === "BOOK",
  },

  // ── Podcast-specific fields ──
  {
    name: "host",
    label: "میزبان / گوینده",
    type: "text",
    gridCols: 2,
    visibleWhen: (formData) => formData.type === "PODCAST",
  },
  {
    name: "episodes",
    label: "تعداد اپیزودها",
    type: "number",
    gridCols: 2,
    visibleWhen: (formData) => formData.type === "PODCAST",
  },

  // ── Course-specific fields ──
  {
    name: "courseId",
    label: "اتصال به دوره آموزشی",
    type: "relation",
    placeholder: "دوره آموزشی مورد نظر را انتخاب کنید...",
    relationOptionsFetchUrl: "/api/admin/bundle-options?type=COURSE",
    visibleWhen: (formData) => formData.type === "COURSE",
  },

  // ── Bundle-specific fields ──
  {
    name: "courseIds",
    label: "دوره‌های موجود در بسته",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/bundle-options?type=COURSE",
    visibleWhen: (formData) => formData.type === "BUNDLE",
  },
  {
    name: "bookIds",
    label: "کتاب‌های موجود در بسته",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/bundle-options?type=BOOK",
    visibleWhen: (formData) => formData.type === "BUNDLE",
  },
  {
    name: "podcastIds",
    label: "پادکست‌های موجود در بسته",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/bundle-options?type=PODCAST",
    visibleWhen: (formData) => formData.type === "BUNDLE",
  },

  // ── Common fields (always visible) ──
  { name: "description", label: "توضیحات و معرفی محصول", type: "editor" },
  {
    name: "categoryIds",
    label: "دسته‌بندی‌ها",
    type: "relation-badges",
    relationOptionsFetchUrl: "/api/admin/content-categories?type=CONTENT&all=true",
    inlineCreation: {
      title: "دسته‌بندی",
      placeholderName: "مثلاً: دیجیتال",
      apiEndpoint: "/api/admin/content-categories",
    },
  },
  {
    name: "tags",
    label: "برچسب‌ها (با کاما جدا کنید)",
    type: "text",
    placeholder: "ریاضی، آموزش، رایگان",
  },
];
