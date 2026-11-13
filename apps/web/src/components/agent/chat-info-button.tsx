"use client";

import {
  Info,
  Layers,
  Sparkles,
  BookOpen,
  Headphones,
  ShoppingBag,
  Ticket,
  MessageSquare,
  Video,
  Bell,
  Users,
  Settings,
  ShieldCheck,
  Zap,
  Database,
} from "lucide-react";
import { Button } from "@/components/agent/ui/button";
import { Badge } from "@/components/ui/admin/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/agent/ui/scroll-area";

export function ChatInfoButton() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="order-3 h-8 gap-1.5 px-3 text-xs font-medium md:ml-auto md:flex shadow-xs hover:border-primary/40 transition-colors"
        >
          <Info className="w-3.5 h-3.5 text-primary" />
          <span>قابلیت‌های دستیار (v2.0)</span>
          <Badge variant="secondary" className="text-[10px] font-mono px-1.5 py-0 bg-primary/10 text-primary border-primary/20">
            v2.0
          </Badge>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl max-h-[85vh] p-0 overflow-hidden font-sans" dir="rtl">
        <DialogHeader className="p-6 pb-4 border-b border-border/40 text-right">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  قابلیت‌ها و جعبه‌ابزار ایجنت هوشمند جهت (نسخه ۲.۰)
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  راهنمای ابزارهای خودکار و دسترسی‌های مدیریتی فعال در پلتفرم جهت
                </DialogDescription>
              </div>
            </div>
            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs">
              پلتفرم کامل v2.0
            </Badge>
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* 1. Autonomous AI Editorial Planner & Pipeline */}
            <div className="p-4 rounded-2xl bg-card border border-border/60 shadow-xs space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Sparkles className="w-4 h-4 text-purple-500" />
                <span>پلنر و پایپ‌لاین تولید خودکار (v2.0)</span>
              </div>
              <ul className="space-y-1.5 text-muted-foreground pr-4 list-disc leading-relaxed">
                <li>
                  <strong className="text-foreground">تقویم محتوایی هوشمند:</strong> برنامه‌ریزی تقویم هفتگی و چندماهه با تحلیل ترندها و کلمات کلیدی (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createScheduledPlan</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readScheduledPosts</code>).
                </li>
                <li>
                  <strong className="text-foreground">اجرای پایپ‌لاین ۱۵ مرحله‌ای:</strong> راه‌اندازی فرآیند تولید کامل مقاله با تحقیق عمیق، راستی‌آزمایی، ارزیابی کیفیت ۱۲ بعدی و سئو (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">triggerScheduledPost</code>).
                </li>
                <li>
                  <strong className="text-foreground">رصدخانه فرآیندها:</strong> مشاهده لاگ زنده، مراحل اجرایی، توکن‌های مصرفی و هزینه‌ها (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readGenerationRuns</code>).
                </li>
                <li>
                  <strong className="text-foreground">بررسی تحریریه:</strong> مدیریت و بازبینی درخواست‌های آماده تایید یا رد (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readPostActions</code>).
                </li>
              </ul>
            </div>

            {/* 2. Courses & Multimedia Learning */}
            <div className="p-4 rounded-2xl bg-card border border-border/60 shadow-xs space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Layers className="w-4 h-4 text-blue-500" />
                <span>دوره‌ها، فصل‌ها و ویدیوها</span>
              </div>
              <ul className="space-y-1.5 text-muted-foreground pr-4 list-disc leading-relaxed">
                <li>
                  <strong className="text-foreground">مدیریت جامع دوره‌ها:</strong> ساخت، ویرایش و مشاهده دوره‌ها همراه با ساخت هوشمند تصویر کاور (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createCourse</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">updateCourse</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readCourses</code>).
                </li>
                <li>
                  <strong className="text-foreground">مدیریت رسانه و استریم:</strong> پایش وضعیت فایل‌های ویدیویی، صف تبدیل FFmpeg و لینک‌های استریم HLS (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readMediaAssets</code>).
                </li>
                <li>
                  <strong className="text-foreground">دسته‌بندی و پایه‌های تحصیلی:</strong> تعریف و ویرایش پایه‌های درسی و موضوعات (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createCategory</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createGrade</code>).
                </li>
              </ul>
            </div>

            {/* 3. Digital Store & Orders */}
            <div className="p-4 rounded-2xl bg-card border border-border/60 shadow-xs space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <ShoppingBag className="w-4 h-4 text-emerald-500" />
                <span>فروشگاه محصولات دیجیتال و سفارشات</span>
              </div>
              <ul className="space-y-1.5 text-muted-foreground pr-4 list-disc leading-relaxed">
                <li>
                  <strong className="text-foreground">کتاب‌های الکترونیکی و PDF:</strong> ساخت و مدیریت کتاب‌ها و فایل‌های آموزشی (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createBook</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">updateBook</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readBooks</code>).
                </li>
                <li>
                  <strong className="text-foreground">پادکست‌های صوتی:</strong> ثبت و لیست اپیزودهای صوتی و پادکست‌ها (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createPodcast</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readPodcasts</code>).
                </li>
                <li>
                  <strong className="text-foreground">تراکنش‌ها و خریدها:</strong> مشاهده سفارشات، فاکتورها و وضعیت پرداخت کاربران (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readOrders</code>).
                </li>
                <li>
                  <strong className="text-foreground">کدهای تخفیف:</strong> ایجاد کوپن‌های تخفیف درصدی و محدودیت استفاده (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createCoupon</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readCoupons</code>).
                </li>
              </ul>
            </div>

            {/* 4. Community, Moderation & Notifications */}
            <div className="p-4 rounded-2xl bg-card border border-border/60 shadow-xs space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <MessageSquare className="w-4 h-4 text-amber-500" />
                <span>تعاملات، نظرات و اعلانات</span>
              </div>
              <ul className="space-y-1.5 text-muted-foreground pr-4 list-disc leading-relaxed">
                <li>
                  <strong className="text-foreground">مدیریت و تعدیل دیدگاه‌ها:</strong> تایید، رد یا حذف نظرات کاربران در دوره‌ها و وبلاگ (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readComments</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">moderateComment</code>).
                </li>
                <li>
                  <strong className="text-foreground">ارسال اعلانات پوش:</strong> ارسال پیام‌های همگانی یا اختصاصی به کاربران پلتفرم (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createNotification</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readNotifications</code>).
                </li>
                <li>
                  <strong className="text-foreground">نظرات و رضایت مخاطبان:</strong> مدیریت تجربیات و رضایت کاربران (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readTestimonials</code>, <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createTestimonial</code>).
                </li>
                <li>
                  <strong className="text-foreground">پیام‌های تماس:</strong> مشاهده فرم‌های تماس ارسالی مخاطبان (<code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readContacts</code>).
                </li>
              </ul>
            </div>

            {/* 5. Users, Brand Memory & System */}
            <div className="p-4 rounded-2xl bg-card border border-border/60 shadow-xs space-y-2.5 md:col-span-2">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Settings className="w-4 h-4 text-sky-500" />
                <span>کاربران، حافظه برند و تنظیمات سیستم</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-muted-foreground">
                <div>
                  <p className="font-bold text-foreground mb-1">مدیریت کاربران:</p>
                  <p>ایجاد، ویرایش، تغییر شماره و سطح دسترسی (Admin, Writer, User) با <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readUsers</code> و <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createUser</code>.</p>
                </div>
                <div>
                  <p className="font-bold text-foreground mb-1">حافظه برند هوش مصنوعی:</p>
                  <p>ثبت اصول لحن، خط‌مشی‌ها و دانش اختصاصی برند جهت تولید محتوا با <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readBrandMemories</code> و <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">createBrandMemory</code>.</p>
                </div>
                <div>
                  <p className="font-bold text-foreground mb-1">تنظیمات سراسری:</p>
                  <p>مشاهده و ویرایش پارامترهای باکت S3/MinIO، ارائه‌دهندگان AI، درگاه پرداخت و متغیرهای سیستم با <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readSettings</code> و <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">updateSetting</code>.</p>
                </div>
              </div>
            </div>

            {/* 6. Backup & Disaster Recovery (DR) */}
            <div className="p-4 rounded-2xl bg-card border border-border/60 shadow-xs space-y-2.5 md:col-span-2">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Database className="w-4 h-4 text-emerald-500" />
                <span>پشتیبان‌گیری سازمانی و بازیابی پس از بحران (DR Cockpit)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-muted-foreground">
                <div>
                  <p className="font-bold text-foreground mb-1">رادار سلامت و تله‌متری:</p>
                  <p>بررسی وضعیت زنده RPO، آرشیو WAL و تطابق 3-2-1-1-0 با <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readBackupTelemetry</code> و مشاهده نسخه‌های پیشین با <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readBackups</code>.</p>
                </div>
                <div>
                  <p className="font-bold text-foreground mb-1">پشتیبان‌گیری و بررسی پیشرفته:</p>
                  <p>تهیه نسخه پشتیبان آنی با <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">triggerBackup</code> و بررسی تشخیصی با انتخاب تفکیک‌شده جداول با <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">runCustomBackupCheck</code>.</p>
                </div>
                <div>
                  <p className="font-bold text-foreground mb-1">استودیوی آشوب و مانور DR:</p>
                  <p>اجرای مانور تست تاب‌آوری در سندباکس ایزوله، سنجش RTO و صدور گواهی سلامت با <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">runDrDrill</code> و بررسی متادیتای جداول با <code className="font-mono text-[11px] bg-muted/60 px-1 py-0.5 rounded">readBackupTables</code>.</p>
                </div>
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border/40 bg-muted/30 flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>عملیات‌های حساس و تغییرات پایگاه‌داده نیازمند دسترسی مدیریت (Admin) هستند.</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
