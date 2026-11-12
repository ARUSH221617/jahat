---
name: jahat-server-deploy
description: >
  Automated zero-downtime deployment, fast sync, stage monitoring, log streaming,
  and pre-deploy Supabase database snapshot management for the Jahat production server (195.254.165.149).
  Guarantees uninterrupted web availability (Vercel-like), graceful container swapping, and DB safety.
---

# Jahat Server Deployment & Lifecycle Management Skill (`jahat-server-deploy`)

این مهارت چرخه کامل انتشار، به‌روزرسانی بدون قطعی، همگام‌سازی، نظارت مرحله‌به‌مرحله و پشتیبان‌گیری از دیتابیس را بر روی سرور پروداکشن «جهت» (`195.254.165.149`) مدیریت می‌کند.

---

## ۱. زمان استفاده از این مهارت (When to Use)

- **انتشار تغییرات و دیپلوی نسخه جدید:** پس از اعمال تغییرات در کدهای وب‌پورتال Next.js، کامپوننت‌ها یا سرویس ترنسکودر.
- **همگام‌سازی سریع بدون بیلد سنگین:** هنگامی که فقط کدهای فرانت‌اند (`apps/web/src`) یا فایل‌های استاتیک اصلاح شده‌اند.
- **بررسی مرحله و سلامت سرور:** بررسی اینکه فرآیند دیپلوی در کدام مرحله است یا کانتینرها در چه وضعیتی هستند.
- **مشاهده لاگ‌های زنده سرور:** رصد خطاها یا پاسخ‌های سرور حین کاربری آنلاین.
- **پشتیبان‌گیری خودکار (Snapshot):** قبل از اعمال هرگونه DDL یا دیپلوی سنگین روی دیتابیس سوپابیس.

---

## ۲. گارانتی عدم قطعی (Zero-Downtime Guarantee)

این مهارت از الگوی سوئیچ روان کانتینر مشابه Vercel استفاده می‌کند:
1. **کانتینر زنده دست‌نخورده می‌ماند:** حین انجام مراحل آپلود و کامپایل بیلد ایمیج جدید در پس‌زمینه، کانتینر فعلی روی پورت ۳۰۰۰ به تمام درخواست‌های کاربران پاسخ می‌دهد.
2. **محافظت در برابر خطای بیلد:** اگر کامپایل کد یا ساخت ایمیج با خطا مواجه شود، کانتینر قبلی هرگز متوقف نشده و لاگ خطای کامپایل استریم می‌شود.
3. **سوئیچ مشروط به سلامت:** تنها پس از اتمام موفق بیلد و اعتبارسنجی پاسخ `HTTP 200` از اندپوینت تست سلامت (`/courses`)، کانتینر جدید جایگزین کانتینر قدیمی می‌شود.

---

## ۳. اسکریپت کمکی و زیردستورات CLI

موتور اجرایی این مهارت در مسیر زیر قرار دارد:
`python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py <subcommand> [flags]`

### ۳.۱. پشتیبان‌گیری از دیتابیس (`backup`)
یک اسنپ‌شات کامل از دیتابیس سوپابیس با استفاده از ابزار استاندارد `pg_dump` در قالب فایل فشرده `.sql.gz` روی سرور و لوکال (`backups/`) ذخیره می‌کند:
```bash
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py backup
# یا تعیین مسیر خروجی دلخواه:
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py backup --output backups/custom_db.sql.gz
```

### ۳.۲. دیپلوی کامل بدون قطعی (`deploy`)
فرآیند جامع انتشار شامل بکاپ امن پیش‌فرض، آپلود با نوار پیشرفت، بیلد پس‌زمینه، سوئیچ ایمن و تست سلامت:
```bash
# دیپلوی پورتال وب (پیش‌فرض همراه با بکاپ):
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py deploy

# دیپلوی هر دو سرویس (وب + ترنسکودر):
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py deploy --service all

# دیپلوی سریع بدون بکاپ مجدد:
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py deploy --no-backup

# دیپلوی بدون استفاده از کش داکر:
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py deploy --no-cache
```

### ۳.۳. همگام‌سازی سریع (`sync`)
انتقال فوری فایل‌های تغییر یافته بدون نیاز به فشرده‌سازی کل مونو‌ریپو:
```bash
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py sync
```

### ۳.۴. ارزیابی مرحله دیپلوی (`stage`)
تحلیل لحظه‌ای سرور در قالب ۴ مرحله کلیدی:
1. انتقال و استخراج فایل‌ها (File Transfer & Extraction)
2. کامپایل بیلد داکر (Docker Build in Progress)
3. راه‌اندازی کانتینرها (Containers Starting)
4. دیپلوی تکمیل و پایدار (Deployed & Healthy)
```bash
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py stage

# خروجی JSON برای پردازش ماشینی:
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py stage --json
```

### ۳.۵. استریم لاگ‌های زنده (`logs`)
مشاهده لاگ‌های زنده داکر به صورت لحظه‌ای (توقف با `Ctrl + C`):
```bash
# لاگ‌های وب:
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py logs

# لاگ‌های ترنسکودر:
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py logs --service transcoder --lines 100
```

### ۳.۶. بررسی سلامت و بازگشت اضطراری (`health` & `rollback`)
```bash
# بررسی سریع پورت‌های ۳۰۰۰، ۳۰۰۵ و ۲۰۱۲۸:
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py health

# ری‌استارت کانتینر به آخرین وضعیت پایدار:
python .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py rollback --service web
```

---

## ۴. میانبرهای ثبت‌شده در مونو‌ریپو (`package.json`)

برای سهولت توسعه‌دهنده، دستورات زیر مستقیماً در روت مونو‌ریپو فعال هستند:
- `pnpm deploy:server`: دیپلوی کامل با بکاپ
- `pnpm deploy:server:quick`: همگام‌سازی سریع
- `pnpm deploy:server:stage`: بررسی دقیق مرحله دیپلوی
- `pnpm deploy:server:logs`: مشاهده لاگ‌های زنده
- `pnpm deploy:server:backup`: تهیه بکاپ دستی

---

## ۵. پروتکل مدیریت خطاها (Error Handling Protocol)

1. **خطای بکاپ:** در صورت قطعی شبکه یا خطای بکاپ، دیپلوی فوراً متوقف شده و از کاربر تاییدیه می‌خواهد. هرگز بدون هشدار پیش نمی‌رود.
2. **خطای اتصال SSH:** اسکریپت با ۳ بار تلاش مجدد بر پایه Exponential Backoff (فواصل ۲، ۴ و ۸ ثانیه‌ای) از افت‌های موقت سوکت ویندوز جلوگیری می‌کند.
3. **شکست بیلد:** در صورت خطای بیلد در کدهای سورس، کانتینر فعلی سایت آنلاین می‌ماند تا قطعی رخ ندهد و لاگ خطا نمایش داده می‌شود.
