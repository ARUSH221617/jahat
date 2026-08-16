import { Badge } from "@/components/ui/badge";
import { MoreHorizontal, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type ContentCategoryAdminData = {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

export function getContentCategoryColumns(
  onEdit?: (category: ContentCategoryAdminData) => void,
  onDelete?: (category: ContentCategoryAdminData) => Promise<void>,
) {
  const baseColumns = [
    {
      key: "name",
      title: "نام دسته‌بندی",
      render: (category: ContentCategoryAdminData) => (
        <span className="font-semibold">{category.name}</span>
      ),
    },
    {
      key: "slug",
      title: "پیوند یکتا (Slug)",
      className: "hidden md:table-cell font-mono text-xs",
      render: (category: ContentCategoryAdminData) => category.slug || "-",
    },
    {
      key: "description",
      title: "توضیحات",
      className: "hidden lg:table-cell",
      render: (category: ContentCategoryAdminData) => category.description || "-",
    },
    {
      key: "createdAt",
      title: "تاریخ ایجاد",
      className: "hidden xl:table-cell",
      render: (category: ContentCategoryAdminData) =>
        new Date(category.createdAt).toLocaleDateString("fa-IR"),
    },
  ];

  return baseColumns;
}
