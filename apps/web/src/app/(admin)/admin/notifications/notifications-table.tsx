"use client";

import React from "react";

export interface NotificationAdminData {
  id: string;
  userId: string;
  title: string;
  body: string;
  image?: string;
  url?: string;
  read: boolean;
  createdAt: string;
  isGroup?: boolean;
  user?: {
    name?: string;
    mobile: string;
  };
}

export function getNotificationsColumns(
  onDelete?: (notification: NotificationAdminData) => void
) {
  return [
    {
      key: "image",
      title: "تصویر",
      className: "hidden md:table-cell",
      render: (notif: NotificationAdminData) => (
        notif.image ? (
          <div className="w-10 h-10 rounded-lg overflow-hidden border bg-slate-50 relative shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={notif.image}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="w-10 h-10 rounded-lg border bg-muted flex items-center justify-center text-muted-foreground text-xs shrink-0 font-mono">
            —
          </div>
        )
      ),
    },
    {
      key: "user",
      title: "گیرنده",
      render: (notif: any) =>
        notif.isGroup ? (
          <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-extrabold bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-200">
            همه کاربران (همگانی)
          </span>
        ) : (
          <div>
            <p className="font-medium">{notif.user?.name || "بدون نام"}</p>
            <p className="text-xs text-muted-foreground font-mono">{notif.user?.mobile || "-"}</p>
          </div>
        ),
    },
    {
      key: "title",
      title: "عنوان اعلان",
      render: (notif: NotificationAdminData) => (
        <div className="font-medium">{notif.title}</div>
      ),
    },
    {
      key: "body",
      title: "متن پیام",
      className: "hidden md:table-cell",
      render: (notif: NotificationAdminData) => (
        <div className="text-xs text-muted-foreground truncate max-w-xs">{notif.body}</div>
      ),
    },
    {
      key: "read",
      title: "وضعیت",
      render: (notif: any) =>
        notif.isGroup ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
            ارسال همگانی
          </span>
        ) : notif.read ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            خوانده شده
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            خوانده نشده
          </span>
        ),
    },
    {
      key: "createdAt",
      title: "زمان ارسال",
      className: "hidden md:table-cell",
      render: (notif: NotificationAdminData) => (
        <span className="text-xs text-muted-foreground font-mono">
          {new Date(notif.createdAt).toLocaleDateString("fa-IR")}
        </span>
      ),
    },
  ];
}
