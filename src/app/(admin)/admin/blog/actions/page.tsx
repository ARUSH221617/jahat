"use client";

import { useState, useEffect } from "react";
import { DataTable } from "@/components/admin/data-table";
import { TextDiff } from "@/components/admin/text-diff";
import { HTMLDiffView } from "@/components/admin/html-diff-view";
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
import { Loader2 } from "lucide-react";

export default function BlogActionsPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [selectedAction, setSelectedAction] = useState<any | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [originalPost, setOriginalPost] = useState<any | null>(null);
  const [isLoadingOriginal, setIsLoadingOriginal] = useState(false);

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

  useEffect(() => {
    if (selectedAction && selectedAction.action === "EDIT" && selectedAction.postId) {
      setIsLoadingOriginal(true);
      fetch("/api/admin/blog/" + selectedAction.postId)
        .then((res) => {
          if (!res.ok) throw new Error("Failed to fetch original post");
          return res.json();
        })
        .then((data) => {
          setOriginalPost(data);
        })
        .catch((err) => {
          console.error("Error fetching original post:", err);
          setOriginalPost(null);
        })
        .finally(() => {
          setIsLoadingOriginal(false);
        });
    } else {
      setOriginalPost(null);
    }
  }, [selectedAction]);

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
      title: "Writer / Origin",
      render: (item: any) => {
        const isAi = item?.data?.isAiGenerated;
        return (
          <div className="flex items-center gap-2">
            <span>{item?.user?.name || "Unknown"}</span>
            {isAi && (
              <span className="px-2 py-0.5 text-[11px] font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 rounded-full border border-purple-200 dark:border-purple-800">
                🤖 AI Planner
              </span>
            )}
          </div>
        );
      },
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

  const renderCategories = () => {
    const catIds = postData.categoryIds || [];

    if (selectedAction?.action === "EDIT" && originalPost) {
      const originalCats = originalPost.categories || [];
      const originalCatIds = originalCats.map((c: any) => c.id);

      const addedCatIds = catIds.filter((id: string) => !originalCatIds.includes(id));
      const removedCats = originalCats.filter((c: any) => !catIds.includes(c.id));
      const unchangedCatIds = catIds.filter((id: string) => originalCatIds.includes(id));

      return (
        <div className="flex flex-wrap gap-1 mt-1">
          {unchangedCatIds.map((catId: string) => {
            const cat = categories.find((c) => c.id === catId);
            return (
              <span
                key={catId}
                className="px-2 py-0.5 text-xs bg-blue-50 text-blue-700 rounded border border-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900"
              >
                {cat ? cat.name : catId}
              </span>
            );
          })}
          {addedCatIds.map((catId: string) => {
            const cat = categories.find((c) => c.id === catId);
            return (
              <span
                key={catId}
                className="px-2 py-0.5 text-xs bg-emerald-50 text-emerald-700 rounded border border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-350 dark:border-emerald-900"
              >
                {cat ? cat.name : catId} (جدید)
              </span>
            );
          })}
          {removedCats.map((cat: any) => {
            return (
              <span
                key={cat.id}
                className="px-2 py-0.5 text-xs bg-rose-50 text-rose-700 line-through rounded border border-rose-100 dark:bg-rose-950/40 dark:text-rose-350 dark:border-rose-900"
              >
                {cat.name} (حذف شده)
              </span>
            );
          })}
          {unchangedCatIds.length === 0 && addedCatIds.length === 0 && removedCats.length === 0 && (
            <span className="text-xs text-slate-400">بدون دسته‌بندی</span>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {catIds.length > 0 ? (
          catIds.map((catId: string) => {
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
    );
  };

  const renderTags = () => {
    const proposedTags = postData.tags
      ? postData.tags.split(",").map((t: string) => t.trim()).filter((t: string) => t.length > 0)
      : [];

    if (selectedAction?.action === "EDIT" && originalPost) {
      const originalTags = originalPost.tags ? originalPost.tags.map((t: any) => t.name) : [];

      const addedTags = proposedTags.filter((tag: string) => !originalTags.some((ot: string) => ot.toLowerCase() === tag.toLowerCase()));
      const removedTags = originalTags.filter((ot: string) => !proposedTags.some((pt: string) => pt.toLowerCase() === ot.toLowerCase()));
      const unchangedTags = proposedTags.filter((tag: string) => originalTags.some((ot: string) => ot.toLowerCase() === tag.toLowerCase()));

      return (
        <div className="flex flex-wrap gap-1 mt-1">
          {unchangedTags.map((tag: string) => (
            <span
              key={tag}
              className="px-2 py-0.5 text-xs bg-slate-100 text-slate-700 rounded border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
            >
              {tag}
            </span>
          ))}
          {addedTags.map((tag: string) => (
            <span
              key={tag}
              className="px-2 py-0.5 text-xs bg-emerald-50 text-emerald-700 rounded border border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-350 dark:border-emerald-900"
            >
              {tag} (جدید)
            </span>
          ))}
          {removedTags.map((tag: string) => (
            <span
              key={tag}
              className="px-2 py-0.5 text-xs bg-rose-50 text-rose-700 line-through rounded border border-rose-100 dark:bg-rose-950/40 dark:text-rose-350 dark:border-rose-900"
            >
              {tag} (حذف شده)
            </span>
          ))}
          {unchangedTags.length === 0 && addedTags.length === 0 && removedTags.length === 0 && (
            <span className="text-xs text-slate-400">بدون برچسب</span>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {proposedTags.length > 0 ? (
          proposedTags.map((tag: string) => (
            <span
              key={tag}
              className="px-2 py-0.5 text-xs bg-slate-100 text-slate-700 rounded border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
            >
              {tag}
            </span>
          ))
        ) : (
          <span className="text-xs text-slate-400">بدون برچسب</span>
        )}
      </div>
    );
  };

  const renderFeaturedImage = () => {
    const proposedImage = postData.featuredImage;

    if (selectedAction?.action === "EDIT" && originalPost) {
      const originalImage = originalPost.featuredImage;

      if (originalImage && proposedImage && originalImage !== proposedImage) {
        return (
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-500 block mb-1">تصویر شاخص (تغییر یافته):</span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-rose-200 rounded-lg p-2 bg-rose-50/20 dark:border-rose-900/40 dark:bg-rose-950/10">
                <span className="text-xs text-rose-650 dark:text-rose-400 font-bold block mb-1">تصویر قبلی:</span>
                <img
                  src={originalImage}
                  alt="Original featured"
                  className="w-full max-h-40 object-cover rounded-lg border border-rose-300 dark:border-rose-800"
                />
              </div>
              <div className="border border-emerald-200 rounded-lg p-2 bg-emerald-50/20 dark:border-emerald-900/40 dark:bg-emerald-950/10">
                <span className="text-xs text-emerald-650 dark:text-emerald-400 font-bold block mb-1">تصویر جدید پیشنهادی:</span>
                <img
                  src={proposedImage}
                  alt="Proposed featured"
                  className="w-full max-h-40 object-cover rounded-lg border border-emerald-300 dark:border-emerald-800"
                />
              </div>
            </div>
          </div>
        );
      }
    }

    if (proposedImage) {
      return (
        <div>
          <span className="text-xs font-semibold text-slate-500 block mb-1">تصویر شاخص:</span>
          <img
            src={proposedImage}
            alt="Featured preview"
            className="w-full max-h-56 object-cover rounded-lg border"
          />
        </div>
      );
    }

    return null;
  };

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
            isLoadingOriginal ? (
              <div className="flex-1 flex flex-col items-center justify-center min-h-[300px] gap-2">
                <Loader2 className="h-8 w-8 animate-spin text-slate-500" />
                <span className="text-sm text-slate-500">در حال بارگذاری اطلاعات نسخه اصلی...</span>
              </div>
            ) : (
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
                {renderFeaturedImage()}

                {/* Title & Slug */}
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">عنوان:</span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {selectedAction.action === "EDIT" && originalPost ? (
                      <TextDiff oldText={originalPost.title || ""} newText={postData.title || ""} />
                    ) : (
                      postData.title
                    )}
                  </h3>
                  {postData.slug && (
                    <span className="text-xs text-slate-400 font-mono block mt-0.5" dir="ltr" style={{ textAlign: "right" }}>
                      {selectedAction.action === "EDIT" && originalPost ? (
                        <>/{<TextDiff oldText={originalPost.slug || ""} newText={postData.slug || ""} />}</>
                      ) : (
                        `/${postData.slug}`
                      )}
                    </span>
                  )}
                </div>

                {/* Excerpt */}
                {postData.excerpt && (
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">چکیده:</span>
                    <div className="text-sm text-slate-600 dark:text-slate-400 italic bg-slate-50/50 p-2.5 rounded border-r-2 border-slate-400">
                      {selectedAction.action === "EDIT" && originalPost ? (
                        <TextDiff oldText={originalPost.excerpt || ""} newText={postData.excerpt || ""} />
                      ) : (
                        postData.excerpt
                      )}
                    </div>
                  </div>
                )}

                {/* Content */}
                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">محتوا:</span>
                  <div className="border p-4 rounded-lg bg-white dark:bg-slate-950 overflow-x-auto min-h-[150px]">
                    {selectedAction.action === "EDIT" && originalPost ? (
                      <HTMLDiffView oldHtml={originalPost.content || ""} newHtml={postData.content || ""} />
                    ) : (
                      <div
                        className="prose prose-sm dark:prose-invert max-w-none text-slate-800 dark:text-slate-200"
                        dangerouslySetInnerHTML={{ __html: postData.content || "" }}
                      />
                    )}
                  </div>
                </div>

                {/* Categories & Tags */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">دسته‌بندی‌ها:</span>
                    {renderCategories()}
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">برچسب‌ها:</span>
                    {renderTags()}
                  </div>
                </div>

                {/* SEO Meta */}
                {(postData.metaTitle || postData.metaDescription || (originalPost && (originalPost.metaTitle || originalPost.metaDescription))) && (
                  <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border text-xs space-y-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-400 block">اطلاعات سئو (SEO Meta):</span>
                    {(postData.metaTitle || (originalPost && originalPost.metaTitle)) && (
                      <div>
                        <span className="font-semibold text-slate-500 ml-1">عنوان متا:</span>
                        {selectedAction.action === "EDIT" && originalPost ? (
                          <TextDiff oldText={originalPost.metaTitle || ""} newText={postData.metaTitle || ""} className="inline" />
                        ) : (
                          postData.metaTitle
                        )}
                      </div>
                    )}
                    {(postData.metaDescription || (originalPost && originalPost.metaDescription)) && (
                      <div>
                        <span className="font-semibold text-slate-500 ml-1">توضیحات متا:</span>
                        {selectedAction.action === "EDIT" && originalPost ? (
                          <TextDiff oldText={originalPost.metaDescription || ""} newText={postData.metaDescription || ""} />
                        ) : (
                          postData.metaDescription
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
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
