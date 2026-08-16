"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getBlogColumns, BlogPost } from "./columns";
import useSWR from "swr";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function BlogAdminPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const { data: permData } = useSWR("/api/permissions", fetcher, {
    revalidateOnFocus: false,
  });
  const perms: Record<string, boolean> = permData?.permissions || {};

  const { data: actionsData } = useSWR(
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
      `/api/admin/blog?page=${page}&limit=${limit}&search=${search}`,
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
        toast.success("Post deleted successfully");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json().catch(() => ({}));
        toast.error(result.error || "Failed to delete post");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting post:", error);
      toast.error("An error occurred while deleting the post");
      return Promise.reject();
    }
  };

  const canDelete = perms["blog.delete"] === true;
  const canCreate = perms["blog.create"] !== false;
  const canEdit = perms["blog.edit"] !== false;

  const columns = getBlogColumns(
    canEdit ? handleEditPost : () => {},
    handleDeletePost
  );

  return (
    <div className="p-4 md:p-6 space-y-6">
      {pendingActions.length > 0 && (
        <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-4 dark:bg-amber-950/20 dark:border-amber-900/50" dir="rtl">
          <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300 mb-3 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            نوشته‌های در انتظار تایید مدیریت
          </h3>
          <div className="space-y-2">
            {pendingActions.map((action: any) => {
              const postData = action.data as any || {};
              return (
                <div key={action.id} className="flex justify-between items-center bg-white dark:bg-slate-900 p-3 rounded-lg border text-sm">
                  <div className="text-right">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block">{postData.title}</span>
                    <span className="text-xs text-slate-400 block mt-0.5">
                      نوع درخواست: {action.action === "CREATE" ? "ایجاد نوشته جدید" : "ویرایش نوشته"} | تاریخ ثبت: {new Date(action.createdAt).toLocaleDateString("fa-IR")}
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 text-xs font-semibold bg-amber-100 text-amber-800 rounded-full dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    در انتظار تایید
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <DataTable
        key={refreshTrigger}
        title="وبلاگ و مقالات"
        columns={columns}
        fetchData={fetchPosts}
        onAdd={canCreate ? handleAddPost : undefined}
        onEdit={canEdit ? handleEditPost : undefined}
        onDelete={canDelete ? handleDeletePost : undefined}
        addButtonLabel="افزودن نوشته جدید"
        searchPlaceholder="جستجوی مقالات..."
      />
    </div>
  );
}
