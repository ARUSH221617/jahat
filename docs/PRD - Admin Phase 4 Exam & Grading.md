# 📑 Product Requirement Document (PRD) — Phase 4: Exam & Grading Cockpit
**سند نیازمندی‌های محصول (PRD) برای پیاده‌سازی فاز ۴ پنل مدیریت سامانه آموزشی «جهت»**

---

## ۱. مشخصات و متادیتای سند (Document Metadata)
- **عنوان ویژگی:** مرکز مدیریت و طراحی آزمون‌ها و میز هوشمند تصحیح پاسخ‌برگ‌ها (`Exam & Grading Cockpit`)
- **فاز پیاده‌سازی:** فاز ۴ پنل مدیریت (مطابق با نقشه راه `docs/admin.md` و معماری `docs/web.md`)
- **وضعیت سند:** آماده توسعه و پیاده‌سازی (Ready for Implementation)
- **مسیرهای اصلی در کدبیس:**
  - `src/app/(admin)/admin/exams/` (لیست، ساخت و ویرایش آزمون‌ها)
  - `src/app/(admin)/admin/exams/submissions/` (میز مدیریت برگه‌ها و تصحیح نمرات)
  - `src/app/api/admin/exams/` (اندپوینت‌های CRUD و متدهای سرور)

---

## ۲. خلاصه اجرایی و منطق حاکم بر آزمون‌ها و انتخاب Boss Battle (Executive Summary & Architecture Logic)

فاز ۴ پنل مدیریت «جهت» ابزار یکپارچه تعریف، مدیریت و تصحیح آزمون‌های آموزشی را فراهم می‌کند.

### ۲.۱. ساختار غول‌ها و کاتالوگ کاراکترها (Predefined Boss Catalog & Visual Selector):
1. **کاتالوگ غول‌های از پیش‌تعریف‌شده (System Preset Boss Catalog):**
   - غول‌ها (Bosses) موجودیت‌های ثابتی هستند که دارای آیدی، نام، کاراکتر، آیکون/تصویر بندانگشتی (Thumbnail)، انیمیشن‌های مبارزه و مشخصات پیش‌فرض هستند.
   - ادمین در هنگام تعریف آزمون نوع `BOSS_BATTLE`، به جای تایپ دستی اطلاعات یا ساخت غول از صفر، یکی از باس‌های کاتالوگ رسمی سیستم را به صورت بصری انتخاب می‌کند (یا گزینه «انتخاب تصادفی / Random» را فعال می‌نماید).
2. **جدول مشخصات و کاتالوگ غول‌ها (Boss Preset Registry):**

| شناسه باس (`id` / `bossType`) | عنوان فارسی کاراکتر | توضیحات و تم آموزشی | تصویر بندانگشتی / آیکون (`thumbnail`) | انیمیشن و سبک (`animationKey`) |
| :--- | :--- | :--- | :--- | :--- |
| `MATH_GOLEM` | **غول سنگی معادلات** | مباحث جبر، معادلات درجه دو و اتحادها | `/assets/bosses/math_golem_thumb.png` | `golem_rock_slam` |
| `SHADOW_ALGEBRA` | **سایه تاریک نامعادلات** | نامعادلات، قدر مطلق و عبارات جبری پیچیده | `/assets/bosses/shadow_algebra_thumb.png` | `shadow_vortex_pulse` |
| `VECTOR_DRAGON` | **اژدهای هندسه و بردارها** | هندسه تحلیلی، دایره، ماتریس و بردار | `/assets/bosses/vector_dragon_thumb.png` | `dragon_fire_breath` |
| `CHRONO_TITAN` | **تایتان زمان و توابع** | تابع، حد و پیوستگی، مشتق و انتگرال | `/assets/bosses/chrono_titan_thumb.png` | `chrono_time_warp` |
| `LOGIC_BEAST` | **هیولای منطق و استدلال** | منطق ریاضی، ترکیبیات و احتمال | `/assets/bosses/logic_beast_thumb.png` | `logic_laser_strike` |
| `RANDOM` | **انتخاب تصادفی (Random Selection)** | سیستم در هر آزمون به صورت پویا یکی از باس‌های بالا را تخصیص می‌دهد | `/assets/bosses/random_boss_thumb.png` | `dynamic_random` |

3. **سطح سختی آزمون (Exam Difficulty Strategy):**
   - آزمون‌ها دارای سه درجه سختی استاندارد هستند: **`EASY` (آسان)**، **`MEDIUM` (متوسط)** و **`HARD` (سخت)**.
   - ادمین می‌تواند سطح سختی مشخصی را تعیین کند یا آن را روی حالت **«تخصیص تصادفی برای هر مرحله (Random Difficulty)»** قرار دهد.
4. **انواع آزمون‌ها:**
   - `MINI_EXAM` (آزمونک‌های سریع پایان جلسه)
   - `CHAPTER_EXAM` (آزمون جامع سرفصل/فصل)
   - `BOSS_BATTLE` (آزمون مبارزه با غول انتخابی یا تصادفی همراه با نوار سلامت Boss و Damage Points)
   - `FINAL_EXAM` (آزمون نهایی دوره)
5. **میز هوشمند تصحیح پاسخ‌برگ (Grading Cockpit):**
   - ابزار جامع بررسی پاسخ‌برگ‌های دست‌نویس آپلود شده دانش‌آموزان (`PAPER_UPLOAD`) با ویوئر تعاملی (Zoom, Pan, Rotate 90°).
   - بارم‌بندی دقیق هر سؤال و ثبت بازخورد تشریحی و یادداشت مربی.
   - محاسبه خودکار نمره نهایی، وضعیت قبولی و تعیین شکست غول در سابمیشن.

*(توجه: کلیه بخش‌های مربوط به هوش مصنوعی و آنالیز ضعف تشخیصی به فاز ۵ منتقل شده و در این فاز پیاده‌سازی نمی‌گردد).*

---

## ۳. مدل‌های داده و اسکیمای دیتابیس (Data Models & Prisma Schema)

```prisma
enum ExamType {
  MINI_EXAM
  CHAPTER_EXAM
  BOSS_BATTLE
  FINAL_EXAM
}

enum ExamDifficulty {
  EASY
  MEDIUM
  HARD
}

// باس‌های از پیش‌تعریف‌شده و ثابت سیستم
enum PredefinedBossType {
  MATH_GOLEM      // غول سنگی معادلات
  SHADOW_ALGEBRA  // سایه تاریک نامعادلات
  VECTOR_DRAGON   // اژدهای هندسه و بردارها
  CHRONO_TITAN    // تایتان زمان و توابع
  LOGIC_BEAST     // هیولای منطق
}

enum QuestionType {
  TRUE_FALSE
  MULTIPLE_CHOICE
  SHORT_ANSWER
  DESCRIPTIVE
}

enum SubmissionType {
  IN_APP_INPUT
  PAPER_UPLOAD
}

model Exam {
  id             String              @id @default(cuid())
  courseId       String
  title          String
  description    String?
  type           ExamType            @default(MINI_EXAM)
  difficulty     ExamDifficulty      @default(MEDIUM)
  isRandomDiff   Boolean             @default(false) @map("is_random_diff") // سختی تصادفی
  
  // انتخاب باس از کاتالوگ (در صورت نال بودن و نوع BOSS_BATTLE، به عنوان انتخاب تصادفی در نظر گرفته می‌شود)
  bossType       PredefinedBossType?
  isRandomBoss   Boolean             @default(false) @map("is_random_boss") // غول تصادفی
  
  durationMin    Int                 @default(30)
  passScore      Float               @default(50.0)
  xpReward       Int                 @default(100)
  course         Course              @relation(fields: [courseId], references: [id], onDelete: Cascade)
  questions      ExamQuestion[]
  submissions    ExamSubmission[]
  createdAt      DateTime            @default(now())
  updatedAt      DateTime            @updatedAt

  @@index([courseId])
  @@index([type])
}

model ExamQuestion {
  id              String             @id @default(cuid())
  examId          String
  skillCategoryId String?
  questionText    String
  mediaUrl        String?            // تصویر ضمیمه صورت سؤال یا فرمول
  type            QuestionType       @default(MULTIPLE_CHOICE)
  submissionType  SubmissionType     @default(IN_APP_INPUT)
  options         Json?              // [{ id: "A", text: "...", isCorrect: true }]
  correctAnswer   String?            // پاسخ صحیح برای کلید تستی/کوتاه
  rubric          String?            // راهنمای تصحیح برای مصحح
  score           Float              @default(1.0)
  damagePoints    Int?               @default(50) // میزان آسیب وارده به غول
  order           Int                @default(0)
  exam            Exam               @relation(fields: [examId], references: [id], onDelete: Cascade)
  answers         QuestionAnswer[]
  createdAt       DateTime           @default(now())
  updatedAt       DateTime           @updatedAt

  @@index([examId, order])
}

model ExamSubmission {
  id             String              @id @default(cuid())
  examId         String
  userId         String
  assignedBoss   PredefinedBossType? // باسی که برای این آزمون/دانش‌آموز تخصیص یافته است
  assignedDiff   ExamDifficulty      @default(MEDIUM) // سطح سختی تخصیص‌یافته
  totalScore     Float               @default(0.0)
  isPassed       Boolean             @default(false)
  bossDefeated   Boolean             @default(false)
  status         String              @default("PENDING_REVIEW") // AUTO_GRADED, PENDING_REVIEW, GRADED
  feedback       String?
  startedAt      DateTime            @default(now())
  submittedAt    DateTime?
  exam           Exam                @relation(fields: [examId], references: [id], onDelete: Cascade)
  user           User                @relation(fields: [userId], references: [id], onDelete: Cascade)
  answers        QuestionAnswer[]
  createdAt      DateTime            @default(now())
  updatedAt      DateTime            @updatedAt

  @@index([userId, examId])
  @@index([status])
}

model QuestionAnswer {
  id              String         @id @default(cuid())
  submissionId    String
  questionId      String
  answerText      String?
  selectedOption  String?
  uploadedFileUrl String?        // تصویر برگه اسکن‌شده دست‌نویس
  scoreAwarded    Float          @default(0.0)
  isCorrect       Boolean?
  instructorNote  String?
  submission      ExamSubmission @relation(fields: [submissionId], references: [id], onDelete: Cascade)
  question        ExamQuestion   @relation(fields: [questionId], references: [id], onDelete: Cascade)
  createdAt       DateTime       @default(now())

  @@index([submissionId, questionId])
}
```

---

## ۴. معماری صفحات و رابط کاربری (UI/UX & Page Architecture)

### ۴.۱. ساختار فایل‌ها و مسیرها در `src/app/(admin)/admin/exams/`
```
src/app/(admin)/admin/exams/
├── page.tsx                           # لیست آزمون‌ها با فیلتر نوع، دوره و سطح سختی
├── exams-table.tsx                    # جدول آزمون‌ها با بج‌های تصویری Boss و درجه سختی
├── new/page.tsx                       # صفحه ساخت آزمون جدید
├── [id]/edit/page.tsx                 # استودیوی ویرایش آزمون و بانک سؤالات
├── components/
│   ├── ExamForm.tsx                   # فرم مشخصات پایه، دوره، مدت‌زمان و انتخاب حالت سختی
│   ├── BossCatalogSelector.tsx        # انتخاب‌گر گرید تصویری کاراکترهای Boss با Thumbnail
│   ├── QuestionListBuilder.tsx        # لیست سؤالات با قابلیت Drag & Drop ترتیب (@dnd-kit)
│   └── QuestionEditorModal.tsx        # مودال جامع طراحی سؤال (تستی، تشریحی، آپلود برگه)
└── submissions/
    ├── page.tsx                       # میز سابمیشن‌ها (فیلتر: PENDING_REVIEW, GRADED)
    ├── submissions-table.tsx          # جدول پاسخ‌برگ‌ها، نمره، باس اختصاص‌یافته و مشخصات دانش‌آموز
    └── [submissionId]/grade/
        ├── page.tsx                   # میز کار تعاملی تصحیح پاسخ‌برگ (Grading Cockpit)
        └── GradingCockpitClient.tsx   # کلاینت دارای ویوئر تصویر، فرم نمره‌دهی و محاسبه نمره
```

---

## ۵. جزئیات ماژول‌ها و مشخصات فنی (Module Specifications)

### ۵.۱. انتخاب‌گر بصری کاتالوگ غول‌ها (`BossCatalogSelector.tsx`)
- نمایش گرید کارت‌های بصری کاراکترهای Boss همراه با:
  - آیکون / تصویر تامبنیل کاراکتر (`thumbnail`).
  - عنوان فارسی غول (مانند «غول سنگی معادلات»، «تایتان زمان و توابع»).
  - نشان تم انیمیشن (`Animation Badge`).
  - کارت ویژه **«انتخاب تصادفی غول (Random Boss)»** با آیکون تاس/اتفاقی.
- با کلیک روی هر کارت، شناسه باس انتخابی در استیت فرم آزمون ست می‌شود.

### ۵.۲. استودیوی طراحی آزمون (`Exam Studio`)
- **فیلدهای پایه آزمون:**
  - انتخاب دوره مربوطه (`courseId`).
  - عنوان و توضیحات آزمون.
  - مدت زمان برگزاری به دقیقه (`durationMin`).
  - حداقل نمره قبولی (`passScore`) و پاداش تجربه (`xpReward`).
- **تنظیمات نوع و سطح سختی (Difficulty & Boss Settings):**
  - انتخاب نوع آزمون: `MINI_EXAM`، `CHAPTER_EXAM`، `BOSS_BATTLE` یا `FINAL_EXAM`.
  - تنظیم سطح سختی: انتخاب یکی از گزینه‌های `EASY`، `MEDIUM`، `HARD` یا فعال‌سازی سوئیچ **«تخصیص تصادفی درجه سختی (Random Difficulty)»**.
  - در حالت `BOSS_BATTLE`: انتخاب غول از کامپوننت `BossCatalogSelector`.
- **طراح بانک سؤالات (Question Builder):**
  - مرتب‌سازی با درگ اند دراپ (`order`).
  - پشتیبانی از ۴ ساختار سؤالی:
    1. **چندگزینه‌ای (`MULTIPLE_CHOICE`):** تعریف گزینه‌ها، علامت‌گذاری گزینه درست، بارم نمره و امتیاز آسیب به غول (`damagePoints`).
    2. **صحیح / غلط (`TRUE_FALSE`):** کلید صحیح/غلط با بارم.
    3. **پاسخ کوتاه (`SHORT_ANSWER`):** مقدار کلیدی مورد انتظار.
    4. **تشریحی و برگه دست‌نویس (`PAPER_UPLOAD`):** تعیین راهنمای تصحیح برای استاد (`rubric`) و حداکثر بارم.

### ۵.۳. میز هوشمند تصحیح پاسخ‌برگ (`Grading Cockpit`)
محیطی ارگونومیک، دو ستونه و بهینه‌سازی‌شده برای زبان فارسی و چیدمان RTL:
- **پنل نمایش پاسخ‌برگ دانش‌آموز (ستون سمت راست):**
  - کامپوننت ویوئر پیشرفته با قابلیت‌های تعاملی:
    - **زوم پیوسته (Continuous Zoom):** بزرگ‌نمایی تصویر پاسخ دست‌نویس با چرخ ماوس یا دکمه‌های کنترلی.
    - **جابجایی (Pan & Drag):** حرکت آزادانه روی بخش‌های مختلف برگه با موس.
    - **چرخش ۹۰ درجه (Rotate 90° Clockwise):** برای اصلاح سریع تصاویری که به صورت افقی یا وارونه عکس‌برداری شده‌اند.
    - **باز کردن تصویر اصلی:** در تب جدید با حداکثر رزولوشن اصلی.
  - در صورت پاسخ متنی، نمایش بلوک متن تایپ‌شده دانش‌آموز.
- **پنل فرم نمره‌دهی و ثبت بازخورد (ستون سمت چپ):**
  - نمایش سؤال، متن، گزینه انتخابی و راهنمای تصحیح (Rubric).
  - فیلد عددی بارم داده‌شده به سؤال (با اعتبارسنجی خودکار عدم تجاوز از سقف بارم).
  - فیلد ثبت یادداشت و راهنمایی مصحح برای هر سؤال (`instructorNote`).
  - کارت خلاصه نتایج: نمایش نام و تامبنیل غول مبارزه‌شده، محاسبه زنده مجموع نمرات، مقایسه با نمره قبولی (`passScore`) و تعیین وضعیت شکست دادن Boss.
  - دکمه‌های اقدام:
    - **«ذخیره موقت»**
    - **«ثبت نهایی و صدور کارنامه»** (تغییر وضعیت سابمیشن به `GRADED`).

---

## ۶. مشخصات API و اندپوینت‌های موردنیاز (REST API Endpoints)

| متد | آدرس اندپوینت (Endpoint) | دسترسی | شرح عملکرد |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/exams` | `courses.access` | دریافت لیست آزمون‌ها با فیلتر نوع، دوره و سطح سختی |
| `POST` | `/api/admin/exams` | `courses.access` | ایجاد آزمون جدید با سؤالات و تنظیمات کاتالوگ Boss |
| `GET` | `/api/admin/exams/[id]` | `courses.access` | دریافت جزئیات یک آزمون به همراه بانک سؤالات |
| `PUT` | `/api/admin/exams/[id]` | `courses.access` | ویرایش مشخصات، بارم‌ها و سؤالات آزمون |
| `DELETE` | `/api/admin/exams/[id]` | `courses.access` | حذف آزمون و وابستگی‌های آن |
| `GET` | `/api/admin/exams/submissions` | `courses.access` | لیست پاسخ‌برگ‌ها با فیلتر وضعیت (`PENDING_REVIEW`, `GRADED`) |
| `GET` | `/api/admin/exams/submissions/[id]` | `courses.access` | دریافت کامل سابمیشن، تصاویر برگه و سؤالات برای تصحیح |
| `POST` | `/api/admin/exams/submissions/[id]/grade` | `courses.access` | ثبت نمرات تشریحی، فیدبک مربی و نهایی‌سازی کارنامه |

---

## ۷. گام‌های اجرایی و چک‌لیست پیاده‌سازی فاز ۴ (Implementation Checklist)

- [ ] **گام ۱: توسعه و به‌روزرسانی مدل‌های دیتابیس در Prisma:**
  - ثبت انام‌های `ExamType`، `ExamDifficulty`، `PredefinedBossType`، `QuestionType`، `SubmissionType`.
  - ایجاد مدل‌های `Exam`، `ExamQuestion`، `ExamSubmission`، `QuestionAnswer` و فیلدهای `isRandomBoss` و `isRandomDiff`.
- [ ] **گام ۲: پیاده‌سازی ثابت‌ها و کاتالوگ Bossها (`src/lib/constants/bosses.ts`):**
  - تعریف شناسه، عنوان، مسیر تصاویر تامبنیل و کلید انیمیشن باس‌ها.
- [ ] **گام ۳: پیاده‌سازی APIهای ادمین (`/api/admin/exams`):**
  - پیاده‌سازی CRUD آزمون‌ها، سؤالات و لاجیک تخصیص Boss و Difficulty.
  - پیاده‌سازی اندپوینت‌های دریافت و ثبت نمره پاسخ‌برگ‌ها (`/submissions/[id]/grade`).
- [ ] **گام ۴: پیاده‌سازی رابط کاربری مدیریت آزمون‌ها (`/admin/exams`):**
  - صفحه جدول آزمون‌ها با نمایش تامبنیل و بج باس (`/admin/exams/page.tsx`).
  - کامپوننت سلکتور بصری کاتالوگ غول‌ها (`BossCatalogSelector.tsx`).
  - فرم ایجاد و ویرایش آزمون (`ExamForm.tsx`).
  - کامپوننت ساخت بانک سؤالات با درگ اند دراپ و پشتیبانی از سؤالات تستی، کوتاه و آپلود برگه (`QuestionListBuilder.tsx`).
- [ ] **گام ۵: پیاده‌سازی میز کار تصحیح پاسخ‌برگ (`Grading Cockpit`):**
  - صفحه لیست سابمیشن‌ها و پاسخ‌برگ‌های منتظر تصحیح (`/admin/exams/submissions/page.tsx`).
  - صفحه میز کار تعاملی تصحیح (`/admin/exams/submissions/[id]/grade/page.tsx`).
  - ویوئر تصویر پاسخ‌برگ دست‌نویس با کنترل‌های Zoom, Pan, Rotate 90°.
  - فرم ورود سطر به سطر نمرات و ثبت بازخورد مربی با محاسبه خودکار کارنامه.
- [ ] **گام ۶: تست و اعتبارسنجی (Testing & Verification):**
  - تست چرخه کامل انتخاب باس از کاتالوگ تصویری، ساخت سؤالات، ثبت سابمیشن و تصحیح برگه در پنل ادمین.
