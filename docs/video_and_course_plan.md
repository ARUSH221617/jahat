# 🎬 Video Uploading, HLS Transcoding & Course Lesson Management System Plan

سند جامع و فازبندی‌شده برای پیاده‌سازی **زیرسیستم اختصاصی آپلود و انکودینگ هوشمند ویدیوها (FFmpeg + HLS AES-128)** و **استودیوی کامل مدیریت سرفصل‌ها و جلسات دوره (Advanced Chapter & Lesson Builder)** در سامانه «جهت» (`jahat`).

---

## ۱. تحلیل وضعیت فعلی و نیازمندی‌ها (Current State & Gap Analysis)

### چالش‌های سیستم فعلی:
1. **عدم وجود سیستم آپلود مستقیم و پردازش ویدیو:** در حال حاضر ویدیوها صرفاً به عنوان یک رشته URL ساده ذخیره می‌شوند و پردازش تبدیل فرمت، تولید کیفیت‌های مختلف (Adaptive Bitrate Streaming - ABR)، تکه‌تکه کردن به سگمنت‌های HLS (`.m3u8` و `.ts`) و رمزنگاری امنیتی AES-128 وجود ندارد.
2. **ناقص بودن مدیریت سرفصل‌ها و جلسات در فرم دوره:** فیلد `syllabus` در فرم دوره تنها امکان ثبت عنوان و مدت‌زمان را می‌دهد و فاقد امکاناتی مانند بارگذاری ویدیوی جلسه، تعیین وضعیت رایگان/قفل بودن، آپلود جزوه ضمیمه، تعیین وضعیت پردازش ویدیو، مرتب‌سازی با کشیدن و رها کردن (Drag & Drop Reordering) و اتصال به استودیوی کوییز درون ویدیو است.

---

## ۲. معماری کامل پایپ‌لاین پردازش و انکودینگ ویدیو (Video Ingestion & Transcoding Pipeline)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          Video Upload & Encoding Flow                       │
│                                                                             │
│ 1. Admin/Instructor ───► Presigned Multipart Upload ───► S3 Raw Bucket      │
│                                                                 │           │
│                                                                 ▼           │
│ 2. Server API Route ───► Enqueue Job (BullMQ / Redis) ──► Background Worker │
│                                                                 │           │
│ 3. Worker (FFmpeg) ◄────────────────────────────────────────────┘           │
│    ├─► Step A: Probe Video (Resolution, Bitrate, Duration)                  │
│    ├─► Step B: Generate 16-Byte AES-128 Encryption Key                      │
│    ├─► Step C: Transcode to Multi-Bitrate HLS (1080p, 720p, 480p, 360p)     │
│    ├─► Step D: Generate Thumbnails / Storyboard WebVTT                      │
│    └─► Step E: Upload HLS Chunks to S3 Encrypted Storage                    │
│                                                                 │           │
│ 4. DB Status Update: PROCESSING ──► COMPLETED / FAILED ◄────────┘           │
│                                                                             │
│ 5. Client (Flutter/Web) ──► Request Stream ──► Signed Manifest & Key Check  │
└─────────────────────────────────────────────────────────────────────────────┘
```

### اجزای اصلی پایپ‌لاین:
1. **آپلود مستقیم با TUS / S3 Presigned Multipart Upload:**
   - برای فایل‌های حجیم ویدیویی (چند گیگابایتی)، کلاینت ابتدا درخواست URL موقت امضاشده می‌کند و فایل را بدون اشغال ترافیک سرور Next.js مستقیماً به استوریج موقت S3/MinIO می‌فرستد (با پشتیبانی از توقف و ادامه مجدد Chunked Upload).
2. **صف پردازش پس‌زمینه با Redis و BullMQ:**
   - تسک‌های تبدیل فرمت در صف `video-encoding-queue` قرار می‌گیرند تا مصرف CPU/GPU سرور مدیریت شود و سرور مسدود (Block) نشود.
3. **موتور انکودینگ FFmpeg با پشتیبانی از HLS Encryption:**
   - تولید کیفیت‌های چندگانه ۱۰۸۰، ۷۲۰، ۴۸۰ و ۳۶۰ با کدک H.264/AAC.
   - رمزنگاری هر سگمنت (`.ts`) با کلید تصادفی ۱۶ بایتی اختصاصی.
   - درج تگ `#EXT-X-KEY:METHOD=AES-128,URI="https://api.jahat.ir/api/v1/media/key?assetId=..."` در ابتدای پلی‌لیست مستر.
4. **تولید خودکار تامبنیل‌ها و تایم‌لاین بصری (Storyboard/VTT):**
   - تولید فریم‌های کوچک به ازای هر ۵ ثانیه جهت نمایش پیش‌نمایش تامبنیل روی نوار زمان پلیر (Thumbnail Scrubber).

---

## ۳. به‌روزرسانی مدل‌های دیتابیس (Prisma Schema Updates)

```prisma
enum VideoStatus {
  DRAFT
  UPLOADING
  QUEUED
  PROCESSING
  READY
  FAILED
}

model MediaAsset {
  id              String         @id @default(cuid())
  title           String?
  originalFilename String
  rawS3Key        String?        // Temporary upload path
  hlsMasterUrl    String?        // Production .m3u8 playlist path
  thumbnailUrl    String?        // Generated poster image
  storyboardVttUrl String?       // Scrubber preview VTT
  durationSec     Int            @default(0)
  fileSize        BigInt         @default(0)
  resolutions     String[]       @default([]) // ["360p", "480p", "720p", "1080p"]
  status          VideoStatus    @default(DRAFT)
  encodingProgress Int           @default(0) // 0 to 100%
  errorMessage    String?
  encryptionKey   MediaKey?
  lesson          CourseLesson?  @relation(fields: [lessonId], references: [id])
  lessonId        String?        @unique
  createdAt       DateTime       @default(now())
  updatedAt       DateTime       @updatedAt
}

model MediaKey {
  id           String      @id @default(cuid())
  assetId      String      @unique
  rawKeyHex    String      // 16-byte hex AES-128 key
  asset        MediaAsset  @relation(fields: [assetId], references: [id], onDelete: Cascade)
  createdAt    DateTime    @default(now())
}
```

مدل `CourseLesson` نیز با فیلدهای زیر ارتقا می‌یابد:
- `isFreePreview`: امکان مشاهده رایگان جلسه برای کاربران بدون خرید.
- `attachmentUrl`: جزوه یا فایل تمرین ضمیمه جلسه.
- `mediaAsset`: ارتباط یک‌به‌یک با مدل فایل ویدیوی انکودشده.

---

## ۴. استودیوی اختصاصی ساخت سرفصل و جلسات دوره (Course Chapter & Lesson Studio)

به جای فرم ساده قبلی، یک استودیوی اختصاصی با آدرس `/admin/courses/[id]/curriculum` ایجاد می‌شود:

### قابلیت‌های استودیوی جلسات (Curriculum Builder):
1. **مدیریت ساختار سلسله‌مراتبی سرفصل‌ها (Chapters):**
   - افزودن، ویرایش، حذف و تغییر ترتیب سرفصل‌ها با درگ اند دراپ.
   - نمایش مجموع زمان و تعداد جلسات هر سرفصل به صورت زنده.
2. **مدیریت پیشرفته جلسات (Lessons):**
   - **آپلودر اختصاصی ویدیو:** نمایش درصد آپلود، وضعیت انکودینگ (در صف، در حال پردازش ۲۰٪، آماده پخش).
   - **پیش‌نمایش زنده ویدیو:** امکان پخش و بررسی ویدیوی تبدیل‌شده با کیفیت‌های گوناگون.
   - **تنظیمات دسترسی جلسه:** علامت‌گذاری به عنوان «پیش‌نمایش رایگان» (Free Preview) جهت جذب خریداران.
   - **پیوست‌های آموزشی:** آپلود فایل‌های PDF، اسلایدها و کدهای نمونه برای هر جلسه.
   - **دکمه دسترسی سریع به استودیوی تعاملی:** پرش مستقیم به صفحه طراحی کوئیزهای درون ویدیو و فصول ویدیویی (`/admin/lessons/[id]/interactive`).

---

## ۵. چک‌لیست تسک‌های اجرایی (Implementation Checklist)

### 🎛️ فاز ۱: زیرساخت آپلود و پردازش ویدیو (Video Processing Backend)
- [ ] توسعه رووت درخواست لینک مستقیم آپلود S3 Presigned URL در `src/app/api/v1/media/upload-url/route.ts`.
- [ ] راه‌اندازی ورکر پردازش و انکودینگ با **BullMQ** و **FFmpeg** در `src/lib/services/video-transcoder.ts`.
- [ ] پیاده‌سازی متد تولید کلید رمزنگاری AES-128 و تولید پلی‌لیست‌های HLS ایمن در ورکر.
- [ ] پیاده‌سازی وب‌هوک/API به‌روزرسانی پیشرفت انکودینگ و ثبت وضعیت `READY` در دیتابیس.
- [ ] پیاده‌سازی رووت احراز هویت توزیع کلید استریم در `src/app/api/v1/media/key/route.ts`.

### 🏗️ فاز ۲: استودیوی اختصاصی سرفصل‌ها و جلسات (Course Curriculum Studio)
- [ ] طراحی کامپوننت گرافیکی مدیریت سرفصل‌ها و جلسات (`src/components/admin/curriculum-builder.tsx`).
- [ ] پیاده‌سازی امکان درگ اند دراپ (Sortable DnD) برای مرتب‌سازی فصول و جلسات آموزشی.
- [ ] ساخت کامپوننت آپلود مستقیم ویدیوی جلسه با نوار پیشرفت و پایش استیت انکودینگ.
- [ ] افزودن فیلدهای دسترسی رایگان (`isFreePreview`)، فایل ضمیمه (`attachmentUrl`) و خلاصه جلسه.
- [ ] اتصال صفحه سرفصل‌ها به ناوبری دوره‌ها در پنل ادمین (`/admin/courses/[id]/curriculum`).

### 🔄 فاز ۳: یکپارچه‌سازی با پلیر و مستندات
- [ ] به‌روزرسانی اسناد `web.md` و `admin.md` جهت تطبیق با استودیوی سرفصل‌ها و سیستم انکودینگ ویدیو.
- [ ] تست کامل پایپ‌لاین آپلود فایل سنگین تا تولید استریم HLS و پخش در پلیر.
