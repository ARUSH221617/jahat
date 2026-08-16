"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function BlogActionsPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [processingAction, setProcessingAction] = useState<{
    id: string;
    action: "APPROVE" | "REJECT";
  } | null>(null);

  const fetchActions = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const url =
      "/api/admin/blog/actions?page=" +
      page +
      "&limit=" +
      limit +
      "&search=" +
      encodeURIComponent(search);
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Failed to fetch actions");
    }
    const data = await response.json();
    return {
      data: data.actions,
      pagination: data.pagination,
    };
  };

  const handleAction = async (id: string, action: "APPROVE" | "REJECT") => {
    setProcessingAction({ id, action });
    try {
      const response = await fetch("/api/admin/blog/actions/" + id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (response.ok) {
        toast.success(
          action === "APPROVE"
            ? "درخواست با موفقیت تایید و اعمال شد"
            : "درخواست رد شد",
        );
        setRefreshTrigger((prev) => prev + 1);
      } else {
        const result = await response.text();
        toast.error(result || "خطا در پردازش عملیات");
      }
    } catch (error) {
      console.error("Error processing action:", error);
      toast.error("خطایی رخ داد");
    } finally {
      setProcessingAction(null);
    }
  };

  const columns = [
    {
      key: "user_name",
      title: "نویسنده / مبدا",
      render: (item: any) => {
        const isAi = item?.data?.isAiGenerated;
        return (
          <div className="flex items-center gap-2">
            <span>{item?.user?.name || "ناشناس"}</span>
            {isAi && (
              <span className="px-2 py-0.5 text-[11px] font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 rounded-full border border-purple-200 dark:border-purple-800">
                🤖 پلنر AI
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "action",
      title: "نوع عملیات",
      render: (item: any) => (
        <span className="font-mono text-xs font-semibold">
          {item.action === "CREATE"
            ? "ایجاد نوشته"
            : item.action === "EDIT"
              ? "ویرایش نوشته"
              : item.action}
        </span>
      ),
    },
    {
      key: "status",
      title: "وضعیت",
      render: (item: any) => {
        const statusMap: Record<
          string,
          { label: string; variant: "default" | "secondary" | "destructive" }
        > = {
          PENDING: { label: "در انتظار بررسی", variant: "secondary" },
          APPROVED: { label: "تایید شده", variant: "default" },
          REJECTED: { label: "رد شده", variant: "destructive" },
        };
        const s = statusMap[item.status] || {
          label: item.status,
          variant: "secondary",
        };
        return (
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-medium ${item.status === "APPROVED" ? "bg-emerald-100 text-emerald-800" : item.status === "REJECTED" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}
          >
            {s.label}
          </span>
        );
      },
    },
    {
      key: "actions",
      title: "عملیات",
      render: (data: any) => {
        return (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                router.push(`/admin/blog/actions/${data.id}/review`);
              }}
            >
              مشاهده و بررسی در ادیتور
            </Button>
            {data.status === "PENDING" && (
              <>
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => handleAction(data.id, "APPROVE")}
                  loading={processingAction?.id === data.id && processingAction?.action === "APPROVE"}
                  disabled={Boolean(processingAction)}
                >
                  تایید
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleAction(data.id, "REJECT")}
                  loading={processingAction?.id === data.id && processingAction?.action === "REJECT"}
                  disabled={Boolean(processingAction)}
                >
                  رد
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="درخواست‌های انتشار و ویرایش نویسندگان"
        columns={columns}
        fetchData={fetchActions}
        searchPlaceholder="جستجو بر اساس نام نویسنده..."
      />
    </div>
  );
}
