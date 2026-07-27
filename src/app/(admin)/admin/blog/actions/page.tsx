"use client";

import { useState, useEffect } from "react";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

export default function BlogActionsPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [selectedAction, setSelectedAction] = useState<any | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/admin/categories")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setCategories(data);
        }
      })
      .catch((err) => console.error("Error fetching categories:", err));
  }, []);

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
    try {
      const response = await fetch("/api/admin/blog/actions/" + id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (response.ok) {
        toast.success("Action " + action + " completed successfully");
        setRefreshTrigger((prev) => prev + 1);
        setIsViewOpen(false);
      } else {
        const result = await response.text();
        toast.error(result || "Failed to process action");
      }
    } catch (error) {
      console.error("Error processing action:", error);
      toast.error("An error occurred");
    }
  };

  const columns = [
    {
      key: "user_name",
      title: "Writer",
      render: (item: any) => item?.user?.name || "Unknown",
    },
    {
      key: "action",
      title: "Action Type",
    },
    {
      key: "status",
      title: "Status",
    },
    {
      key: "actions",
      title: "Actions",
      render: (data: any) => {
        return (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSelectedAction(data);
                setIsViewOpen(true);
              }}
            >
              View
            </Button>
            {data.status === "PENDING" && (
              <>
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => handleAction(data.id, "APPROVE")}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleAction(data.id, "REJECT")}
                >
                  Reject
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  const postData = selectedAction?.data as any || {};

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="Writer Actions Log"
        columns={columns}
        fetchData={fetchActions}
        searchPlaceholder="Search by writer name..."
      />

      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-4 md:p-6" dir="rtl">
          <DialogHeader className="text-right">
            <DialogTitle>پیش‌نمایش نوشته پیشنهادی وبلاگ</DialogTitle>
            <DialogDescription>
              محتوا و فیلدهای متای پیشنهادی نویسنده را قبل از تایید بررسی کنید.
            </DialogDescription>
          </DialogHeader>

          {selectedAction && (
            <div className="flex-1 space-y-6 overflow-y-auto pl-2 mt-4 text-right">
              {/* Meta information */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border">
                <div>
                  <span className="font-semibold text-slate-500 block">نویسنده:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-medium">
                    {selectedAction.user?.name || "ناشناس"}{" "}
                    {selectedAction.user?.mobile && `(${selectedAction.user.mobile})`}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500 block">عملیات پیشنهادی:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-mono font-medium">
                    {selectedAction.action}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500 block">تاریخ ایجاد:</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {new Date(selectedAction.createdAt).toLocaleString("fa-IR")}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500 block">وضعیت انتشار:</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {postData.published ? "انتشار فوری" : "پیش‌نویس"}
                  </span>
                </div>
              </div>

              {/* Featured Image */}
              {postData.featuredImage && (
                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">تصویر شاخص:</span>
                  <img
                    src={postData.featuredImage}
                    alt="Featured preview"
                    className="w-full max-h-56 object-cover rounded-lg border"
                  />
                </div>
              )}

              {/* Title & Slug */}
              <div>
                <span className="text-xs font-semibold text-slate-500 block">عنوان:</span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{postData.title}</h3>
                {postData.slug && (
                  <span className="text-xs text-slate-400 font-mono block mt-0.5" dir="ltr" style={{ textAlign: "right" }}>
                    /{postData.slug}
                  </span>
                )}
              </div>

              {/* Excerpt */}
              {postData.excerpt && (
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">چکیده:</span>
                  <p className="text-sm text-slate-600 dark:text-slate-400 italic bg-slate-50/50 p-2.5 rounded border-r-2 border-slate-450">
                    {postData.excerpt}
                  </p>
                </div>
              )}

              {/* Content */}
              <div>
                <span className="text-xs font-semibold text-slate-500 block mb-1">محتوا:</span>
                <div
                  className="prose prose-sm dark:prose-invert max-w-none text-slate-800 dark:text-slate-200 border p-4 rounded-lg bg-white dark:bg-slate-950 overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: postData.content || "" }}
                />
              </div>

              {/* Categories & Tags */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">دسته‌بندی‌ها:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {postData.categoryIds && postData.categoryIds.length > 0 ? (
                      postData.categoryIds.map((catId: string) => {
                        const cat = categories.find((c) => c.id === catId);
                        return (
                          <span
                            key={catId}
                            className="px-2 py-0.5 text-xs bg-blue-50 text-blue-700 rounded border border-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900"
                          >
                            {cat ? cat.name : catId}
                          </span>
                        );
                      })
                    ) : (
                      <span className="text-xs text-slate-400">بدون دسته‌بندی</span>
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">برچسب‌ها:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {postData.tags ? (
                      postData.tags.split(",").map((tag: string) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 text-xs bg-slate-100 text-slate-700 rounded border border-slate-200 dark:bg-slate-850 dark:text-slate-300 dark:border-slate-800"
                        >
                          {tag.trim()}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">بدون برچسب</span>
                    )}
                  </div>
                </div>
              </div>

              {/* SEO Meta */}
              {(postData.metaTitle || postData.metaDescription) && (
                <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border text-xs space-y-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-400 block">اطلاعات سئو (SEO Meta):</span>
                  {postData.metaTitle && (
                    <div>
                      <span className="font-semibold text-slate-500">عنوان متا:</span> {postData.metaTitle}
                    </div>
                  )}
                  {postData.metaDescription && (
                    <div>
                      <span className="font-semibold text-slate-500">توضیحات متا:</span> {postData.metaDescription}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <DialogFooter className="mt-6 flex flex-row-reverse justify-end gap-2 border-t pt-4">
            <Button variant="outline" onClick={() => setIsViewOpen(false)}>
              بستن
            </Button>
            {selectedAction && selectedAction.status === "PENDING" && (
              <>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => handleAction(selectedAction.id, "APPROVE")}
                >
                  تایید نوشته
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleAction(selectedAction.id, "REJECT")}
                >
                  رد نوشته
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
