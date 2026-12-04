"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { CheckCircle, AlertCircle, Camera, Loader2 } from "lucide-react";
import Image from "next/image";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { uploadFile } from "@/lib/upload-client";

interface InitialProfile {
  name: string;
  mobile: string;
  avatar: string;
}

export default function SettingsClient({ initialData }: { initialData: InitialProfile }) {
  const router = useRouter();
  const { update: updateSession } = useSession();

  const [profileForm, setProfileForm] = useState({
    name: initialData.name,
    mobile: initialData.mobile,
    avatar: initialData.avatar,
  });
  const [isUploading, setIsUploading] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState("");

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess(false);
    setIsUpdating(true);

    try {
      const res = await apiFetch("/api/user/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: profileForm.name,
          mobile: profileForm.mobile,
          avatar: profileForm.avatar,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در بروزرسانی اطلاعات کاربری");
      }

      setProfileSuccess(true);
      toast.success("اطلاعات کاربری با موفقیت بروزرسانی شد");
      
      // Update NextAuth session and refresh server component tree smoothly without page reload
      await updateSession?.({
        name: data.user?.name,
        avatar: data.user?.avatar,
      });
      router.refresh();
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

        <div className="flex flex-col items-center gap-4 pb-4 border-b border-slate-100">
          <div className="relative w-24 h-24 rounded-full group overflow-hidden border-2 border-slate-200">
            {profileForm.avatar ? (
              <Image
                src={profileForm.avatar}
                alt="Avatar"
                width={96}
                height={96}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-400">
                <Camera className="w-8 h-8" />
              </div>
            )}
            {isUploading && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            )}
            <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[10px] font-bold cursor-pointer transition-opacity">
              <span>تغییر تصویر</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={isUploading}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setIsUploading(true);
                  try {
                    const { url } = await uploadFile(file);
                    setProfileForm(prev => ({ ...prev, avatar: url }));
                    toast.success("تصویر با موفقیت بارگذاری شد");
                  } catch (err: any) {
                    toast.error(err.message || "خطا در بارگذاری تصویر");
                  } finally {
                    setIsUploading(false);
                  }
                }}
              />
            </label>
          </div>
          <span className="text-xs text-slate-400 font-semibold">تصویر پروفایل (فرمت‌های رایج تصویر)</span>
        </div>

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

        <Button type="submit" disabled={isUpdating} className="bg-[#219ebc] hover:bg-[#1a8da9] text-white font-extrabold px-6 py-5 rounded-xl transition-all cursor-pointer">
          {isUpdating ? "در حال ثبت تغییرات..." : "ثبت و بروزرسانی تغییرات"}
        </Button>
      </form>
    </div>
  );
}
