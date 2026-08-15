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
      title: "Name",
      render: (category: ContentCategoryAdminData) => (
        <span className="font-semibold text-slate-900">{category.name}</span>
      ),
    },
    {
      key: "slug",
      title: "Slug",
      className: "hidden md:table-cell",
      render: (category: ContentCategoryAdminData) => category.slug || "-",
    },
    {
      key: "description",
      title: "Description",
      className: "hidden lg:table-cell",
      render: (category: ContentCategoryAdminData) => category.description || "-",
    },
    {
      key: "createdAt",
      title: "Created At",
      className: "hidden xl:table-cell",
      render: (category: ContentCategoryAdminData) =>
        new Date(category.createdAt).toLocaleDateString(),
    },
  ];

  return baseColumns;
}
