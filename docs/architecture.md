# 🏛️ Jahat Platform Architecture Specification (`architecture.md`)

> **Authoritative Technical Architecture, Monorepo Topology, Service Boundaries, Data Pipelines, and Inter-Service Protocols for the Jahat Educational Platform.**  
> *Consolidated Reference for Web, Mobile, Core API, AI Services, Video Transcoder, and Shared Packages.*

---

## ۱. مرور کلان و ساختار مونو‌ریپو (Monorepo Topology)

سامانه آموزشی «جهت» یک پلتفرم جامع یادگیری مفهومی، گیمیفای‌شده و چندسکویی (وب، موبایل و دسکتاپ) برای فراگیران و دانش‌آموزان فارسی‌زبان است. ساختار پروژه به صورت مونو‌ریپو با پکیج منیجر `pnpm` (نسخه ۱۰.x) و ارکستریتور `Turborepo` (نسخه ۲.x) سازمان‌دهی شده است.

```
jahat/
├── apps/
│   ├── web/                     # پورتال وب، داشبورد مدیریت و آموزش (Next.js 16 + React 19)
│   └── jahat_app/               # اپلیکیشن موبایل و دسکتاپ (Flutter 3.x / Dart 3.6)
├── server/
│   ├── core-api/                # سرور اصلی و پایگاه داده (Fastify 5 + Prisma ORM 6)
│   ├── ai-service/              # سرویس هوش مصنوعی و صف‌های یادگیری عمیق (Fastify 5 + BullMQ)
│   └── transcoder-worker/       # پردازشگر ویدیو و تبدیل HLS انکریپت‌شده (BullMQ + FFmpeg)
├── packages/
│   ├── api-contracts/           # مشخصات OpenAPI 3.0 و کلاینت تایپ‌شده SDK
│   ├── shared-types/            # مدل‌های مشترک دامنه، تایپ‌های DTO و اینام‌های فراگیر
│   └── config/                  # تنظیمات متمرکز لینتر، تایپ‌اسکریپت و پریتییر
├── db/                          # اسکریپت‌های سید (seed.ts) و مایگریشن‌های پایگاه داده
├── docs/                        # مستندات کلان و طراحی پلتفرم
│   ├── specs/                   # اسپک‌ها و استانداردهای تفصیلی ماژول‌ها
│   └── openapi.json             # مشخصات رسمی OpenAPI 3.0
├── pgdata/                      # حجم ذخیره‌سازی محلی دیتابیس PostgreSQL
└── pgdb/                        # والیوم پشتیبان پایگاه داده
```

---

## ۲. دیاگرام کلان معماری سامانه (System Architecture)

```mermaid
flowchart TD
    %% Styling
    classDef client fill:#e0f2fe,stroke:#0284c7,stroke-width:2px,color:#0369a1;
    classDef service fill:#f3e8ff,stroke:#9333ea,stroke-width:2px,color:#6b21a8;
    classDef worker fill:#ffedd5,stroke:#ea580c,stroke-width:2px,color:#c2410c;
    classDef data fill:#dcfce7,stroke:#16a34a,stroke-width:2px,color:#15803d;
    classDef external fill:#f1f5f9,stroke:#64748b,stroke-width:2px,color:#334155;
    classDef pkg fill:#fef9c3,stroke:#ca8a04,stroke-width:2px,color:#854d0e;

    %% Shared Packages
    subgraph Packages ["Shared Monorepo Packages (packages/)"]
        direction LR
        ApiContracts["packages/api-contracts\n(OpenAPI 3.0 Specs & Typed Client)"]:::pkg
        SharedTypes["packages/shared-types\n(Domain DTOs & Global Enums)"]:::pkg
        ConfigPkg["packages/config\n(Shared Tooling & TSConfig)"]:::pkg
    end

    %% Client Layer
    subgraph Clients ["Frontend & Client Layer (apps/)"]
        WebPortal["Web Portal: apps/web\nNext.js 16 (React 19) + Tailwind CSS v4\nRoute Groups: (admin), (dashboard), (agent), (auth)\nPort: 3000"]:::client
        MobileApp["Mobile/Desktop App: apps/jahat_app\nFlutter 3.x / Dart 3.6 (Android / Windows / Web)\nRiverpod + Clean Architecture + SQLite Offline\nPort: 8081"]:::client
    end

    %% Backend Services Layer
    subgraph Services ["Backend Services (server/)"]
        CoreAPI["Core API Service: server/core-api\nFastify 5 REST API + Prisma 6 Master\nAuth, Courses, Roadmaps, Exams, Gamification, Sync\nPort: 4000 (3001 dev)"]:::service
        AIService["AI Service: server/ai-service\nFastify 5 + BullMQ + pgvector RAG\nAI Tutor, Quiz Generator, Blog Pipeline, Audio\nPort: 5000 (3002 dev)"]:::service
    end

    %% Asynchronous Processing
    subgraph Workers ["Async Background Workers"]
        Transcoder["Transcoder Worker: server/transcoder-worker\nBullMQ + FFmpeg HLS Transcoder\nMulti-bitrate (1080p, 720p, 480p, 360p) + AES-128"]:::worker
        AIWorkers["AI Queue Workers (in ai-service)\nQueues: ai.tutor, ai.quiz, ai.exam, ai.blog"]:::worker
    end

    %% Infrastructure & Data Layer
    subgraph DataStore ["Data & Storage Layer"]
        Postgres[("PostgreSQL 16 + pgvector\n(Relational Schema + Text Embeddings)\nPort: 5432")]:::data
        RedisDB[("Redis 7.x\n(BullMQ Queues + Pub/Sub Caching)\nPort: 6379")]:::data
        S3Storage[("S3 / MinIO Storage\n(Raw Videos, Encrypted HLS, Image Assets)\nPorts: 9000/9001")]:::data
    end

    %% External Gateways
    subgraph External ["External Third-Party Gateways"]
        PaymentGateway["Zarinpal Gateway\n(Course purchases & checkout)"]:::external
        SMSBale["Melipayamak & Bale OTP\n(Authentication & SMS alerts)"]:::external
        LLMProviders["AI LLM Providers\n(OpenRouter / OpenAI / Gemini APIs)"]:::external
    end

    %% Relationships
    ApiContracts -.->|Client SDK| WebPortal
    ApiContracts -.->|Client SDK| MobileApp
    SharedTypes -.-> CoreAPI
    SharedTypes -.-> AIService

    WebPortal -->|REST & NextAuth Session| CoreAPI
    WebPortal -->|SSE Realtime Stream| AIService
    MobileApp -->|REST / Dio Client| CoreAPI
    MobileApp -->|SSE Realtime Stream| AIService

    CoreAPI -->|Prisma Master ORM| Postgres
    CoreAPI -->|BullMQ Jobs & PubSub| RedisDB
    CoreAPI -->|Presigned URLs & Media Scopes| S3Storage
    CoreAPI -->|Payment Verification| PaymentGateway
    CoreAPI -->|OTP Dispatch| SMSBale

    RedisDB -->|Queue: video.transcode| Transcoder
    RedisDB -->|Queues: ai.*| AIWorkers

    Transcoder -->|Fetch Raw / Push HLS Chunks| S3Storage
    Transcoder -->|Update VideoAsset Status| CoreAPI

    AIService -->|pgvector Cosine Search| Postgres
    AIService -->|Internal Mutation APIs| CoreAPI
    AIService -->|LLM Inference & Vectorization| LLMProviders
```

---

## ۳. تفکیک ماژول‌ها و سرویس‌های مونو‌ریپو

### ۳.۱. وب‌اپلیکیشن (`apps/web`)
- **فریم‌ورک**: Next.js 16 با React 19 در محیط Strict Mode تایپ‌اسکریپت.
- **استایل‌دهی و طراحی**: Tailwind CSS v4 بر پایه فضای نوری یکنواخت OKLCH، همراه با کامپوننت‌های دسترسی‌پذیر Radix UI و کامپوننت‌های اسکوارکل One UI 6.x.
- **تفکیک روت‌گروپ‌ها (Route Groups)**:
  - `(default)`: پورتال عمومی، صفحه فرود، کاتالوگ دوره‌ها، مقالات وبلاگ و استاتیک پیج‌ها.
  - `(dashboard)`: پرتال فراگیران (`/dashboard/learn`)، پخش‌کننده ویدیویی تعاملی، کوئیزها و کارنامه‌ها.
  - `(admin)`: پنل مدیریت، استودیوی سرفصل‌ها، سازنده نقشه راه بصری (Visual Roadmap Builder)، و میز تصحیح آزمون.
  - `(agent)`: محیط تعاملی گفت‌وگو با دستیار هوشمند و رندر سه‌بعدی/کد آرتفکت‌ها (`/chat`).
  - `(auth)`: احراز هویت دو مرحله‌ای OTP، مدیریت ورود/ثبت‌نام و سشن‌ها.
- **الگوی مصرف داده**: استفاده از کلاینت `@jahat/api-contracts` جهت برقراری ارتباط ساختاریافته با `core-api` و اتصال مستقیم SSE به `ai-service`.

### ۳.۲. اپلیکیشن موبایل و دسکتاپ (`apps/jahat_app`)
- **فریم‌ورک**: Flutter 3.x با زبان Dart 3.6 (پشتیبانی یکپارچه از Android، iOS، Windows Desktop و Web).
- **معماری نرم‌افزار**: Clean Architecture با جداسازی سه لایه:
  1. *Presentation Layer*: ویجت‌های تعاملی با `flutter_hooks` و `HookConsumerWidget`.
  2. *State Management*: مدیریت وضعیت واکنشی و تفکیک‌شده با `hooks_riverpod`.
  3. *Local Persistence & Offline Sync*: پایگاه داده محلی SQLite با `sqflite` (اندروید/iOS) و `sqflite_common_ffi` (ویندوز دسکتاپ) برای ذخیره آفلاین دروس، پیشرفت‌ها و پیام‌ها.
- **پایه‌های کلیدی**:
  - *Living World Arcade*: نقشه تعاملی زیگزاگی عمودی شبیه Duolingo با سنگ‌چین‌ها (Stepping Stones)، همراه مجازی (Pet)، نبردهای Boss Battle و درخت مهارت (Skill Tree).
  - *Zero-Mock Policy*: پیاده‌سازی اجباری و بدون استثنای هر ۴ حالت بصری (Loading, Empty, Error, Offline).
  - *Offline-First Batch Sync*: همگام‌سازی دسته‌ای تغییرات محلی با اندپوینت `POST /api/v1/sync/batch`.

### ۳.۳. سرویس هسته (`server/core-api`)
- **ران‌تایم**: Fastify 5 بر روی Node.js در حالت Pure ESM (پورت پیش‌فرض: `4000`، در حالت توسعه: `3001`).
- **پایگاه داده مرجع**: متولی انحصاری شمای دیتابیس PostgreSQL 16 از طریق Prisma ORM (`server/core-api/prisma/schema.prisma`).
- **ماژول‌های تخصصی دامنه**:
  - `auth`: احراز هویت پیامکی بر پایه OTP با درگاه‌های ملی‌پیامک و بله، صدور توکن‌های JWT و چرخه سشن.
  - `courses` & `lessons`: سلسله‌مراتب دوره‌ها، فصول، سرفصل‌ها، مدیریت قیمت‌گذاری و جلسات رایگان پیش‌نمایش.
  - `roadmaps`: گراف آموزشی، ترتیب گره‌ها، قوانین قفل‌گشایی، اعتبارسنجی پیش‌نیازها و شناسایی چرخه‌های نامتناهی (Cycle Detection).
  - `exams` & `submissions`: آزمونک‌ها، امتحانات جامع، نبردهای غول (Boss Battles)، و ثبت نمرات تشریحی.
  - `gamification`: استریک روزانه (`🔥 Streak`)، رنکینگ، الماس‌ها، اکس‌پی (XP) و وضعیت موجودات مجازی (Pet).
  - `media`: کنترل دسترسی فایل‌های S3، پیشوندهای ایزوله‌شده براساس کاربر (`userId/`) و جریان تأیید مدیر (`MediaAction`).
  - `orders`: اتصال امن به درگاه پرداخت زرین‌پال، صدور فاکتور و فعال‌سازی دسترسی خودکار به دوره‌ها.
  - `sync`: پردازش همگام‌سازی دسته‌ای و تفکیکی داده‌های آفلاین کلاینت‌های موبایل.

### ۳.۴. سرویس هوش مصنوعی (`server/ai-service`)
- **ران‌تایم**: Fastify 5 همراه با ورکر‌های موازی BullMQ (پورت پیش‌فرض: `5000`، در حالت توسعه: `3002`).
- **پایپ‌لاین‌ها و صف‌های پردازشی**:
  - `ai.tutor`: دستیار آموزشی بلادرنگ با استریم جریانی SSE و صدور دستورات ساخت آرتفکت (Artifacts).
  - `ai.quiz`: تولید هوشمند پرسش‌های چهارگزینه‌ای از متن رونوشت ویدیوی دروس.
  - `ai.exam`: تحلیل ساختاریافته ضعف دانش‌آموز بر اساس پاسخ‌برگ‌ها و ارائه پیشنهادهای جبرانی (Remedial Resources).
  - `ai.embedding`: بردارسازی متن رونوشت‌ها و ذخیره در افزونه `pgvector` جهت بازیابی مبتنی بر RAG.
  - `ai.blog`: پایپ‌لاین ۴ مرحله‌ای تولید و بهینه‌سازی سئوی مقالات وبلاگ آموزشی.
- **امنیت ارتباطات داخلی**: ارتباط مجاز با `core-api` از طریق هدر احراز هویت `X-Internal-Service-Key`.

### ۳.۵. کارگر انکودینگ ویدیو (`server/transcoder-worker`)
- **وظیفه**: مصرف‌کننده تسک‌های صف `video.transcode` در BullMQ.
- **پردازش و انکودینگ**: دریافت ویدیوهای سنگین MP4 از باکت خام، استفاده از FFmpeg جهت استخراج اطلاعات، تولید استریم چند کیفیتی HLS (شامل 1080p, 720p, 480p, 360p)، رمزنگاری هر سگمنت (`.ts`) با استاندارد AES-128، تولید پلی‌لیست مستر (`master.m3u8`)، آپلود مجدد به باکت مدیا و به‌روزرسانی رکورد `VideoAsset` در PostgreSQL.

### ۳.۶. پکیج‌های اشتراکی (`packages/`)
- `packages/api-contracts`: محل نگهداری سند مرجع OpenAPI 3.0 (`openapi.json`) و کدجنریتور کلاینت تایپ‌اسکریپت (`CoreApiClient`).
- `packages/shared-types`: تعاریف مشترک DTOها، انتیتی‌های چندلایه و اینام‌های سیستم (مانند `UserRole`, `VideoStatus`, `ExamType`).
- `packages/config`: قالب‌های مشترک پیکربندی TypeScript (`tsconfig.base.json`)، ESLint و Prettier.

---

## ۴. پایپ‌لاین‌های اصلی و تعامل بین سرویس‌ها

### ۴.۱. پایپ‌لاین آپلود، انکودینگ HLS و پخش ویدیو

```mermaid
sequenceDiagram
    autonumber
    actor Teacher as مدرس / ادمین
    participant Web as پنل وب (apps/web)
    participant Core as سرور هسته (server/core-api)
    participant S3 as ذخیره‌ساز S3 / MinIO
    participant Redis as ردیس (BullMQ)
    participant Worker as کارگر انکودینگ (transcoder-worker)
    actor Student as فراگیر (وب / موبایل)

    Teacher->>Web: بارگذاری فایل ویدیویی جلسه درس
    Web->>Core: درخواست آدرس آپلود مستقیم (POST /api/v1/media/upload)
    Core->>Core: اعتبارسنجی دسترسی و تولید آدرس موقت امضاشده S3
    Core-->>Web: بازگرداندن Presigned PUT URL و شناسه VideoAsset (وضعیت: DRAFT)
    Web->>S3: ارسال مستقیم و تکه‌تکه ویدیو بدون درگیر شدن سرور اصلی
    Web->>Core: اعلام اتمام بارگذاری (POST /api/v1/media/confirm)
    Core->>Core: تغییر وضعیت به QUEUED
    Core->>Redis: ثبت تسک در صف "video.transcode"
    Redis->>Worker: تحویل تسک پردازش به ورکر
    Worker->>Worker: تغییر وضعیت ویدیو به PROCESSING
    Worker->>S3: دانلود فایل اصلی MP4
    Worker->>Worker: اجرای FFmpeg، ایجاد ۴ کیفیت HLS، رمزنگاری سگمنت‌ها با AES-128 و ساخت master.m3u8
    Worker->>S3: آپلود سگمنت‌های رمزگذاری‌شده و پلی‌لیست مستر
    Worker->>Core: به‌روزرسانی وضعیت VideoAsset به READY و ثبت آدرس HLS
    Student->>Web: ورود به صفحه مشاهده جلسه
    Web->>S3: پخش استریم انطباقی بر پایه Hls.js و رمزگشایی کلاینت
```

---

### ۴.۲. تعامل هوش مصنوعی، بازیابی RAG و تولید آرتفکت

```mermaid
sequenceDiagram
    autonumber
    actor Student as فراگیر
    participant Client as کلاینت (وب / موبایل)
    participant AIService as سرویس AI (server/ai-service)
    participant Postgres as دیتابیس (pgvector)
    participant LLM as سرویس LLM (OpenRouter / Gemini)
    participant CoreAPI as سرور هسته (server/core-api)

    Student->>Client: ارسال پرسش یا درخواست تدریس مبحث
    Client->>AIService: ارسال پیام به صورت استریم (POST /ai/v1/chat/completions)
    AIService->>AIService: استخراج وکتور امبدینگ سؤال
    AIService->>Postgres: جستجوی شباهت کسینوسی در جدول رونوشت‌های آموزشی (pgvector)
    Postgres-->>AIService: بازگرداندن مرتبط‌ترین بندهای متنی و نکات آموزشی
    AIService->>AIService: ساخت پرامپت تلفیقی با زمینه درسی و شخصیت جهت‌یار
    AIService->>LLM: ارسال پرامپت با ابزارهای ساخت سند (createDocument و ...)
    LLM-->>AIService: استریم توکن‌های پاسخ و فراخوانی احتمالی ابزارها
    AIService-->>Client: ارسال پاسخ جریانی بلادرنگ با پروتکل SSE
    
    opt فراخوانی ساخت سند تعاملی (Interactive Artifact)
        LLM-->>AIService: Tool Call: createDocument(title, type, content)
        AIService-->>Client: رویداد SSE: artifact:open با داده‌های آرتفکت
        Client->>Client: باز شدن پنل اسپلیت‌اسکرین و رندر کامپوننت Artifact
    end

    AIService->>CoreAPI: ذخیره تاریخچه گفت‌وگو و مصرف توکن (کلید سرویس داخلی)
```

---

### ۴.۳. معماری سینک آفلاین کلاینت موبایل (Offline Sync Architecture)

```mermaid
sequenceDiagram
    autonumber
    actor Student as دانش‌آموز
    participant App as اپلیکیشن موبایل (Flutter)
    participant SQLite as دیتابیس محلی (Sqflite FFI)
    participant SyncService as ماژول همگام‌سازی (SyncService)
    participant CoreAPI as سرور اصلی (core-api)

    Student->>App: تکمیل جلسه یا ثبت پاسخ آزمونک در حالت آفلاین
    App->>SQLite: ذخیره محلی پیشرفت و نشانه‌گذاری وضعیت به عنوان Pending
    App->>SQLite: درج رخداد در جدول صف تغییرات (sync_outbox)
    Note over App,SQLite: دانش‌آموز بدون نیاز به اینترنت به یادگیری ادامه می‌دهد

    loop هنگام برقراری مجدد اتصال اینترنت
        SyncService->>SQLite: واکشی رویدادهای صف‌آرایی‌شده (Deltas)
        SyncService->>CoreAPI: ارسال آرایه تغییرات (POST /api/v1/sync/batch)
        CoreAPI->>CoreAPI: بررسی تقدم و تأخر زمانی، برطرف کردن تداخل‌ها و ثبت در دیتابیس
        CoreAPI-->>SyncService: بازگرداندن وضعیت موفقیت و تغییرات بالادستی سرور
        SyncService->>SQLite: پاک‌سازی جدول صف و به‌روزرسانی استیت قطعی
        SyncService->>App: اعلام همگام‌سازی موفق و تغییر نشانگر به آنلاین
    end
```

---

## ۵. ماتریس پورت‌ها، متغیرهای محیطی و پیش‌نیازها

| سرویس / ماژول | پورت کانتینر | پورت پیش‌فرض محیط لوکال | پروتکل ارتباطی | هدف اصلی |
| :--- | :--- | :--- | :--- | :--- |
| **`apps/web`** | `3000` | `3000` | HTTP / SSE | رابط کاربری وب، پنل مدیریت One UI، احراز هویت سشن |
| **`apps/jahat_app`** | `80` (در وب) | `8081` | HTTP / TCP | اپلیکیشن کراس‌پلتفرم موبایل، دسکتاپ ویندوز و وب |
| **`server/core-api`** | `4000` | `3001` | HTTP / REST | مدیریت دیتابیس، احراز هویت پیامکی، دوره‌ها، آزمون‌ها |
| **`server/ai-service`** | `5000` | `3002` | HTTP / SSE / BullMQ | پاسخ‌دهی جریانی، جستجوی وکتوری، تولید کوئیز و وبلاگ |
| **`server/transcoder-worker`** | — (Worker) | — (Worker) | Redis / BullMQ | تبدیل ویدیوهای MP4 به HLS چند کیفیتی با AES-128 |
| **`PostgreSQL`** | `5432` | `5432` | TCP (SQL) | پایگاه داده رابطه‌ای با افزونه `pgvector` نسخه ۱۶ |
| **`Redis`** | `6379` | `6379` | TCP (RESP) | سیستم صف‌های BullMQ و کش توزیع‌شده |
| **`MinIO / S3`** | `9000` / `9001` | `9000` / `9001` | HTTP / S3 API | فضای ذخیره‌سازی ویدیوها، سگمنت‌های HLS و مدیاها |

### الزامات متغیرهای محیطی کلیدی (`.env`):
- پایگاه داده: `DATABASE_URL=postgresql://postgres:postgres_password@postgres:5432/jahat?schema=public`
- ردیس: `REDIS_URL=redis://redis:6379`
- آدرس‌های بین سرویسی: `CORE_API_URL=http://core-api:4000` و `AI_API_URL=http://ai-service:5000`
- استوریج: `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`
- هوش مصنوعی: `OPENROUTER_API_KEY`, `OPENAI_API_KEY`
- درگاه‌ها و پیام‌رسان‌ها: `ZARINPAL_MERCHANT_ID`, `BALE_GATEWAY_USERNAME`, `BALE_GATEWAY_PASSWORD`

