"use client";

import React, { useState } from "react";
import { Bell, Check } from "lucide-react";
import { useNotificationStream } from "@/hooks/useNotificationStream";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns-jalali";

interface NotificationBellProps {
  userId?: string;
}

export function NotificationBell({ userId }: NotificationBellProps) {
  const { notifications, unreadCount, markAsRead, markAllAsRead } =
    useNotificationStream(userId);

  const { isSupported, permission, subscribeUser } = usePushSubscription();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative cursor-pointer"
          aria-label="اعلان‌ها"
        >
          <Bell className="h-5 w-5 text-slate-700 dark:text-slate-200" />
          <span className="sr-only">اعلان‌ها</span>
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-4.5 h-4.5 bg-red-500 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center px-1 shadow-md border-2 border-white">
              {unreadCount > 9 ? "10+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 mr-4" align="end">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            اعلان‌ها
          </span>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto p-1 text-xs text-primary"
              onClick={markAllAsRead}
            >
              خواندن همه
            </Button>
          )}
        </div>

        {isSupported && permission !== "granted" && (
          <div className="bg-primary/5 p-3 text-xs border-b flex flex-col gap-2">
            <span className="text-slate-700 dark:text-slate-300">
              برای دریافت اعلان‌های پس‌زمینه، دسترسی را فعال کنید.
            </span>
            <Button
              size="sm"
              className="w-full text-xs"
              onClick={subscribeUser}
            >
              فعال‌سازی اعلان مرورگر
            </Button>
          </div>
        )}

        <ScrollArea className="h-64">
          {notifications.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-slate-400">
              <Bell className="h-8 w-8 mb-2 stroke-1" />
              <span className="text-xs">هیچ اعلانی یافت نشد</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-3 text-right hover:bg-slate-50 dark:hover:bg-slate-800/55 transition-colors ${
                    !notif.read ? "bg-slate-50/55 dark:bg-slate-900/10" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <p
                        className={`text-xs font-bold text-slate-800 dark:text-slate-200 ${!notif.read ? "text-primary font-black" : ""}`}
                      >
                        {notif.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                        {notif.body}
                      </p>
                      <span className="text-[9px] text-slate-400 block mt-2">
                        {formatDistanceToNow(new Date(notif.createdAt), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                    {!notif.read && (
                      <button
                        onClick={() => markAsRead(notif.id)}
                        className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                        title="علامت‌گذاری به عنوان خوانده شده"
                        aria-label="علامت‌گذاری به عنوان خوانده شده"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  {notif.url && (
                    <Link
                      href={notif.url}
                      className="text-[10px] text-primary hover:underline mt-2 inline-block font-semibold"
                      onClick={() => {
                        markAsRead(notif.id);
                        setOpen(false);
                      }}
                    >
                      مشاهده جزئیات
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
