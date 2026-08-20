# 🎬 Video Uploading, HLS Transcoding & Course Lesson Management System Plan

سند جامع و فازبندی‌شده برای پیاده‌سازی **زیرسیستم اختصاصی آپلود و انکودینگ هوشمند ویدیوها (FFmpeg + HLS AES-128)** و **استودیوی کامل مدیریت سرفصل‌ها و جلسات دوره (Advanced Chapter & Lesson Builder)** در سامانه «جهت» (`jahat`).

---

## ۱. تحلیل وضعیت فعلی و نیازمندی‌ها (Current State & Gap Analysis)

### چالش‌های سیستم قبلی:
1. **عدم وجود سیستم آپلود مستقیم و پردازش ویدیو:** ویدیوها صرفاً به عنوان یک رشته URL ساده ذخیره می‌شدند و پردازش تبدیل فرمت، تولید کیفیت‌های مختلف (Adaptive Bitrate Streaming - ABR)، تکه‌تکه کردن به سگمنت‌های HLS (`.m3u8` و `.ts`) و رمزنگاری امنیتی AES-128 وجود نداشت.
2. **ناقص بودن مدیریت سرفصل‌ها و جلسات در فرم دوره:** فیلد `syllabus` در فرم دوره تنها امکان ثبت عنوان و مدت‌زمان را می‌داد و فاقد امکاناتی مانند بارگذاری ویدیوی جلسه، تعیین وضعیت رایگان/قفل بودن، آپلود جزوه ضمیمه، تعیین وضعیت پردازش ویدیو، مرتب‌سازی با کشیدن و رها کردن (Drag & Drop Reordering) و اتصال به استودیوی کوییز درون ویدیو بود.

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
1. **آپلود مستقیم با S3 Presigned Direct / Multipart Upload:**
   - برای فایل‌های حجیم ویدیویی (چند گیگابایتی)، کلاینت ابتدا درخواست URL موقت امضاشده می‌کند و فایل را بدون اشغال ترافیک سرور Next.js مستقیماً به استوریج S3/MinIO می‌فرستد (با پشتیبانی از توقف و ادامه مجدد Chunked Upload).
2. **صف پردازش پس‌زمینه با Redis و BullMQ:**
   - تسک‌های تبدیل فرمت در صف `video-transcoding-queue` قرار می‌گیرند تا مصرف CPU/GPU سرور مدیریت شود و سرور مسدود (Block) نشود.
3. **موتور انکودینگ FFmpeg با پشتیبانی از HLS Encryption:**
   - تولید کیفیت‌های چندگانه ۱۰۸۰، ۷۲۰، ۴۸۰ و ۳۶۰ با کدک H.264/AAC.
   - رمزنگاری هر سگمنت (`.ts`) با کلید تصادفی ۱۶ بایتی اختصاصی.
   - درج تگ `#EXT-X-KEY:METHOD=AES-128,URI="https://api.jahat.ir/api/v1/media/key?assetId=..."` در ابتدای پلی‌لیست مستر.
4. **تولید خودکار تامبنیل‌ها و پوستر پیش‌نمایش:**
   - تولید خودکار فریم تصویر شاخص و پوستر با کیفیت بالا از ویدیو با `ffmpeg`.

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
  originalFilename String        @map("original_filename")
  rawS3Key        String?        @map("raw_s3_key") // Temporary upload path
  hlsMasterUrl    String?        @map("hls_master_url") // Production .m3u8 playlist path
  thumbnailUrl    String?        @map("thumbnail_url") // Generated poster image
  storyboardVttUrl String?       @map("storyboard_vtt_url") // Scrubber preview VTT
  durationSec     Int            @default(0) @map("duration_sec")
  fileSize        BigInt         @default(0) @map("file_size")
  resolutions     String[]       @default([]) // ["360p", "480p", "720p", "1080p"]
  status          VideoStatus    @default(DRAFT)
  encodingProgress Int           @default(0) @map("encoding_progress") // 0 to 100%
  errorMessage    String?        @map("error_message")
  encryptionKey   MediaKey?
  lesson          CourseLesson?  @relation(fields: [lessonId], references: [id], onDelete: SetNull)
  lessonId        String?        @unique @map("lesson_id")
  createdAt       DateTime       @default(now()) @map("created_at")
  updatedAt       DateTime       @updatedAt @map("updated_at")

  @@index([status])
}

model MediaKey {
  id           String      @id @default(cuid())
  assetId      String      @unique @map("asset_id")
  rawKeyHex    String      @map("raw_key_hex") // 16-byte hex AES-128 key
  asset        MediaAsset  @relation(fields: [assetId], references: [id], onDelete: Cascade)
  createdAt    DateTime    @default(now()) @map("created_at")
}
```

مدل `CourseLesson` نیز با فیلدهای زیر ارتقا یافت:
- `isFreePreview`: امکان مشاهده رایگان جلسه برای کاربران بدون خرید.
- `attachmentUrl`: جزوه یا فایل تمرین ضمیمه جلسه.
- `mediaAsset`: ارتباط یک‌به‌یک با مدل فایل ویدیوی انکودشده.

---

## ۴. استودیوی اختصاصی ساخت سرفصل و جلسات دوره (Course Chapter & Lesson Studio)

استودیوی اختصاصی در آدرس `/admin/courses/[id]/curriculum` با مؤلفه‌های زیر پیاده‌سازی شد:

### قابلیت‌های استودیوی جلسات (Curriculum Builder):
1. **مدیریت ساختار سلسله‌مراتبی سرفصل‌ها (Chapters):**
   - افزودن، ویرایش، حذف و تغییر سرفصل‌ها با ذخیره‌سازی ترتیبی.
   - نمایش مجموع زمان و تعداد جلسات هر سرفصل به صورت زنده.
2. **مدیریت پیشرفته جلسات (Lessons):**
   - **مرتب‌سازی با Drag & Drop:** جابجایی ترتیبی جلسات با `@dnd-kit`.
   - **آپلودر اختصاصی ویدیو (`VideoAssetUploader`):** نمایش درصد آپلود، وضعیت انکودینگ (در صف، در حال پردازش، آماده پخش HLS AES-128).
   - **پیش‌نمایش زنده ویدیو:** امکان پخش و بررسی ویدیوی تبدیل‌شده با کیفیت‌های گوناگون.
   - **تنظیمات دسترسی جلسه:** علامت‌گذاری به عنوان «پیش‌نمایش رایگان» (Free Preview) جهت جذب خریداران.
   - **پیوست‌های آموزشی:** آپلود فایل‌های PDF، اسلایدها و کدهای نمونه برای هر جلسه.
   - **دکمه دسترسی سریع به استودیوی تعاملی:** پرش مستقیم به صفحه طراحی کوئیزهای درون ویدیو (`/admin/lessons/[id]/interactive`).

---

## ۵. چک‌لیست تسک‌های اجرایی (Implementation Checklist)

### 🎛️ فاز ۱: زیرساخت آپلود و پردازش ویدیو (Video Processing Backend)
- [x] ارتقای مدل‌های `MediaAsset`، `MediaKey` و `CourseLesson` در `prisma/schema.prisma`.
- [x] توسعه رووت درخواست لینک مستقیم و چندبخشی آپلود S3 Presigned URL در `src/app/api/v1/media/upload-url/route.ts`.
- [x] راه‌اندازی ورکر پردازش و انکودینگ با **BullMQ** و **FFmpeg** در `src/lib/services/video-transcoder.ts`.
- [x] پیاده‌سازی متد تولید کلید رمزنگاری AES-128 و تولید پلی‌لیست‌های HLS ایمن در ورکر.
- [x] پیاده‌سازی API پایش پیشرفت انکودینگ و صف در `src/app/api/v1/media/encode/route.ts`.
- [x] پیاده‌سازی رووت احراز هویت توزیع کلید استریم در `src/app/api/v1/media/key/route.ts`.

### 🏗️ فاز ۲: استودیوی اختصاصی سرفصل‌ها و جلسات (Course Curriculum Studio)
- [x] توسعه API جامع مدیریت سرفصل‌ها و جلسات در `src/app/api/admin/courses/[id]/curriculum/route.ts`.
- [x] طراحی کامپوننت گرافیکی مدیریت سرفصل‌ها و جلسات (`src/components/admin/curriculum-builder.tsx`).
- [x] پیاده‌سازی امکان درگ اند دراپ (Sortable DnD) با `@dnd-kit` برای مرتب‌سازی جلسات آموزشی.
- [x] ساخت کامپوننت آپلود مستقیم ویدیوی جلسه با نوار پیشرفت و پایش استیت انکودینگ (`src/components/admin/video-asset-uploader.tsx`).
- [x] افزودن فیلدهای دسترسی رایگان (`isFreePreview`)، فایل ضمیمه (`attachmentUrl`) و خلاصه جلسه.
- [x] اتصال صفحه سرفصل‌ها به ناوبری دوره‌ها در پنل ادمین (`/admin/courses/[id]/curriculum`).

### 🔄 فاز ۳: یکپارچه‌سازی با پلیر و مستندات
- [x] به‌روزرسانی اسناد `web.md` و `admin.md` جهت تطبیق با استودیوی سرفصل‌ها و سیستم انکودینگ ویدیو.
- [x] تست صحت کدهای پیاده‌سازی‌شده و همگام‌سازی با ساختار دیتابیس و پنل مدیریت.
