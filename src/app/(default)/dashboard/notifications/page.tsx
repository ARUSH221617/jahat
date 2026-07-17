"use client";

import { useEffect, useState } from "react";
import { useNotificationStream } from "@/hooks/useNotificationStream";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { Bell, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns-jalali";

export default function NotificationsPage() {
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const [loadingSession, setLoadingSession] = useState(true);

  // Fetch session to obtain userId
  useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data) => {
        if (data && data.user) {
          setUserId(data.user.id);
        }
        setLoadingSession(false);
      })
      .catch(() => {
        setLoadingSession(false);
      });
  }, []);

  const { notifications, unreadCount, markAsRead, markAllAsRead } =
    useNotificationStream(userId);

  const { isSupported, permission, subscribeUser } = usePushSubscription();

  if (loadingSession) {
    return (
      <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#219ebc]"></div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6 text-right" dir="rtl">
      <title>پیام‌ها و اطلاعیه‌ها | جهت</title>
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#219ebc]" />
          <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">پیام‌ها و اطلاعیه‌ها</h3>
        </div>
        <div className="flex items-center gap-3 mr-auto ml-0">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="text-xs border-[#219ebc] text-[#219ebc] hover:bg-cyan-50 font-bold rounded-xl h-9 cursor-pointer"
              onClick={markAllAsRead}
            >
              علامت‌گذاری همه به عنوان خوانده شده
            </Button>
          )}
          <span className="text-xs text-slate-400 font-bold">
            {unreadCount.toLocaleString("fa-IR")} پیام خوانده نشده
          </span>
        </div>
      </div>

      {isSupported && permission !== "granted" && (
        <div className="bg-[#219ebc]/5 border border-[#219ebc]/10 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-right">
          <div className="space-y-1">
            <h4 className="font-extrabold text-sm text-[#004e75]">فعال‌سازی اعلان‌های پس‌زمینه</h4>
            <p className="text-xs text-slate-500 font-medium">
              برای مطلع شدن از آخرین اطلاعیه‌ها، گواهی‌نامه‌ها و اخبار کلاس‌ها، اعلان مرورگر خود را فعال کنید.
            </p>
          </div>
          <Button
            size="sm"
            className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-4 shrink-0 cursor-pointer"
            onClick={subscribeUser}
          >
            فعال‌سازی
          </Button>
        </div>
      )}

      <div className="space-y-4">
        {notifications.length > 0 ? (
          notifications.map((notif) => (
            <div
              key={notif.id}
              className={`p-5 rounded-3xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                !notif.read
                  ? "bg-[#219ebc]/5 border-[#219ebc]/15 text-[#004e75] shadow-xs"
                  : "bg-slate-50/20 border-slate-100 text-slate-700"
              }`}
            >
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-3">
                  <h4 className={`font-extrabold text-sm sm:text-base ${notif.read ? "text-slate-800" : "text-[#004e75] font-black"}`}>
                    {notif.title}
                  </h4>
                  {!notif.read && (
                    <span className="bg-red-500 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">جدید</span>
                  )}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed font-medium">
                  {notif.body}
                </p>
                <span className="text-[10px] text-slate-400 block font-bold">
                  {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                </span>
              </div>
              
              <div className="flex items-center gap-3 justify-end shrink-0">
                {notif.url && (
                  <Button
                    size="sm"
                    className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-4 cursor-pointer"
                    asChild
                  >
                    <a href={notif.url}>مشاهده جزئیات</a>
                  </Button>
                )}
                {!notif.read && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
                    onClick={() => markAsRead(notif.id)}
                    title="علامت‌گذاری به عنوان خوانده شده"
                  >
                    <Check className="h-4.5 w-4.5" />
                  </Button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-16 border border-dashed border-slate-200 rounded-3xl">
            <Bell className="h-12 w-12 text-slate-200 mx-auto mb-3" />
            <p className="text-sm text-slate-400 font-bold">شما هنوز هیچ پیام یا اطلاعیه‌ای دریافت نکرده‌اید.</p>
          </div>
        )}
      </div>
    </div>
  );
}
