"use client";

import { useState } from "react";
import { CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface InitialProfile {
  name: string;
  mobile: string;
}

export default function SettingsClient({ initialData }: { initialData: InitialProfile }) {
  const [profileForm, setProfileForm] = useState({
    name: initialData.name,
    mobile: initialData.mobile,
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState("");

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess(false);
    setIsUpdating(true);

    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: profileForm.name,
          mobile: profileForm.mobile,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در بروزرسانی اطلاعات کاربری");
      }

      setProfileSuccess(true);
      toast.success("اطلاعات کاربری با موفقیت بروزرسانی شد");
      
      // Refresh the layout so that new name/mobile shows up in header/sidebar instantly
      window.location.reload();
    } catch (err: any) {
      console.error("Error updating profile:", err);
      setProfileError(err.message || "خطا در بروزرسانی اطلاعات کاربری");
      toast.error(err.message || "خطا در بروزرسانی اطلاعات کاربری");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-100 p-6 shadow-sm space-y-6">
      <div className="pb-3 border-b border-slate-100">
        <h3 className="font-extrabold text-[#004e75] text-base sm:text-lg">تنظیمات پروفایل کاربری</h3>
      </div>

      <form onSubmit={handleUpdateProfile} className="space-y-6">
        {profileSuccess && (
          <div className="bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-2xl p-4 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 shrink-0" />
            <p className="text-xs font-bold">پروفایل کاربری شما با موفقیت بروزرسانی شد.</p>
          </div>
        )}

        {profileError && (
          <div className="bg-red-50 text-red-700 border border-red-100 rounded-2xl p-4 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p className="text-xs font-bold">{profileError}</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">نام و نام خانوادگی</label>
            <input
              type="text"
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="w-full px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#219ebc] focus:ring-2 focus:ring-[#219ebc]/20 transition-all duration-200 font-bold bg-slate-50/50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600">شماره موبایل</label>
            <input
              type="tel"
              value={profileForm.mobile}
              onChange={(e) => setProfileForm({ ...profileForm, mobile: e.target.value })}
              className="w-full px-4 py-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#219ebc] focus:ring-2 focus:ring-[#219ebc]/20 transition-all duration-200 font-bold bg-slate-50/50"
              dir="ltr"
            />
          </div>
        </div>

        <Button type="submit" disabled={isUpdating} className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-extrabold px-6 py-5 rounded-xl transition-all">
          {isUpdating ? "در حال ثبت تغییرات..." : "ثبت و بروزرسانی تغییرات"}
        </Button>
      </form>
    </div>
  );
}
