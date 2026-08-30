# 📑 Product Requirement Document (PRD) — Phase 2: Visual Roadmap Builder
**سند نیازمندی‌های محصول (PRD) برای پیاده‌سازی فاز ۲ پنل مدیریت سامانه آموزشی «جهت»**

---

## ۱. مشخصات و متادیتای سند (Document Metadata)
- **عنوان ویژگی:** سازنده بصری و ویرایشگر گرافی نقشه راه آموزشی (`Visual Roadmap Builder`)
- **فاز پیاده‌سازی:** فاز ۲ پنل مدیریت (مطابق با سند معماری کلان `docs/admin.md` و معماری پلتفرم `docs/web.md`)
- **وضعیت سند:** آماده توسعه و پیاده‌سازی (Ready for Implementation)
- **مسیرهای اصلی در کدبیس:**
  - `src/app/(admin)/admin/courses/[id]/roadmap/` (بوم تعاملی و سازنده نقشه راه دوره)
  - `src/components/admin/roadmap/` (کامپوننت‌های بوم، نودهای سفارشی، سایدبار ابزارها و پنل تنظیمات نود)
  - `src/app/api/admin/courses/[id]/roadmap/` (اندپوینت‌های CRUD و مدیریت ساختار گره‌ها و وابستگی‌ها)

---

## ۲. خلاصه اجرایی و منطق حاکم بر نقشه راه بصری (Executive Summary & Architecture Logic)

نقشه راه آموزشی (Roadmap) در سامانه «جهت»، ستون فقرات یادگیری گیمیفای‌شده و شبیه به ساختار مرحله‌ای Duolingo است. دانش‌آموز پس از ثبت‌نام در هر دوره، وارد یک مسیر یادگیری بصری پیوسته شامل گره‌های آموزشی (درس‌های ویدیویی، کوئیزها، نبردهای غول/Boss Battles، آزمون‌های نهایی و تسک‌ها) می‌شود.

فاز ۲ پنل مدیریت، محیط کاربری تعاملی، مدرن و کشیدن-و-رها کردنی (Drag & Drop Canvas) را در اختیار اساتید و مدیران قرار می‌دهد تا بدون نیاز به کدنویسی یا جدول‌های سنتی، مسیر آموزشی دوره‌ها را مانند یک بوم گرافی (Node-Graph / Tree Canvas) بسازند، پیش‌نیازها و روابط بین گره‌ها را متصل کنند و قوانین بازگشایی و جوایز XP را تنظیم نمایند.

### ۲.۱. نیازمندی‌های کلیدی بوم بصری (Visual Canvas Requirements):
1. **بوم تعاملی گرافی (Interactive Node Canvas):**
   - قابلیت زوم پیوسته (Zoom in / Zoom out)، جابجایی آزاد روی بوم (Pan Canvas)، و مرتب‌سازی و اسنپ به گرید (Snap to Grid).
   - امکان افزودن گره‌ها با Drag & Drop از سایدبار ابزارها به روی صفحه.
   - اتصال بصری گره‌ها با خطوط/منحنی‌های جهت‌دار جهت تعیین پیش‌نیاز (Dependencies & Prerequisites).
2. **انواع گره‌های نقشه راه (`RoadmapNodeType`):**
   - `VIDEO_LESSON`: جلسه آموزشی ویدیویی (اتصال مستقیم به دروس تعریف‌شده دوره).
   - `READING_LESSON`: درس متنی یا جزوه و اسلاید.
   - `MINI_EXAM`: آزمونک سریع انتهای مرحله یا کوئیز تشخیصی.
   - `BOSS_BATTLE`: آزمون مبارزه با غول (اتصال به باس‌بتل‌های فاز ۴).
   - `FINAL_EXAM`: آزمون جامع و نهایی فصل/دوره.
   - `CONSULTATION`: جلسه مشاوره یا وبینار آنلاین.
   - `TASK`: تمرین، تکلیف، پروژه‌محور یا چالش عملی.
3. **تنظیمات دقیق و قوانین بازگشایی هر گره (Node Inspector & Config):**
   - تعیین میزان پاداش امتیاز تجربه (`xpReward`) و الماس.
   - تعیین شرایط قفل‌گشایی (`unlockCriteria`): شرط حداقل نمره قبولی در نود قبلی، کسب ستاره، یا اتمام موفق درس.
   - تعیین اختیاری یا اجباری بودن مرحله (`isRequired` / `isOptionalBranch`).
4. **تولید خودکار پیش‌نویس نقشه راه (Auto-Generate Skeleton):**
   - دکمه هوشمند «تولید خودکار مسیر از روی سرفصل‌ها و آزمون‌های موجود دوره» برای جلوگیری از ساخت دستی از صفر در دوره‌های حجیم.
5. **اعتبارسنجی یکپارچگی گراف (Graph Validation):**
   - تشخیص و جلوگیری از ایجاد حلقه‌های نامتناهی یا وابستگی متقابل (Cyclic Dependency Check).
   - اخطار برای گره‌های رها شده بدون اتصال (Orphan Nodes).

---

## ۳. مدل داده و اسکیمای دیتابیس (Data Models & Prisma Schema)

اسکیمای زیر به مدل‌های دیتابیس در `server/core-api/prisma/schema.prisma` و تایپ‌های کلاینت اضافه می‌گردد:

```prisma
// ==========================================
// Course Roadmap Architecture Models
// ==========================================

enum RoadmapNodeType {
  VIDEO_LESSON
  READING_LESSON
  MINI_EXAM
  BOSS_BATTLE
  FINAL_EXAM
  CONSULTATION
  TASK
}

enum NodeUnlockType {
  PREVIOUS_COMPLETED  // اتمام نود قبلی
  MIN_SCORE           // کسب حداقل نمره
  STARS_COUNT         // کسب حداقل ستاره
  MANUAL_BY_ADMIN     // بازگشایی دستی توسط مربی
}

model Roadmap {
  id           String          @id @default(cuid())
  courseId     String          @unique // هر دوره یک نقشه راه اصلی دارد
  title        String
  description  String?
  gradeId      String?
  isPublished  Boolean         @default(false)
  canvasConfig Json?           // موقعیت دوربین، زوم و متادیتای رندر بوم
  course       Course          @relation(fields: [courseId], references: [id], onDelete: Cascade)
  nodes        RoadmapNode[]
  userRoadmaps UserRoadmap[]
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  @@index([courseId])
}

model RoadmapNode {
  id             String          @id @default(cuid())
  roadmapId      String
  chapterId      String?
  lessonId       String?
  examId         String?
  title          String
  description    String?
  type           RoadmapNodeType @default(VIDEO_LESSON)
  order          Int             @default(0)
  positionX      Float           @default(0.0) // موقعیت X روی بوم
  positionY      Float           @default(0.0) // موقعیت Y روی بوم
  xpReward       Int             @default(50)
  gemsReward     Int             @default(5)
  isRequired     Boolean         @default(true)
  unlockType     NodeUnlockType  @default(PREVIOUS_COMPLETED)
  unlockScore    Float?          // در صورت نیاز به حداقل نمره قبولی
  requiredNodeId String?         // شناسه گره پیش‌نیاز مستقیم
  requiredNode   RoadmapNode?    @relation("NodeHierarchy", fields: [requiredNodeId], references: [id], onDelete: SetNull)
  dependentNodes RoadmapNode[]   @relation("NodeHierarchy")
  config         Json?           // تنظیمات اضافی، انیمیشن کاراکتر، آیکون و بج
  roadmap        Roadmap         @relation(fields: [roadmapId], references: [id], onDelete: Cascade)
  chapter        CourseChapter?  @relation(fields: [chapterId], references: [id], onDelete: SetNull)
  lesson         CourseLesson?   @relation(fields: [lessonId], references: [id], onDelete: SetNull)
  exam           Exam?           @relation(fields: [examId], references: [id], onDelete: SetNull)
  userProgress   UserNodeProgress[]
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  @@index([roadmapId, order])
  @@index([requiredNodeId])
}

model UserRoadmap {
  id           String             @id @default(cuid())
  userId       String
  roadmapId    String
  status       String             @default("IN_PROGRESS") // IN_PROGRESS, COMPLETED
  currentOrder Int                @default(1)
  user         User               @relation(fields: [userId], references: [id], onDelete: Cascade)
  roadmap      Roadmap            @relation(fields: [roadmapId], references: [id], onDelete: Cascade)
  nodeProgress UserNodeProgress[]
  createdAt    DateTime           @default(now())
  updatedAt    DateTime           @updatedAt

  @@unique([userId, roadmapId])
}

model UserNodeProgress {
  id            String       @id @default(cuid())
  userRoadmapId String
  nodeId        String
  userId        String
  status        String       @default("LOCKED") // LOCKED, AVAILABLE, IN_PROGRESS, COMPLETED, FAILED
  score         Float?
  stars         Int          @default(0) // ۰ تا ۳ ستاره
  attempts      Int          @default(0)
  completedAt   DateTime?
  userRoadmap   UserRoadmap  @relation(fields: [userRoadmapId], references: [id], onDelete: Cascade)
  node          RoadmapNode  @relation(fields: [nodeId], references: [id], onDelete: Cascade)
  user          User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt     DateTime     @default(now())
  updatedAt     DateTime     @updatedAt

  @@unique([userRoadmapId, nodeId])
  @@index([userId, status])
}
```

---

## ۴. معماری صفحات و رابط کاربری (UI/UX & Page Architecture)

### ۴.۱. ساختار فایل‌ها و مسیرها در `src/app/(admin)/admin/courses/[id]/roadmap/`
```
apps/web/src/
├── app/(admin)/admin/courses/[id]/
│   └── roadmap/
│       ├── page.tsx                       # صفحه سروری لود اطلاعات دوره، سرفصل‌ها، آزمون‌ها و Roadmap
│       └── RoadmapBuilderClient.tsx       # کامپوننت ارشد کلاینتی مدیریت بوم و استیت
├── components/admin/roadmap/
│   ├── RoadmapCanvas.tsx                  # هسته اصلی بوم بصری تعاملی (Zoom, Pan, Drag, Edge Connections)
│   ├── RoadmapNodeCard.tsx                # کامپوننت گرافیکی نمایش هر گره (آیکون نوع، عنوان، وضعیت، XP)
│   ├── RoadmapConnectionLine.tsx          # رسم خطوط اتصال خمیده (Bézier / SVG Curve) بین نودها
│   ├── RoadmapSidebarPalette.tsx          # سایدبار افزودن نود جدید و ابزارهای تولید خودکار نقشه راه
│   ├── RoadmapNodeInspectorModal.tsx      # مودال و پنل اسلایدی ویرایش مشخصات، اتصال به درس/آزمون و قوانین
│   ├── RoadmapAutoGenerateModal.tsx       # ویزارد ساخت خودکار نقشه راه بر اساس سرفصل‌های دوره
│   └── RoadmapValidationBadge.tsx         # نمایش وضعیت سلامت گراف و هشدارهای وابستگی دوری یا گره‌های یتیم
└── lib/validations/roadmap.ts             # اسکیمای Zod برای اعتبارسنجی ساختار نقشه راه و نودها
```

### ۴.۲. تجربه کاربری بوم (Canvas UX & Interactions):
- **طراحی به سبک One UI و سازگار با دارک/لایت مود:** طراحی کارتی مینیمال با رنگ‌بندی تفکیک‌شده برای هر نوع مرحله (مثلاً بنفش برای Boss Battle، آبی برای Video Lesson، سبز برای Task، زرد برای Quiz).
- **اتصال کشیدنی (Drag to Connect):** با کشیدن پورت خروجی یک نود به پورت ورودی نود دیگر، وابستگی `requiredNodeId` به صورت آنی برقرار شده و خط اتصال رسم می‌شود.
- **تغییر ترتیب بصری (Reorder & Layout):** قابلیت مرتب‌سازی خودکار عمودی/زیگزاگی شبیه Duolingo با فشردن دکمه «چیدمان خودکار / Auto-Layout».
- **ذخیره‌سازی بهینه (Batch Save):** قابلیت ذخیره لحظه‌ای تغییرات (Auto-save Debounced) به همراه دکمه ذخیره دستی و بازگردانی تغییرات.

---

## ۵. مشخصات API و اندپوینت‌های موردنیاز (REST API Endpoints)

کلیه اندپوینت‌ها در ماژول مدیریت ادمین تحت دسترسی `courses.access` قرار دارند:

| متد | آدرس اندپوینت (Endpoint) | دسترسی | شرح عملکرد |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/courses/[id]/roadmap` | `courses.access` | دریافت کامل ساختار نقشه راه، گره‌ها، سرفصل‌ها و آزمون‌های دوره |
| `POST` | `/api/admin/courses/[id]/roadmap` | `courses.access` | ایجاد یا ذخیره کلی ساختار نقشه راه، گره‌ها و اتصالات (`Batch Upsert`) |
| `POST` | `/api/admin/courses/[id]/roadmap/auto-generate` | `courses.access` | تولید خودکار گراف نقشه راه از روی ساختار `chapters` و `lessons` دوره |
| `PUT` | `/api/admin/courses/[id]/roadmap/nodes/[nodeId]` | `courses.access` | ویرایش سریع مشخصات، مختصات یا اتصال یک گره خاص |
| `DELETE` | `/api/admin/courses/[id]/roadmap/nodes/[nodeId]` | `courses.access` | حذف یک گره و به‌روزرسانی اتصالات وابسته |
| `PATCH` | `/api/admin/courses/[id]/roadmap/publish` | `courses.access` | تغییر وضعیت انتشار نقشه راه (`isPublished`) |

---

## ۶. گام‌های اجرایی و چک‌لیست پیاده‌سازی فاز ۲ (Implementation Checklist)

- [ ] **گام ۱: توسعه مدل‌های دیتابیس در Prisma و Migration:**
  - ثبت انام‌های `RoadmapNodeType` و `NodeUnlockType`.
  - ایجاد مدل‌های `Roadmap`، `RoadmapNode`، `UserRoadmap`، `UserNodeProgress` در `schema.prisma`.
  - اجرای Prisma Migrate و تولید کلاینت.
- [ ] **گام ۲: پیاده‌سازی سرویس و اندپوینت‌های بک‌اند (`/api/admin/courses/[id]/roadmap`):**
  - ایجاد اندپوینت `GET` با تجمیع سرفصل‌ها، دروس، آزمون‌ها و نودهای نقشه راه.
  - ایجاد اندپوینت `POST` برای ذخیره اتمیک (Transaction) گره‌ها و اتصالات.
  - پیاده‌سازی متد `auto-generate` برای ساخت ترتیبی مسیر از روی دروس موجود.
  - پیاده‌سازی الگوریتم اعتبارسنجی گراف (تشخیص Loop و چرخه‌های باطل).
- [ ] **گام ۳: پیاده‌سازی کامپوننت بوم گرافی (`RoadmapCanvas`):**
  - توسعه بوم تعاملی با پشتیبانی از Pan, Zoom و Drag & Drop با `@dnd-kit` یا گراف برداری سفارشی.
  - رسم خطوط ارتباطی SVG با منحنی‌های نرم و جهت فلش.
  - استایل‌دهی کارت‌های گره متناسب با تم تاریک/روشن و دیزاین سیستم Samsung One UI.
- [ ] **گام ۴: سایدبار پالت و پنل تنظیمات نود (`RoadmapNodeInspector`):**
  - فرم ویرایش عنوان، انتخاب درس/آزمون، تنظیم XP و شرط بازگشایی.
  - ویزارد تولید خودکار با تعیین نوع پیش‌فرض مراحل.
- [ ] **گام ۵: اتصال به صفحه دوره و تست کامل:**
  - اتصال دکمه «نقشه راه بصری» در جدول دوره‌ها (`/admin/courses`) و ویرایش دوره.
  - تست چرخه‌های ساخت نود، ویرایش اتصالات، اعتبارسنجی گراف و ذخیره‌سازی پایدار.
