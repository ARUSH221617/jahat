# 📐 Jahat Development Guidelines & Engineering Standards (`guidline.md`)

> **قوانین و استانداردهای جامع توسعه، اصول کد تمیز (Clean Code)، قراردادهای نام‌گذاری، ساختار کامیت‌ها (Conventional Commits)، الگوهای امنیت و راهنمای گام‌به‌گام پیاده‌سازی ویژگی‌های جدید در سامانه «جهت»**

---

## ۱. اصول مهندسی نرم‌افزار و کد تمیز (Clean Code & Software Principles)

توسعه در تمام بسترهای مونو‌ریپو (`apps/web`، `apps/jahat_app`، `server/core-api`، `server/ai-service`) بر پایه اصول زیر انجام می‌گیرد:

### ۱.۱. اصول SOLID و جداسازی دغدغه‌ها (Separation of Concerns)
1. **Single Responsibility (تک‌مسئولیتی):** هر کامپوننت، ماژول، فایل سرویس یا تابع باید تنها یک وظیفه مشخص و مجزا داشته باشد. کامپوننت‌های UI نباید حاوی منطق مستقیم فراخوانی دیتابیس یا تبدیل‌های پیچیده ریاضی باشند.
2. **Open/Closed:** ماژول‌ها و سرویس‌ها باید برای توسعه باز و برای تغییر رفتارهای پایه بسته باشند (استفاده از اینترفیس‌ها و الگوهای استراتژی).
3. **Liskov Substitution & Interface Segregation:** اینترفیس‌ها و قراردادهای API (`packages/shared-types`) باید کوچک، متمرکز و بدون وابستگی‌های تحمیلی تعریف شوند.
4. **Dependency Inversion:** لایه‌های ارائه‌دهنده (Presentation) و منطق کسب‌وکار نباید به پیاده‌سازی‌های سطح پایین دیتابیس وابسته باشند؛ وابستگی‌ها باید از طریق تزریق وابستگی (Dependency Injection) یا هوک‌ها و پرووایدرهای ریورپاد مدیریت گردند.

### ۱.۲. استانداردهای کدنویسی تایپ‌اسکریپت و ری‌اکت (TypeScript & Next.js 16)
- **فرمت‌بندی:** تورفتگی ۲ فضا (2-Space Indentation)، استفاده از دابل کوتیشن (`"`), سیمیکالن (`;`) و نام‌گذاری با متد Named Exports (پرهیز از `export default` مگر در صفحات Next.js App Router).
- **نام‌گذاری فایل‌ها:**
  - کامپوننت‌های ری‌اکت: `PascalCase.tsx` (مانند `CourseCard.tsx`، `RoadmapCanvas.tsx`).
  - هوک‌ها: `use-*.ts` یا `use-*.tsx` (مانند `use-roadmap.ts`).
  - فایل‌های مسیردهی Next.js: بر اساس قرارداد App Router شامل `page.tsx`, `layout.tsx`, `route.ts`, `loading.tsx`, `error.tsx`.
  - توابع و متغیرها: `camelCase` (مانند `calculateFinalScore`, `videoAssetId`).
- **تایپینگ قوی و بدون `any`:** استفاده از تایپ‌های صریح و تعریف اسکیمای اعتبارسنجی با `zod` برای تمامی ورودی‌های API و داده‌های فرم.
- **ایزوله‌سازی کدهای فرانت:** استفاده از ایمپورت‌های نام‌گذاری‌شده با پیشوند `@/` جهت دسترسی به مسیرهای `src/`.

### ۱.۳. استانداردهای فلاتر و دارت (Flutter & Dart 3.6)
- **الگوی Clean Architecture:** تفکیک سه لایه:
  1. *Presentation*: صفحات و ویجت‌های تعاملی با استفاده از `HookConsumerWidget`.
  2. *Domain / State*: مدیریت وضعیت با `hooks_riverpod` و پرووایدرهای ایمیوتبل (`StateNotifierProvider` و `AsyncNotifierProvider`).
  3. *Data / Local Persistence*: کلاس‌های دستیابی به داده (DAOs) برای SQLite با `sqflite` / `sqflite_common_ffi`.
- **جهت‌داری منطقی (Directionality):** استفاده منحصربه‌فرد از `EdgeInsetsDirectional` و `AlignmentDirectional` برای پشتیبانی بی‌نقص از راست‌به‌چپ (RTL).
- **عدم بلاک کردن UI Thread:** کلیه محاسبات سنگین ریاضی و پارس جیسون‌های طولانی باید در Isolateهای مجزا با `compute()` اجرا شوند.

---

## ۲. قوانین امنیتی و پروتکل‌های اختصاصی سامانه (Repository Guardrails)

> [!CAUTION]
> نقض هر یک از موارد زیر در بازبینی کدها (Code Review) موجب رد صلاحیت Pull Request خواهد شد.

### ۲.۱. تفکیک و ایزوله‌سازی مدیا و دسترسی S3 (Media Isolation & RBAC)
- تمامی مسیرهای ذخیره‌سازی فایل‌های بارگذاری‌شده در S3/MinIO باید با پیشوند شناسه کاربر مجزا شوند: `${userId}/...`
- دسترسی مستقیم به حذف یا ویرایش فایل‌ها نیازمند پرمیشن‌های صریح `media.deleteDirect` یا `media.editDirect` است؛ در غیر این صورت، کلیه تغییرات باید به صورت درخواست در جدول `MediaAction` ثبت شده و پس از تأیید مدیر ارشد اعمال گردد.

### ۲.۲. مدیریت الزامی خطاهای سوکت ردیس (Redis Error Handling)
- در تمام بخش‌های بک‌اند و ماژول‌های صف، به هنگام ایجاد نمونه از ردیس (`createClient()` یا کلاینت Standalone)، پیوست یک هندلر صریح خطا **الزامی** است:
```typescript
const redis = createClient({ url: process.env.REDIS_URL });
redis.on("error", (err) => {
  console.error("Redis Socket Client Error:", err);
});
```
عدم درج این لیسنر باعث سقوط ناگهانی پروسس سرور در صورت قطعی موقت سوکت می‌شود.

### ۲.۳. ثبت مجوزهای دسترسی در پراکسی (Route Authorization)
- هر مسیر جدید در پنل مدیریت (`/admin/*`) و هر اندپوینت API ادمین (`/api/admin/*`) باید بلافاصله در فایل `src/proxy.ts` ذیل کلید پرمیشن مربوطه با متد `hasPerm(...)` رجیستر شود.

### ۲.۴. حفاظت از اطلاعات محرمانه (Zero Secret Leakage)
- فایل‌های `.env` و `.env.local` حاوی سکرت‌های واقعی درگاه‌های بانکی، پیامک و دیتابیس هستند. تحت هیچ شرایطی نباید لاگ شوند، در پیام‌های کامیت قرار گیرند، یا در فرانت‌اند افشا شوند.

---

## ۳. ساختار پیام‌های کامیت (Conventional Commits Standard)

پروژه از استاندارد بین‌المللی **Conventional Commits v1.0.0** پیروی می‌کند:

```
<type>(<scope>): <short imperative summary>

[optional body describing the motivation, technical decisions, and trade-offs]

[optional footer(s) for breaking changes or issue links]
```

### ۳.۱. انواع مجاز کامیت (`type`)
- **`feat`**: افزودن قابلیت یا ویژگی جدید به سیستم.
- **`fix`**: برطرف کردن یک باگ یا رفتار ناخواسته.
- **`refactor`**: تغییر در ساختار کد بدون تغییر در قابلیت‌های بیرونی.
- **`perf`**: بهبود کارایی، بهینه‌سازی کوئری‌ها یا افزایش سرعت رندر.
- **`docs`**: افزودن یا به‌روزرسانی مستندات فنی و راهنماها.
- **`style`**: اصلاح فرمت، فاصله‌گذاری و استایل‌های کد بدون تأثیر منطقی.
- **`test`**: افزودن، تکمیل یا اصلاح تست‌های واحد و End-to-End.
- **`chore`**: تغییر در بیلدسیستم، پکیج‌ها، اسکریپت‌ها یا کانفیگ‌های مونو‌ریپو.

### ۳.۲. حوزه‌های استاندارد (`scope`)
- `(admin)`: پنل مدیریت، استودیوی سرفصل‌ها، میز تصحیح آزمون و تنظیمات.
- `(app)`: اپلیکیشن موبایل و دسکتاپ فلاتر (`apps/jahat_app`).
- `(web)`: پرتال فرانت‌اند وب و صفحات عمومی/داشبورد (`apps/web`).
- `(core-api)`: سرور اصلی و ماژول‌های بک‌اند Fastify 5.
- `(ai)`: سرویس هوش مصنوعی، پرامپت‌ها و ورکر‌های RAG.
- `(transcoder)`: ورکر تبدیل ویدیوی FFmpeg و رمزنگاری HLS.
- `(contracts)`: مشخصات OpenAPI و تایپ‌های مشترک.
- `(db)`: اسکیمای پریزما، سیدها و مایگریشن‌ها.

### ۳.۳. نمونه‌های کامیت صحیح و استاندارد:
```bash
feat(admin): add visual drag-and-drop roadmap canvas builder
fix(transcoder): handle corrupt audio streams during 480p HLS generation
refactor(app): migrate chat message state to riverpod async notifier
docs(design): update oklch color token mapping for mobile dark theme
perf(core-api): optimize student syllabus progress query with compound index
```

---

## ۴. استراتژی شاخه‌ها و چرخه Pull Request

```mermaid
gitGraph
    commit id: "v1.0.0"
    branch develop
    checkout develop
    commit id: "init dev"
    branch feat/roadmap-canvas
    checkout feat/roadmap-canvas
    commit id: "feat(admin): add nodes"
    commit id: "feat(admin): add connections"
    checkout develop
    merge feat/roadmap-canvas id: "PR #12 merged"
    branch fix/hls-key-leak
    checkout fix/hls-key-leak
    commit id: "fix(core): secure media key"
    checkout develop
    merge fix/hls-key-leak id: "PR #13 merged"
    checkout main
    merge develop id: "Release v1.1.0" tag: "v1.1.0"
```

1. **شاخه‌های اصلی:**
   - `main`: کد پایدار، تست‌شده و آماده استقرار در محیط پروداکشن.
   - `develop`: شاخه اصلی تجمیع ویژگی‌ها و توسعه جاری.
2. **شاخه‌های فیچر و باگ‌فیکس:**
   - ایجاد شاخه مجزا از `develop` با نام‌گذاری‌های استاندارد:
     - `feat/feature-name` (مانند `feat/in-video-quizzes`)
     - `fix/bug-description` (مانند `fix/mobile-offline-sync`)
3. **چک‌لیست تأیید Pull Request:**
   - [ ] اجرای موفق `pnpm lint` بدون هیچ خطای بازدارنده.
   - [ ] اجرای موفق تست‌های مربوطه (`pnpm test` برای بک‌اند و `pnpm exec playwright test` برای مسیرها).
   - [ ] عدم وجود کدهای هاردکدشده، پسوردها یا کلیدهای امنیتی.
   - [ ] انطباق با قوانین راست‌به‌چپ (RTL) و سیاست ۴ وضعیتی (Zero-Mock Policy).

---

## ۵. راهنمای گام‌به‌گام پیاده‌سازی ویژگی جدید (New Feature Implementation Guide)

برای افزودن هر قابلیت جدید (مانند افزودن کوئیز تعاملی، آزمون جدید، یا ماژول مالی)، مراحل ۶گانه زیر را به ترتیب طی کنید:

```mermaid
flowchart TD
    Step1["گام ۱: تعریف مدل و اسکیمای دیتابیس\n(Prisma Schema & Migration)"]
    Step2["گام ۲: به‌روزرسانی قراردادهای API\n(OpenAPI 3.0 & packages/api-contracts)"]
    Step3["گام ۳: پیاده‌سازی بک‌اند هسته\n(Fastify 5 Service & Validation)"]
    Step4["گام ۴: پیاده‌سازی فرانت‌اند وب\n(Next.js 16 App Router & Components)"]
    Step5["گام ۵: پیاده‌سازی اپلیکیشن موبایل\n(Flutter Clean Architecture & SQLite DAO)"]
    Step6["گام ۶: تست، بررسی دسترس‌پذیری و نهایی‌سازی\n(Unit & E2E Testing)"]

    Step1 --> Step2 --> Step3 --> Step4 --> Step5 --> Step6
```

### گام ۱: تعریف مدل داده در پریزما (`server/core-api/prisma/schema.prisma`)
- انتیتی‌ها، اینام‌ها و روابط جدید را به اسکیمای پریزما بیفزایید.
- مایگریشن رسمی دیتابیس را ایجاد کنید:
  ```bash
  pnpm db:migrate --name add_feature_tables
  pnpm db:generate
  ```

#### Core API production database updates

Run `pnpm db:migrate` only with a development database configured. The Core API reads both `DATABASE_URL` and `DIRECT_URL`. The workspace's `pnpm db:push` command exits before invoking Prisma.

1. Run `pnpm db:migrate:status` against the intended database to inspect its migration history. If the schema was managed with `db push`, compare the live schema with the checked-in migrations and reconcile the history before deploying. Some historical migrations drop tables or columns, and the migration chain assumes some tables already exist.
2. Take a backup and test the restore in isolation. Review every pending SQL file and rehearse the exact deployment against the restored copy. Compare user counts and affected data before and after the rehearsal.
3. Use `pnpm --filter @jahat/core-api exec prisma migrate deploy` after the history and rehearsal checks pass.

The existing `20261207120000_roadmap_status_enums` migration converts the two legacy text columns in place. Review the current status values and counts against its mapping before deployment. Several legacy aliases become canonical enum values, and unmatched values fall back to `LOCKED` or `IN_PROGRESS`. Resolve unexpected values before applying the migration.

### گام ۲: به‌روزرسانی قراردادهای اشتراکی (`packages/api-contracts`)
- مشخصات ورودی و خروجی اندپوینت‌ها را در `docs/openapi.json` یا اینترفیس‌های DTO در `packages/shared-types` ثبت نمایید.
- تایپ‌های خودکار کلاینت SDK را جنریت کنید.

### گام ۳: پیاده‌سازی بیزینس لاجیک در سرور هسته (`server/core-api`)
- ایجاد ماژول جدید در `server/core-api/src/modules/<feature>/`.
- تعریف اسکیمای اعتبارسنجی ورودی‌ها (Zod یا TypeBox).
- ثبت روت‌ها در پلاگین فستیفای و بررسی سطح دسترسی کاربر (RBAC / `hasPerm`).

### گام ۴: پیاده‌سازی فرانت‌اند وب (`apps/web`)
- ساخت صفحه یا روت جدید ذیل روت‌گروپ مربوطه (مثلاً `(admin)` یا `(dashboard)`).
- توسعه کامپوننت‌های UI با بهره‌گیری از توکن‌های OKLCH و رعایت فاصله و گوشه‌گردی One UI / shadcn.
- اتصال به کلاینت تایپ‌شده API و استفاده از React 19 Server/Client Components.

### گام ۵: پیاده‌سازی اپلیکیشن موبایل و دسکتاپ (`apps/jahat_app`)
- افزودن جداول مربوطه به دیتابیس SQLite محلی در `lib/core/database/`.
- ساخت DAOهای خواندن و نوشتن محلی و اتصال به `SyncService`.
- تعریف State Notifier با `hooks_riverpod` جهت مدیریت استیت‌های شبکه و کش محلی.
- پیاده‌سازی اجباری ۴ حالت بصری: Loading (Shimmer), Empty, Error, Offline.

### گام ۶: تست و صحه‌گذاری نهایی
- اجرای تست‌های کامپوننت و مسیرهای Playwright.
- بررسی عملکرد در صفحه نمایش‌های مختلف و رعایت استانداردهای دسترس‌پذیری WCAG 2.2 AA.

