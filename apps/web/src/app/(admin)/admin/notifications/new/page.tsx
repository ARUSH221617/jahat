"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/admin/card";
import { Label } from "@/components/ui/admin/label";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Button } from "@/components/ui/admin/button";
import { toast } from "sonner";
import ImageUpload from "@/components/ui/admin/image-upload";

interface UserOption {
  id: string;
  name?: string;
  mobile: string;
}

export default function NewNotificationPage() {
  const router = useRouter();
  const [target, setTarget] = useState<"all" | "single">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserOption | null>(null);
  const [type, setType] = useState<"NOTIFICATION" | "PUSH" | "BOTH">("BOTH");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("");
  const [image, setImage] = useState("");
  const [loading, setLoading] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  // Query users when query changes
  useEffect(() => {
    if (target !== "single" || searchQuery.length < 2) {
      setUsers([]);
      return;
    }

    const timer = setTimeout(() => {
      fetch(`/api/admin/users?search=${searchQuery}&limit=10`)
        .then((res) => res.json())
        .then((data) => {
          setUsers(data.users || []);
          setUserDropdownOpen(true);
        })
        .catch(() => {});
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, target]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (target === "single" && !selectedUser) {
      toast.error("لطفاً یک کاربر انتخاب کنید.");
      return;
    }
    if (!title.trim() || !body.trim()) {
      toast.error("عنوان و متن پیام الزامی هستند.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: target === "all" ? "all" : selectedUser?.id,
          type,
          title,
          body,
          url: url.trim() || undefined,
          image: image.trim() || undefined,
        }),
      });

      if (response.ok) {
        toast.success("اعلان با موفقیت ایجاد و ارسال شد.");
        router.push("/admin/notifications");
      } else {
        const data = await response.json();
        toast.error(data.error || "خطا در ارسال اعلان.");
      }
    } catch (err) {
      console.error(err);
      toast.error("خطایی رخ داده است.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="text-right">ارسال اعلان جدید</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6 text-right" dir="rtl">
            {/* Target Audience */}
            <div className="space-y-2">
              <Label className="font-bold">مخاطبین هدف</Label>
              <select
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value as any);
                  setSelectedUser(null);
                  setSearchQuery("");
                }}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
              >
                <option value="all">ارسال به همه کاربران (Broadcast)</option>
                <option value="single">ارسال به کاربر خاص</option>
              </select>
            </div>

            {/* Single User search combobox */}
            {target === "single" && (
              <div className="space-y-2 relative">
                <Label className="font-bold">جستجوی کاربر (نام یا شماره موبایل)</Label>
                <Input
                  type="text"
                  placeholder="حداقل دو کاراکتر وارد کنید..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (selectedUser) setSelectedUser(null);
                  }}
                  className="w-full text-right"
                />
                
                {selectedUser && (
                  <div className="mt-2 text-sm text-green-600 font-bold bg-green-50 p-2 rounded-md border border-green-200">
                    کاربر انتخاب شده: {selectedUser.name || "بدون نام"} ({selectedUser.mobile})
                  </div>
                )}

                {userDropdownOpen && users.length > 0 && !selectedUser && (
                  <div className="absolute z-10 w-full bg-white border rounded-md mt-1 shadow-lg max-h-48 overflow-y-auto divide-y">
                    {users.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        className="w-full p-2.5 text-right hover:bg-slate-50 text-sm block"
                        onClick={() => {
                          setSelectedUser(u);
                          setSearchQuery(`${u.name || "بدون نام"} (${u.mobile})`);
                          setUserDropdownOpen(false);
                        }}
                      >
                        {u.name || "بدون نام"} ({u.mobile})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Delivery Channels */}
            <div className="space-y-2">
              <Label className="font-bold">نوع ارسال</Label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
              >
                <option value="BOTH">هر دو (درون برنامه و پوش نوتیفیکیشن)</option>
                <option value="NOTIFICATION">فقط درون برنامه (SSE)</option>
                <option value="PUSH">فقط پوش نوتیفیکیشن (Web Push)</option>
              </select>
            </div>

            {/* Title */}
            <div className="space-y-2">
              <Label className="font-bold">عنوان پیام</Label>
              <Input
                type="text"
                placeholder="عنوان اعلان را وارد کنید..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="text-right"
              />
            </div>

            {/* Body */}
            <div className="space-y-2">
              <Label className="font-bold">متن پیام</Label>
              <Textarea
                placeholder="متن اعلان را وارد کنید..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                required
                className="text-right h-24"
              />
            </div>

            {/* URL */}
            <div className="space-y-2">
              <Label className="font-bold">لینک ارجاع (اختیاری)</Label>
              <Input
                type="text"
                placeholder="https://jahatedu.ir/courses/..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="text-left"
                dir="ltr"
              />
            </div>

            {/* Image */}
            <div className="space-y-2 text-right">
              <Label className="font-bold">تصویر اعلان (اختیاری)</Label>
              <ImageUpload value={image} onChange={setImage} />
            </div>

            {/* Submit */}
            <div className="flex items-center justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => router.push("/admin/notifications")}>
                انصراف
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "در حال ارسال..." : "ارسال اعلان"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
