"use client";

import React from "react";

export interface NotificationAdminData {
  id: string;
  userId: string;
  title: string;
  body: string;
  url?: string;
  read: boolean;
  createdAt: string;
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
      key: "user",
      title: "Recipient",
      render: (notif: NotificationAdminData) => (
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
      render: (notif: NotificationAdminData) => (
        <div className="text-sm text-slate-600 truncate max-w-xs text-right">{notif.body}</div>
      ),
    },
    {
      key: "read",
      title: "Status",
      render: (notif: NotificationAdminData) =>
        notif.read ? (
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
      render: (notif: NotificationAdminData) => (
        <span className="text-xs text-slate-500 font-mono">
          {new Date(notif.createdAt).toLocaleString()}
        </span>
      ),
    },
  ];
}
