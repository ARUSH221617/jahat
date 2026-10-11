"use client";

import { Info } from "lucide-react";
import { Button } from "@/components/agent/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function ChatInfoButton() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          className="order-3 hidden bg-zinc-900 px-2.5 text-zinc-50 hover:bg-zinc-800 md:ml-auto md:flex md:h-fit dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Info size={16} />
          راهنما
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl text-start" dir="rtl">
        <DialogHeader className="text-start">
          <DialogTitle>قابلیت‌ها و ابزارهای دستیار هوشمند جهت</DialogTitle>
          <DialogDescription>
            راهنمای خدمات و ابزارهای در دسترس این دستیار برای یادگیری و مدیریت سامانه.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4 text-start">
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 font-medium text-foreground">مدیریت محتوا و وبلاگ</h3>
              <ul className="list-disc pr-5 text-sm text-muted-foreground space-y-1">
                <li>ایجاد، ویرایش و مشاهده مقالات (همراه با تولید خودکار تصویر شاخص).</li>
                <li>ثبت و مدیریت نظرات کاربران (Testimonials).</li>
              </ul>
            </div>

            <div>
              <h3 className="mb-2 font-medium text-foreground">مدیریت دوره‌های آموزشی</h3>
              <ul className="list-disc pr-5 text-sm text-muted-foreground space-y-1">
                <li>ایجاد، ویرایش و فهرست‌بندی دوره‌ها (با تولید کاور هوش مصنوعی).</li>
                <li>صدور و بررسی گواهینامه‌های پایان دوره دانش‌آموزان.</li>
              </ul>
            </div>

            <div>
              <h3 className="mb-2 font-medium text-foreground">مدیریت کاربران</h3>
              <ul className="list-disc pr-5 text-sm text-muted-foreground space-y-1">
                <li>ثبت کاربر جدید، ویرایش اطلاعات و تعیین نقش (دانش‌آموز، مدرس، مدیر).</li>
                <li>جستجو و فیلتر پیشرفته کاربران سامانه.</li>
              </ul>
            </div>

            <div>
              <h3 className="mb-2 font-medium text-foreground">تنظیمات و پیام‌ها</h3>
              <ul className="list-disc pr-5 text-sm text-muted-foreground space-y-1">
                <li>مشاهده و بروزرسانی تنظیمات عمومی سامانه.</li>
                <li>بررسی پیام‌های ارسالی فرم تماس با ما.</li>
              </ul>
            </div>

            <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
              <p>
                <strong>توجه:</strong> اجرای عملیات حساس مدیریتی نیازمند دسترسی مدیر (Admin) بوده و با تأیید نهایی انجام می‌پذیرد.
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
