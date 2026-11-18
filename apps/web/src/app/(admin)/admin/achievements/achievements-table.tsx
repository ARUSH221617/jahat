"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DataTable } from "@/components/admin/data-table";
import { ACHIEVEMENT_CONDITION_TYPES } from "@/lib/achievements";
import { AchievementRow, getAchievementColumns } from "./columns";

export function AchievementsTable() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchAchievements = async (params: {
    page: number;
    limit: number;
    search: string;
    isActive?: string;
    conditionType?: string;
  }) => {
    const query = new URLSearchParams({
      page: String(params.page),
      limit: String(params.limit),
      search: params.search || "",
    });

    if (params.isActive) query.set("isActive", params.isActive);
    if (params.conditionType) query.set("conditionType", params.conditionType);

    const response = await fetch(`/api/admin/achievements?${query.toString()}`);
    if (!response.ok) {
      throw new Error("Failed to fetch achievements");
    }

    const data = await response.json();
    return {
      data: data.achievements as AchievementRow[],
      pagination: data.pagination,
    };
  };

  const handleAdd = () => {
    router.push("/admin/achievements/new");
  };

  const handleEdit = (achievement: AchievementRow) => {
    router.push(`/admin/achievements/${achievement.id}/edit`);
  };

  const handleDelete = async (achievement: AchievementRow) => {
    try {
      let response = await fetch(`/api/admin/achievements/${achievement.id}`, {
        method: "DELETE",
      });

      if (response.status === 409) {
        const conflict = await response.json().catch(() => ({}));
        const confirmed =
          typeof window !== "undefined" &&
          window.confirm(
            conflict.error ||
              `این دستاورد توسط ${achievement._count?.userAchievements ?? 0} دانش‌آموز آزاد شده است. آیا از حذف آن اطمینان دارید؟`
          );

        if (!confirmed) {
          throw new Error("حذف دستاورد لغو شد.");
        }

        response = await fetch(
          `/api/admin/achievements/${achievement.id}?force=true`,
          { method: "DELETE" }
        );
      }

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف دستاورد");
        throw new Error(result.error || "خطا در حذف دستاورد");
      }

      toast.success("دستاورد با موفقیت حذف شد");
      setRefreshTrigger((prev) => prev + 1);
    } catch (error: any) {
      if (error?.message && !error.message.includes("لغو")) {
        toast.error(error.message);
      }
      throw error;
    }
  };

  const filters = [
    {
      key: "isActive",
      title: "وضعیت",
      options: [
        { label: "فعال", value: "true" },
        { label: "غیرفعال", value: "false" },
      ],
    },
    {
      key: "conditionType",
      title: "نوع شرط",
      options: ACHIEVEMENT_CONDITION_TYPES.map((condition) => ({
        label: condition.label,
        value: condition.value,
      })),
    },
  ];

  return (
    <DataTable<AchievementRow>
      key={refreshTrigger}
      title="دستاوردها و نشان‌ها"
      columns={getAchievementColumns()}
      filters={filters}
      fetchData={fetchAchievements}
      onAdd={handleAdd}
      onEdit={handleEdit}
      onDelete={handleDelete}
      addButtonLabel="ایجاد دستاورد جدید"
      searchPlaceholder="جستجو در کد، عنوان یا توضیحات دستاورد..."
    />
  );
}
