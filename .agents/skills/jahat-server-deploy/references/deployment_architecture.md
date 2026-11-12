# Jahat Production Server & Deployment Architecture

## ۱. مشخصات سرور و ارتباطات
- **IP سرور:** `195.254.165.149`
- **کاربر پیش‌فرض:** `root`
- **پورت SSH:** `22`
- **مسیر پروژه روی سرور:** `/opt/jahat`
- **پوشه بکاپ‌ها روی سرور:** `/opt/jahat/backups`
- **پوشه بکاپ‌های محلی:** `d:\arush\jahat\backups`

---

## ۲. توپولوژی سرویس‌ها و پورت‌ها (Docker Compose)
فایل داکر کامپوز فعال سرور در `/opt/jahat/docker-compose.web.yml` قرار دارد و با `network_mode: host` پیکربندی شده است:

| سرویس | کانتینر داکر | پورت محلی سرور | دامنه اینترنتی (Nginx Reverse Proxy) | بررسی سلامت (Health Check) |
| :--- | :--- | :--- | :--- | :--- |
| **وب‌پورتال** | `jahat-web` | `3000` | `https://jahatedu.ir` | `GET http://127.0.0.1:3000/courses` (HTTP 200) |
| **ترنسکودر ویدیو** | `jahat-transcoder` | `3005` | `https://transcoder.jahatedu.ir` | `GET http://127.0.0.1:3005/health` (HTTP 200) |
| **گیت‌وی هوش مصنوعی** | `9router` | `20128` | - | `GET http://127.0.0.1:20128/` |

---

## ۳. پایگاه‌داده سوپابیس (Supabase PostgreSQL)
- **پروژه:** `ewhwxiuuqyuqdizvlqit`
- **Session Pooler (Direct / DDL / pg_dump):** `aws-0-eu-central-1.pooler.supabase.com:5432`
- **Transaction Pooler (Prisma ORM):** `aws-0-eu-central-1.pooler.supabase.com:6543`
- **بکاپ‌گیری:** از طریق ایمیج `postgres:16-alpine` در داکر سرور یا ابزار لوکال اجرا شده و خروجی در قالب فایل استاندارد فشرده `.sql.gz` تولید و در دو سطح سرور و لوکال نگهداری می‌شود.

---

## ۴. چرخه دیپلوی بدون قطعی (Zero-Downtime Pipeline)
1. **Pre-deploy Snapshot:** دریافت بکاپ زمان‌دار از دیتابیس سوپابیس.
2. **Package & SFTP Stream:** فشرده‌سازی فایل‌های ضروری مونو‌ریپو و آپلود به `/opt/jahat`.
3. **Background Build:** اجرای `docker compose -f docker-compose.web.yml build web` در پس‌زمینه در حالی که کانتینر قبلی فعال و در حال پاسخ به کاربران است.
4. **Health Verification:** در صورت اتمام موفق بیلد، کانتینر ری‌استارت شده و طی ۲۰ ثانیه تست سلامت `curl http://127.0.0.1:3000/courses` ارزیابی می‌شود.
5. **Rollback Safety:** در صورت هرگونه شکست در بیلد یا عدم پاسخگویی، کانتینر قبلی حفظ شده و لاگ خطای بیلد به ترمینال ایجنت استریم می‌شود.
