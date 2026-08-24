"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@/components/admin/data-table";
import { toast } from "sonner";
import { getNotificationsColumns, NotificationAdminData } from "./notifications-table";

export default function NotificationsPage() {
  const router = useRouter();
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const fetchNotifications = async ({
    page,
    limit,
    search,
    targeting,
  }: {
    page: number;
    limit: number;
    search: string;
    targeting?: string;
  }) => {
    const targetingParam = targeting ? `&targeting=${targeting}` : "";
    const response = await fetch(
      `/api/admin/notifications?page=${page}&limit=${limit}&search=${search}${targetingParam}`
    );
    if (!response.ok) {
      throw new Error("Failed to fetch notifications");
    }
    const data = await response.json();
    return {
      data: data.notifications,
      pagination: data.pagination,
    };
  };

  const handleAddNotification = () => {
    router.push("/admin/notifications/new");
  };

  const handleDeleteNotification = async (notif: NotificationAdminData) => {
    try {
      const response = await fetch(`/api/admin/notifications?id=${notif.id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        toast.success("گزارش اعلان با موفقیت حذف شد");
        setRefreshTrigger((prev) => prev + 1);
        return Promise.resolve();
      } else {
        const result = await response.json();
        toast.error(result.error || "خطا در حذف اعلان");
        return Promise.reject();
      }
    } catch (error) {
      console.error("Error deleting log:", error);
      toast.error("خطایی در انجام عملیات رخ داد");
      return Promise.reject();
    }
  };

  const renderCollapsibleGroup = (item: any) => {
    return (
      <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-3" dir="rtl">
        <h4 className="text-xs font-bold text-[#004e75] mb-2 text-right">
          لیست کاربران دریافت‌کننده (شامل {item.notifications?.length?.toLocaleString("fa-IR")} کاربر):
        </h4>
        <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-100 text-right">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2 text-xs font-extrabold text-slate-500">کاربر</th>
                <th className="px-4 py-2 text-xs font-extrabold text-slate-500">موبایل</th>
                <th className="px-4 py-2 text-xs font-extrabold text-slate-500">وضعیت خوانده شدن</th>
                <th className="px-4 py-2 text-xs font-extrabold text-slate-500">تاریخ دریافت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {item.notifications?.map((notif: any) => (
                <tr key={notif.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-2.5 text-xs font-semibold text-slate-700">
                    {notif.user?.name || "بدون نام"}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-400 font-mono">
                    {notif.user?.mobile}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    {notif.read ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-50 text-green-700">
                        خوانده شده
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700">
                        خوانده نشده
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500 font-mono">
                    {new Date(notif.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const columns = getNotificationsColumns(handleDeleteNotification);

  const filters = [
    {
      key: "targeting",
      title: "نوع ارسال",
      options: [
        { label: "ارسال همگانی (همه کاربران)", value: "all" },
        { label: "ارسال تکی به کاربران", value: "individual" },
      ],
    },
  ];

  return (
    <div className="p-4 md:p-6">
      <DataTable
        key={refreshTrigger}
        title="اعلان‌ها و پیام‌ها"
        columns={columns}
        filters={filters}
        fetchData={fetchNotifications}
        onAdd={handleAddNotification}
        onDelete={handleDeleteNotification}
        addButtonLabel="ارسال اعلان جدید"
        searchPlaceholder="جستجوی اعلان‌ها..."
        expandableRowRender={renderCollapsibleGroup}
      />
    </div>
  );
}
