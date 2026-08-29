"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getBlogColumns, BlogPost } from "./columns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/admin/tabs";
import { Badge } from "@/components/ui/admin/badge";
import { Button } from "@/components/ui/admin/button";
import { FileText, Send, Check, X, Eye, RotateCcw } from "lucide-react";
import useSWR from "swr";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function BlogAdminPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") === "actions" ? "actions" : "posts";

  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [processingAction, setProcessingAction] = useState<{
    id: string;
    action: "APPROVE" | "REJECT" | "ROLLBACK";
  } | null>(null);

  const { data: permData } = useSWR("/api/permissions", fetcher, {
    revalidateOnFocus: false,
  });
  const perms: Record<string, boolean> = permData?.permissions || {};

  const { data: actionsData, mutate: mutateActions } = useSWR(
    "/api/admin/blog/actions?limit=50",
    fetcher,
    { refreshInterval: 5000 }
  );

  const pendingActions = (actionsData?.actions || []).filter(
    (action: any) => action.status === "PENDING"
  );

  const fetchPosts = async ({
    page,
    limit,
    search,
  }: {
    page: number;
    limit: number;
    search: string;
  }) => {
    const response = await fetch(
      `/api/admin/blog?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`,
    );
    if (!response.ok) {
      throw new Error("Failed to fetch posts");
    }
    const data = await response.json();
    return {
      data: data.posts,
      pagination: data.pagination,
    };
  };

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
      `/api/admin/blog/actions?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`;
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

  const handleAddPost = () => {
    router.push("/admin/blog/new");
  };

  const handleEditPost = (post: BlogPost) => {
    router.push(`/admin/blog/${post.id}/edit`);
  };

  const handleDeletePost = async (post: BlogPost) => {
    try {
      const response = await fetch(`/api/admin/blog/${post.id}`, {
        method: "DELETE",
      });

      if (response.ok || response.status === 204) {
        toast.success("نوشته با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "خطا در حذف نوشته");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting post:", error);
      toast.error("خطا در برقراری ارتباط با سرور");
      return Promise.reject();
    }
  };

  const handleAction = async (id: string, action: "APPROVE" | "REJECT" | "ROLLBACK") => {
    setProcessingAction({ id, action });
    try {
      const response = await fetch(`/api/admin/blog/actions/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (response.ok) {
        toast.success(
          action === "APPROVE"
            ? "درخواست با موفقیت تایید و اعمال شد"
            : action === "ROLLBACK"
              ? "درخواست رد شده با موفقیت به صف بازبینی بازگردانی شد"
              : "درخواست رد شد",
        );
        mutateActions();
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

  const canDelete = perms["blog.delete"] === true;
  const canCreate = perms["blog.create"] !== false;
  const canEdit = perms["blog.edit"] !== false;

  const postColumns = getBlogColumns(
    canEdit ? handleEditPost : () => {},
    handleDeletePost
  );

  const actionColumns = [
    {
      key: "user_name",
      title: "نویسنده / مبدا",
      render: (item: any) => {
        const isAi = item?.data?.isAiGenerated;
        return (
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">{item?.user?.name || "ناشناس"}</span>
            {isAi && (
              <Badge variant="outline" className="text-[11px] font-semibold bg-purple-500/10 text-purple-600 border-purple-500/20">
                🤖 پلنر AI
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: "title",
      title: "عنوان نوشته",
      render: (item: any) => (
        <span className="font-semibold text-xs md:text-sm line-clamp-1">
          {item?.data?.title || item?.post?.title || "بدون عنوان"}
        </span>
      ),
    },
    {
      key: "action",
      title: "نوع درخواست",
      render: (item: any) => (
        <Badge variant="secondary" className="font-mono text-xs">
          {item.action === "CREATE"
            ? "ایجاد نوشته"
            : item.action === "EDIT"
              ? "ویرایش نوشته"
              : item.action}
        </Badge>
      ),
    },
    {
      key: "status",
      title: "وضعیت",
      render: (item: any) => {
        const statusMap: Record<
          string,
          { label: string; className: string }
        > = {
          PENDING: { label: "در انتظار بررسی", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300" },
          APPROVED: { label: "تایید شده", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300" },
          REJECTED: { label: "رد شده", className: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300" },
        };
        const s = statusMap[item.status] || {
          label: item.status,
          className: "bg-muted text-muted-foreground",
        };
        return (
          <Badge variant="outline" className={`text-xs px-2 py-0.5 rounded-full font-medium ${s.className}`}>
            {s.label}
          </Badge>
        );
      },
    },
    {
      key: "createdAt",
      title: "تاریخ ثبت",
      className: "hidden md:table-cell",
      render: (item: any) => (
        <span className="text-xs text-muted-foreground">
          {new Date(item.createdAt).toLocaleDateString("fa-IR")}
        </span>
      ),
    },
    {
      key: "actions",
      title: "عملیات",
      render: (data: any) => {
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs gap-1"
              onClick={() => {
                router.push(`/admin/blog/actions/${data.id}/review`);
              }}
            >
              <Eye className="w-3.5 h-3.5" />
              بررسی در ادیتور
            </Button>
            {data.status === "PENDING" && (
              <>
                <Button
                  size="sm"
                  className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                  onClick={() => handleAction(data.id, "APPROVE")}
                  loading={processingAction?.id === data.id && processingAction?.action === "APPROVE"}
                  disabled={Boolean(processingAction)}
                >
                  <Check className="w-3.5 h-3.5" />
                  تایید
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="h-7 text-xs gap-1"
                  onClick={() => handleAction(data.id, "REJECT")}
                  loading={processingAction?.id === data.id && processingAction?.action === "REJECT"}
                  disabled={Boolean(processingAction)}
                >
                  <X className="w-3.5 h-3.5" />
                  رد
                </Button>
              </>
            )}
            {data.status === "REJECTED" && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs text-amber-600 border-amber-500/30 hover:bg-amber-500/10 gap-1"
                onClick={() => handleAction(data.id, "ROLLBACK")}
                loading={processingAction?.id === data.id && processingAction?.action === "ROLLBACK"}
                disabled={Boolean(processingAction)}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                بازگردانی به صف بررسی
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl mx-auto font-sans text-right" dir="rtl">
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          const url = val === "actions" ? "/admin/blog?tab=actions" : "/admin/blog";
          router.replace(url);
        }}
        className="space-y-6"
        dir="rtl"
      >
        <div className="flex items-center justify-between">
          <TabsList className="grid grid-cols-2 w-full sm:w-80 h-11 rounded-[22px]">
            <TabsTrigger value="posts" className="gap-2 text-xs font-bold rounded-[18px]">
              <FileText className="w-4 h-4" />
              مقالات وبلاگ
            </TabsTrigger>
            <TabsTrigger value="actions" className="gap-2 text-xs font-bold rounded-[18px]">
              <Send className="w-4 h-4" />
              درخواست‌های انتشار
              {pendingActions.length > 0 && (
                <Badge
                  variant="default"
                  className="h-5 px-2 text-[10px] bg-amber-500 text-white hover:bg-amber-600 rounded-full"
                >
                  {pendingActions.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="posts" className="m-0 space-y-4">
          <DataTable
            key={`posts-${refreshTrigger}`}
            title="مدیریت مقالات وبلاگ"
            columns={postColumns}
            fetchData={fetchPosts}
            onAdd={canCreate ? handleAddPost : undefined}
            onEdit={canEdit ? handleEditPost : undefined}
            onDelete={canDelete ? handleDeletePost : undefined}
            addButtonLabel="افزودن نوشته جدید"
            searchPlaceholder="جستجوی در عنوان مقالات..."
          />
        </TabsContent>

        <TabsContent value="actions" className="m-0 space-y-4">
          <DataTable
            key={`actions-${refreshTrigger}`}
            title="درخواست‌های انتشار و بازبینی مقالات"
            columns={actionColumns}
            fetchData={fetchActions}
            searchPlaceholder="جستجو بر اساس نویسنده..."
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
