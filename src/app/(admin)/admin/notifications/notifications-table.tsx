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
      title: "Image",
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
          <div className="w-10 h-10 rounded-lg border bg-slate-100 flex items-center justify-center text-slate-300 text-xs shrink-0 font-mono">
            —
          </div>
        )
      ),
    },
    {
      key: "user",
      title: "Recipient",
      render: (notif: any) =>
        notif.isGroup ? (
          <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-extrabold bg-blue-50 text-[#004e75] border border-blue-100">
            All Users (Broadcast)
          </span>
        ) : (
          <div className="text-right">
            <p className="font-medium text-slate-800">{notif.user?.name || "No Name"}</p>
            <p className="text-xs text-slate-400">{notif.user?.mobile || "N/A"}</p>
          </div>
        ),
    },
    {
      key: "title",
      title: "Title",
      render: (notif: NotificationAdminData) => (
        <div className="font-medium text-right">{notif.title}</div>
      ),
    },
    {
      key: "body",
      title: "Message",
      className: "hidden md:table-cell",
      render: (notif: NotificationAdminData) => (
        <div className="text-sm text-slate-600 truncate max-w-xs text-right">{notif.body}</div>
      ),
    },
    {
      key: "read",
      title: "Status",
      render: (notif: any) =>
        notif.isGroup ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-800">
            Sent Group
          </span>
        ) : notif.read ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
            Read
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
            Unread
          </span>
        ),
    },
    {
      key: "createdAt",
      title: "Sent At",
      className: "hidden md:table-cell",
      render: (notif: NotificationAdminData) => (
        <span className="text-xs text-slate-500 font-mono">
          {new Date(notif.createdAt).toLocaleString()}
        </span>
      ),
    },
  ];
}
