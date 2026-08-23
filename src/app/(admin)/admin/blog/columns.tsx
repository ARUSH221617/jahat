"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns-jalali";
import { Edit, Eye, Trash2 } from "lucide-react";
import Link from "next/link";

export type BlogPost = {
  id: string;
  title: string;
  slug: string;
  published: boolean;
  status?: "DRAFT" | "PREVIEW" | "PUBLISHED";
  publishedAt: string | null;
  author: {
    name: string | null;
  };
  categories: {
    id: string;
    name: string;
  }[];
  views?: number;
};

export const getBlogColumns = (
  onEdit: (post: BlogPost) => void,
  onDelete: (post: BlogPost) => Promise<void>
) => [
  {
    key: "title",
    title: "عنوان مقاله",
    className: "w-[30%]",
    render: (post: BlogPost) => (
      <div className="flex flex-col">
        <span className="font-medium line-clamp-1">{post.title}</span>
        <span className="text-xs text-muted-foreground line-clamp-1 font-mono">{post.slug}</span>
      </div>
    ),
  },
  {
    key: "author",
    title: "نویسنده",
    className: "w-[15%] hidden md:table-cell",
    render: (post: BlogPost) => post.author.name || "نامشخص",
  },
  {
    key: "status",
    title: "وضعیت",
    className: "w-[12%]",
    render: (post: BlogPost) => {
      const st = post.status || (post.published ? "PUBLISHED" : "DRAFT");
      if (st === "PUBLISHED") {
        return (
          <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-700 text-xs">
            منتشر شده
          </Badge>
        );
      }
      if (st === "PREVIEW") {
        return (
          <Badge variant="outline" className="bg-sky-500/10 text-sky-600 border-sky-500/30 text-xs font-medium">
            👁 پیش‌نمایش
          </Badge>
        );
      }
      return (
        <Badge variant="secondary" className="text-xs">
          پیش‌نویس
        </Badge>
      );
    },
  },
  {
    key: "categories",
    title: "دسته‌بندی‌ها",
    className: "w-[20%] hidden md:table-cell",
    render: (post: BlogPost) => (
      <div className="flex flex-wrap gap-1">
        {post.categories.slice(0, 2).map((cat) => (
          <Badge key={cat.id} variant="outline" className="text-xs">
            {cat.name}
          </Badge>
        ))}
        {post.categories.length > 2 && (
          <span className="text-xs text-muted-foreground">+{post.categories.length - 2}</span>
        )}
      </div>
    ),
  },
  {
    key: "publishedAt",
    title: "تاریخ انتشار",
    className: "w-[15%] hidden md:table-cell",
    render: (post: BlogPost) =>
      post.publishedAt ? format(new Date(post.publishedAt), "d MMMM yyyy") : "-",
  },
];
