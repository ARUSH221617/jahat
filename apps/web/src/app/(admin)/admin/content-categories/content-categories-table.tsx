import { Badge } from "@/components/ui/admin/badge";

export type ContentCategoryAdminData = {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  type?: "CONTENT" | "BLOG" | "GRADE";
  typeLabel?: string;
  itemCount?: number;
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
        <div className="flex items-center gap-2">
          <span className="font-semibold">{category.name}</span>
          {category.itemCount !== undefined && category.itemCount > 0 && (
            <Badge variant="secondary" className="text-[10px] h-4 px-1 font-normal text-muted-foreground">
              {category.itemCount} مورد
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "type",
      title: "بخش مربوطه",
      render: (category: ContentCategoryAdminData) => {
        if (category.type === "BLOG") {
          return (
            <Badge variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/20 text-xs">
              وبلاگ و مقالات
            </Badge>
          );
        }
        if (category.type === "GRADE") {
          return (
            <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs">
              پایه تحصیلی
            </Badge>
          );
        }
        return (
          <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs">
            محتوا و دوره
          </Badge>
        );
      },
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
