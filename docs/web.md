# 🌐 Jahat Web & Server Implementation Plan (`web.md`)

سند جامع معماری، طراحی دیتابیس، APIها، زیرسیستم هوش مصنوعی، ارتباطات بلادرنگ (چت و پشتیبانی)، گیمیفیکیشن و فهرست تسک‌های اجرایی برای سرور و وب‌سایت اصلی «جهت» (Next.js App Router, Prisma ORM, PostgreSQL).

---

## ۱. مرور معماری و اهداف سرور (Architecture Overview)

پروژه وب‌سایت و سرور «جهت» بر پایه **Next.js (App Router)**، **Prisma ORM**، پایگاه داده **PostgreSQL** و **AI SDK / OpenRouter** توسعه یافته است. در این معماری، سرور علاوه بر ارائه پنل وب عمومی و پنل مدیریت، به عنوان **Core Backend & REST/SSE/WebSocket API Server** برای اپلیکیشن موبایل فلاتر عمل می‌کند.

### اهداف اصلی سرور:
1. **مدیریت خرید و ثبت‌نام دوره‌ها (Enrollment & Purchases):** فعال‌سازی خودکار دوره و تولید Roadmap اولیه پس از تراکنش موفق.
2. **موتور نقشه راه آموزشی (Duolingo-style Roadmap Engine):** ایجاد ساختار سلسله‌مراتبی Course ➔ Roadmap ➔ Chapter ➔ Lesson ➔ Steps/Activities با مدیریت وضعیت قفل بودن، وابستگی‌ها و پیشرفت دانش‌آموز.
3. **پلتفرم تعاملی ویدیو (Interactive Video Management):** مدیریت بخش‌بندی ویدیو (Video Chapters/Timestamps)، کوییزهای درون ویدیو (In-Video Quizzes) و کامنت‌های متصل به تایم‌استمپ.
4. **موتور آزمون و ارزیابی (Exam, Mini-Exam & Boss Battle Engine):** تعریف انواع آزمون، ثبت پاسخ‌های تستی و آپلود پاسخ‌برگ دست‌نویس تشریحی، تصحیح خودکار و ثبت کارنامه.
5. **موتور تشخیصی ضعف و تحلیل هوش مصنوعی (AI Remedial Diagnostics & Recommendations):** تحلیل خطاهای دانش‌آموز بر اساس تگ‌های مهارتی، شناسایی ضعف‌های آموزشی و تولید پیشنهادات جبرانی دقیق (ویدیو، تمرین، فصل، تایم‌استمپ).
6. **زیرسیستم ارتباطی و چت بلادرنگ (Telegram-like Chat Backend):** پشتیبانی از چت خصوصی، گروه‌های آموزشی دوره، کانال‌های اطلاع‌رسانی، چت پشتیبانی و تیکتینگ همراه با آپلود انواع مدیا (متن، عکس، صوت، ویدیو، فایل).
7. **موتور گیمیفیکیشن متمرکز (Gamification Core):** محاسبه و پاداش XP، محاسبه Streak روزانه با احتساب Freeze، اهدای بج‌ها و Achievementها، نگهداری درخت مهارت (Skill Tree)، جدول رتبه‌بندی (Leaderboards) و وضعیت موجودیت مجازی (Pet State).

```
                     ┌──────────────────────────────────────────────┐
                     │          Next.js App Router (Jahat)          │
                     │                                              │
                     │  ┌──────────────┐      ┌──────────────────┐  │
                     │  │ Web UI / SSR │      │ REST / SSE APIs  │  │
                     │  └──────────────┘      └─────────┬────────┘  │
                     └──────────────────────────────────┼───────────┘
                                                        │
         ┌───────────────────┬──────────────────────────┼─────────────────────────┐
         │                   │                          │                         │
         ▼                   ▼                          ▼                         ▼
┌─────────────────┐ ┌─────────────────┐ ┌────────────────────────┐ ┌─────────────────────┐
│  Course/Roadmap │ │   Exam & Boss   │ │     AI Diagnostic      │ │  Chat, Messaging   │
│     Engine      │ │  Battle Engine  │ │  & Remedial Recommender│ │   & Support Hub     │
└────────┬────────┘ └────────┬────────┘ └───────────┬────────────┘ └──────────┬──────────┘
         │                   │                      │                         │
         └───────────────────┴──────────┬───────────┴─────────────────────────┘
                                        │
                                        ▼
                     ┌──────────────────────────────────────────────┐
                     │         Gamification & Progression           │
                     │      (XP, Streak, Pet, Achievements)         │
                     │                                              │
                     │       PostgreSQL Database (Prisma ORM)       │
                     └──────────────────────────────────────────────┘
```

---

## ۲. طراحی و توسعه مدل‌های داده در دیتابیس (Prisma Schema Design)

برای پوشش کامل قابلیت‌های ایده، مدل‌های زیر به فایل `prisma/schema.prisma` اضافه می‌شوند:

```prisma
// ==========================================
// 1. Course Enrollment & Roadmap Architecture
// ==========================================

model Enrollment {
  id           String      @id @default(cuid())
  userId       String
  courseId     String
  status       String      @default("ACTIVE") // ACTIVE, EXPIRED, CANCELLED
  createdAt    DateTime    @default(now())
  updatedAt    DateTime    @updatedAt
  user         User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  course       Course      @relation(fields: [courseId], references: [id], onDelete: Cascade)
  userRoadmaps UserRoadmap[]

  @@unique([userId, courseId])
  @@index([userId])
}

model Roadmap {
  id           String          @id @default(cuid())
  courseId     String
  title        String
  description  String?
  gradeId      String?
  order        Int             @default(0)
  nodes        RoadmapNode[]
  userRoadmaps UserRoadmap[]
  course       Course          @relation(fields: [courseId], references: [id], onDelete: Cascade)
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt
}

enum NodeType {
  VIDEO_LESSON
  READING_LESSON
  MINI_EXAM
  BOSS_BATTLE
  FINAL_EXAM
  CONSULTATION
  TASK
  ACTIVITY
}

model RoadmapNode {
  id            String            @id @default(cuid())
  roadmapId     String
  chapterId     String?
  lessonId      String?
  examId        String?
  title         String
  description   String?
  type          NodeType          @default(VIDEO_LESSON)
  order         Int               @default(0)
  xpReward      Int               @default(50)
  requiredNodeId String?          // Node dependency
  config        Json?             // Custom rules, passing grade, unlock criteria
  roadmap       Roadmap           @relation(fields: [roadmapId], references: [id], onDelete: Cascade)
  chapter       CourseChapter?    @relation(fields: [chapterId], references: [id], onDelete: SetNull)
  lesson        CourseLesson?     @relation(fields: [lessonId], references: [id], onDelete: SetNull)
  exam          Exam?             @relation(fields: [examId], references: [id], onDelete: SetNull)
  userProgress  UserNodeProgress[]
  skillTags     NodeSkillTag[]
  createdAt     DateTime          @default(now())
  updatedAt     DateTime          @updatedAt

  @@index([roadmapId, order])
}

model UserRoadmap {
  id           String             @id @default(cuid())
  userId       String
  roadmapId    String
  enrollmentId String
  status       String             @default("IN_PROGRESS") // IN_PROGRESS, COMPLETED
  currentOrder Int                @default(1)
  user         User               @relation(fields: [userId], references: [id], onDelete: Cascade)
  roadmap      Roadmap            @relation(fields: [roadmapId], references: [id], onDelete: Cascade)
  enrollment   Enrollment         @relation(fields: [enrollmentId], references: [id], onDelete: Cascade)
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
  stars         Int          @default(0) // 0 to 3 stars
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

// ==========================================
// 2. Interactive Video Player Elements
// ==========================================

model VideoChapter {
  id          String       @id @default(cuid())
  lessonId    String
  title       String
  startTime   Int          // In seconds
  endTime     Int          // In seconds
  order       Int          @default(0)
  isSkippable Boolean      @default(false)
  lesson      CourseLesson @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  createdAt   DateTime     @default(now())

  @@index([lessonId, startTime])
}

model InVideoQuiz {
  id            String             @id @default(cuid())
  lessonId      String
  timestampSec  Int                // Trigger point in seconds
  question      String
  type          String             @default("MULTIPLE_CHOICE") // MULTIPLE_CHOICE, TRUE_FALSE
  options       Json               // Array of { id: string, text: string, isCorrect: boolean }
  explanation   String?
  xpReward      Int                @default(10)
  lesson        CourseLesson       @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  answers       UserInVideoAnswer[]
  createdAt     DateTime           @default(now())

  @@index([lessonId, timestampSec])
}

model UserInVideoAnswer {
  id           String       @id @default(cuid())
  userId       String
  quizId       String
  selectedOpt  String
  isCorrect    Boolean
  createdAt    DateTime     @default(now())
  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  quiz         InVideoQuiz  @relation(fields: [quizId], references: [id], onDelete: Cascade)

  @@index([userId, quizId])
}

model VideoTimestampComment {
  id           String       @id @default(cuid())
  lessonId     String
  userId       String
  parentId     String?
  timestampSec Int?         // Specific point in video (optional)
  content      String
  status       String       @default("APPROVED") // PENDING, APPROVED, REJECTED
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt
  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  lesson       CourseLesson @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  parent       VideoTimestampComment?  @relation("CommentReplies", fields: [parentId], references: [id], onDelete: Cascade)
  replies      VideoTimestampComment[] @relation("CommentReplies")

  @@index([lessonId, timestampSec])
}

// ==========================================
// 3. Exams, Questions & Boss Battle Engine
// ==========================================

enum ExamType {
  MINI_EXAM
  CHAPTER_EXAM
  BOSS_BATTLE
  FINAL_EXAM
}

model Exam {
  id             String           @id @default(cuid())
  title          String
  description    String?
  type           ExamType         @default(MINI_EXAM)
  courseId       String?
  durationMin    Int              @default(30)
  passScore      Float            @default(50.0)
  totalScore     Float            @default(100.0)
  xpReward       Int              @default(100)
  bossMaxHealth  Int?             // For Boss Battles (e.g. 500 HP)
  bossName       String?
  bossAvatar     String?
  questions      ExamQuestion[]
  submissions    ExamSubmission[]
  roadmapNodes   RoadmapNode[]
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt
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

model SkillCategory {
  id          String         @id @default(cuid())
  title       String
  slug        String         @unique
  description String?
  parentId    String?
  parent      SkillCategory?  @relation("SkillTreeHierarchy", fields: [parentId], references: [id], onDelete: Cascade)
  children    SkillCategory[] @relation("SkillTreeHierarchy")
  questions   ExamQuestion[]
  nodeTags    NodeSkillTag[]
  remedials   RemedialResource[]
}

model NodeSkillTag {
  nodeId   String
  skillId  String
  node     RoadmapNode   @relation(fields: [nodeId], references: [id], onDelete: Cascade)
  skill    SkillCategory @relation(fields: [skillId], references: [id], onDelete: Cascade)

  @@id([nodeId, skillId])
}

model ExamQuestion {
  id              String             @id @default(cuid())
  examId          String
  skillCategoryId String?
  questionText    String
  mediaUrl        String?
  type            QuestionType       @default(MULTIPLE_CHOICE)
  submissionType  SubmissionType     @default(IN_APP_INPUT)
  options         Json?              // For MCQs: [{ id: "A", text: "...", isCorrect: true }]
  correctAnswer   String?            // For short answer / true-false
  rubric          String?            // For descriptive grading
  score           Float              @default(1.0)
  damagePoints    Int?               @default(50) // Damage inflicted to Boss upon correct answer
  order           Int                @default(0)
  exam            Exam               @relation(fields: [examId], references: [id], onDelete: Cascade)
  skillCategory   SkillCategory?     @relation(fields: [skillCategoryId], references: [id], onDelete: SetNull)
  answers         QuestionAnswer[]
  createdAt       DateTime           @default(now())
  updatedAt       DateTime           @updatedAt

  @@index([examId, order])
}

model ExamSubmission {
  id             String           @id @default(cuid())
  examId         String
  userId         String
  totalScore     Float            @default(0.0)
  isPassed       Boolean          @default(false)
  bossDefeated   Boolean          @default(false)
  status         String           @default("PENDING_REVIEW") // AUTO_GRADED, PENDING_REVIEW, GRADED
  feedback       String?
  startedAt      DateTime         @default(now())
  submittedAt    DateTime?
  exam           Exam             @relation(fields: [examId], references: [id], onDelete: Cascade)
  user           User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  answers        QuestionAnswer[]
  diagnostics    WeaknessDiagnosis[]
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt

  @@index([userId, examId])
}

model QuestionAnswer {
  id             String         @id @default(cuid())
  submissionId   String
  questionId     String
  answerText     String?
  selectedOption String?
  uploadedFileUrl String?       // Photo of paper answer
  scoreAwarded   Float          @default(0.0)
  isCorrect      Boolean?
  instructorNote String?
  submission     ExamSubmission @relation(fields: [submissionId], references: [id], onDelete: Cascade)
  question       ExamQuestion   @relation(fields: [questionId], references: [id], onDelete: Cascade)
  createdAt      DateTime       @default(now())

  @@index([submissionId, questionId])
}

// ==========================================
// 4. Weakness Diagnosis & AI Remedial System
// ==========================================

model WeaknessDiagnosis {
  id              String             @id @default(cuid())
  submissionId    String
  userId          String
  skillCategoryId String
  severity        String             @default("MEDIUM") // LOW, MEDIUM, HIGH, CRITICAL
  failedQuestions Json               // Array of question IDs & scores
  aiSummary       String             // Generated explanation of weakness
  recommendations RemedialRecommendation[]
  submission      ExamSubmission     @relation(fields: [submissionId], references: [id], onDelete: Cascade)
  user            User               @relation(fields: [userId], references: [id], onDelete: Cascade)
  skillCategory   SkillCategory      @relation(fields: [skillCategoryId], references: [id], onDelete: Cascade)
  createdAt       DateTime           @default(now())

  @@index([userId, skillCategoryId])
}

model RemedialResource {
  id              String             @id @default(cuid())
  skillCategoryId String
  title           String
  description     String?
  type            String             // VIDEO_CLIP, BOOK_PAGE, PRACTICE_EXAM, LESSON, TASK
  lessonId        String?
  startSec        Int?               // e.g. 750 (12:30)
  endSec          Int?               // e.g. 1080 (18:00)
  bookPageNum     Int?
  practiceCount   Int?
  skillCategory   SkillCategory      @relation(fields: [skillCategoryId], references: [id], onDelete: Cascade)
  recommendations RemedialRecommendation[]
  createdAt       DateTime           @default(now())
}

model RemedialRecommendation {
  id             String             @id @default(cuid())
  diagnosisId    String
  resourceId     String?
  title          String
  description    String
  actionType     String             // WATCH_VIDEO_CLIP, READ_BOOK_PAGE, SOLVE_EXERCISE, RETAKE_MINI_EXAM
  metadata       Json               // { lessonId, startSec, endSec, bookPage, exerciseCount }
  isCompleted    Boolean            @default(false)
  completedAt    DateTime?
  diagnosis      WeaknessDiagnosis  @relation(fields: [diagnosisId], references: [id], onDelete: Cascade)
  resource       RemedialResource?  @relation(fields: [resourceId], references: [id], onDelete: SetNull)
  createdAt      DateTime           @default(now())

  @@index([diagnosisId])
}

// ==========================================
// 5. Telegram-like Chat & Communication Hub
// ==========================================

enum ChannelChatType {
  DIRECT
  GROUP
  COURSE_CHANNEL
  SUPPORT_TICKET
}

model ChatRoom {
  id           String            @id @default(cuid())
  title        String
  avatar       String?
  type         ChannelChatType   @default(DIRECT)
  courseId     String?
  createdAt    DateTime          @default(now())
  updatedAt    DateTime          @updatedAt
  members      ChatRoomMember[]
  messages     ChatMessage[]

  @@index([type, courseId])
}

model ChatRoomMember {
  id           String       @id @default(cuid())
  roomId       String
  userId       String
  role         String       @default("MEMBER") // OWNER, ADMIN, INSTRUCTOR, SUPPORT, MEMBER
  unreadCount  Int          @default(0)
  lastReadAt   DateTime     @default(now())
  room         ChatRoom     @relation(fields: [roomId], references: [id], onDelete: Cascade)
  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([roomId, userId])
  @@index([userId])
}

enum MediaType {
  TEXT
  IMAGE
  VIDEO
  AUDIO
  VOICE_NOTE
  DOCUMENT
}

model ChatMessage {
  id           String        @id @default(cuid())
  roomId       String
  senderId     String
  mediaType    MediaType     @default(TEXT)
  content      String?       // Text content or caption
  mediaUrl     String?       // File URL in S3 / MinIO
  fileSize     Int?          // in bytes
  durationSec  Int?          // For audio/voice/video
  replyToId    String?
  isPinned     Boolean       @default(false)
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
  room         ChatRoom      @relation(fields: [roomId], references: [id], onDelete: Cascade)
  sender       User          @relation(fields: [senderId], references: [id], onDelete: Cascade)
  replyTo      ChatMessage?  @relation("MessageReplies", fields: [replyToId], references: [id], onDelete: SetNull)
  replies      ChatMessage[] @relation("MessageReplies")

  @@index([roomId, createdAt])
}

// ==========================================
// 6. Gamification, Progression & Pet System
// ==========================================

model UserGamification {
  id             String    @id @default(cuid())
  userId         String    @unique
  xp             Int       @default(0)
  level          Int       @default(1)
  currentStreak  Int       @default(0)
  longestStreak  Int       @default(0)
  streakFreezes  Int       @default(1)
  lastActiveDate DateTime  @default(now())
  user           User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  pet            UserPet?
  achievements   UserAchievement[]
  xpLogs         XpLog[]
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
}

model XpLog {
  id             String           @id @default(cuid())
  gamificationId String
  amount         Int
  reason         String           // LESSON_COMPLETE, QUIZ_PASS, BOSS_BATTLE, STREAK_MILESTONE
  metadata       Json?
  createdAt      DateTime         @default(now())
  gamification   UserGamification @relation(fields: [gamificationId], references: [id], onDelete: Cascade)

  @@index([gamificationId, createdAt])
}

model Achievement {
  id          String            @id @default(cuid())
  title       String
  slug        String            @unique
  description String
  badgeIcon   String
  category    String            // STREAK, LESSON, BOSS, SCORE, EXPLORATION
  xpReward    Int               @default(100)
  targetValue Int               @default(1) // e.g. 7 for 7-day streak
  users       UserAchievement[]
  createdAt   DateTime          @default(now())
}

model UserAchievement {
  id             String           @id @default(cuid())
  gamificationId String
  achievementId  String
  unlockedAt     DateTime         @default(now())
  gamification   UserGamification @relation(fields: [gamificationId], references: [id], onDelete: Cascade)
  achievement    Achievement      @relation(fields: [achievementId], references: [id], onDelete: Cascade)

  @@unique([gamificationId, achievementId])
}

model UserPet {
  id             String           @id @default(cuid())
  gamificationId String           @unique
  name           String           @default("جهت‌یار")
  species        String           @default("FALCON") // FALCON, OWL, FOX, DRAGON
  stage          Int              @default(1) // 1: Egg, 2: Baby, 3: Teen, 4: Master
  evolutionXp    Int              @default(0)
  mood           String           @default("HAPPY") // HAPPY, TIRED, HUNGRY, EXCITED
  equippedSkin   String?
  items          Json?            // Unlocked accessories/skins
  gamification   UserGamification @relation(fields: [gamificationId], references: [id], onDelete: Cascade)
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt
}
```

---

## ۳. معماری API و نقاط انتهایی (Server Endpoints Specification)

همه APIهای سرور تحت پیشوند استاندارد `/api/v1/` برای کلاینت‌های وب و موبایل در دسترس قرار می‌گیرند.

### ۳.۱. مسیرهای احراز هویت و کاربر (Auth & Profile)
- `POST /api/v1/auth/otp/send`: ارسال کد یکبار مصرف به شماره موبایل کاربر.
- `POST /api/v1/auth/otp/verify`: اعتبارسنجی OTP و صدور JWT Token / Session.
- `GET /api/v1/user/profile`: دریافت مشخصات دانش‌آموز، دوره‌های فعال، تراز گیمیفیکیشن و وضعیت پت.
- `PUT /api/v1/user/profile`: ویرایش نام، آواتار و اطلاعات پایه دانش‌آموز.

### ۳.۲. مسیرهای خرید و فعال‌سازی دوره (Commerce & Enrollment)
- `POST /api/v1/orders/create`: ثبت سفارش خرید دوره یا پکیج آموزشی.
- `POST /api/v1/payment/verify`: اعتبارسنجی تراکنش درگاه پرداخت (زرین‌پال)، ایجاد رکورد `Enrollment` و انتصاب خودکار `UserRoadmap` متناسب با پایه و دوره کاربر.
- `GET /api/v1/courses/my-courses`: لیست دوره‌های ثبت‌نام‌شده کاربر به همراه میزان پیشرفت کلی.

### ۳.۳. موتور نقشه راه و آموزش (Roadmap & Learning Engine)
- `GET /api/v1/roadmap/:courseId`: دریافت نقشه راه دوره، لیست گره‌ها (Nodes) و وضعیت قفل یا باز بودن هر گره برای کاربر (Duolingo-style tree).
- `GET /api/v1/roadmap/node/:nodeId`: دریافت جزئیات گره، محتوای ویدیو/درس/تسک، کوییزها و تمرینات مرتبط.
- `POST /api/v1/roadmap/node/:nodeId/complete`: ثبت اتمام مرحله، محاسبه نمره/ستاره، اهدای XP و باز کردن گره‌های بعدی نقشه راه.

### ۳.۴. پلیر تعاملی ویدیو (Interactive Video Player APIs)
- `GET /api/v1/lessons/:lessonId/player-data`: دریافت اطلاعات استریم ویدیو، لیست سرفصل‌ها (Video Chapters) با تایم‌استمپ، کوییزهای درون ویدیو (In-Video Quizzes) و اجازه Skip.
- `POST /api/v1/lessons/:lessonId/in-video-quiz/answer`: ارسال پاسخ کوییز متوقف‌کننده ویدیو، ارزیابی بلادرنگ پاسخ و اعطای XP لحظه‌ای.
- `GET /api/v1/lessons/:lessonId/comments`: دریافت کامنت‌ها و پرسش‌های درسی متصل به تایم‌استمپ خاص با امکان پاسخ مربی.
- `POST /api/v1/lessons/:lessonId/comments`: ثبت پرسش درسی روی ویدیو در یک زمان خاص (Timestamp-bound comment).

### ۳.۵. آزمون‌ها، آزمون‌های کوچک و Boss Battle (Exam & Evaluation)
- `GET /api/v1/exams/:examId`: دریافت آزمون، مدت زمان، نوع (Mini Exam, Boss Battle, Final Exam) و سؤالات.
- `POST /api/v1/exams/:examId/start`: آغاز زمان‌بندی آزمون و ثبت سشن پاسخ‌دهی.
- `POST /api/v1/exams/:examId/submit`: ثبت پاسخ‌های تستی، پاسخ‌های کوتاه و آپلود عکس برگه‌های دست‌نویس تشریحی.
- `GET /api/v1/exams/submissions/:submissionId`: دریافت کارنامه آزمون، درصد موفقیت، وضعیت شکست دادن Boss و گزارش نقاط قوت و ضعف.

### ۳.۶. موتور تحلیل ضعف و پیشنهادات هوش مصنوعی (AI Remedial Engine)
- `POST /api/v1/diagnostics/analyze-submission/:submissionId`: فراخوانی پایپ‌لاین تحلیل هوش مصنوعی روی پاسخ‌های نادرست، استخراج خطاهای مفهومی و تولید جدول ضعف‌ها (`WeaknessDiagnosis`).
- `GET /api/v1/diagnostics/recommendations/:submissionId`: دریافت لیست منابع جبرانی شخصی‌سازی‌شده تولید شده توسط AI (برش ویدیو از دقیقه X تا Y، صفحات کتاب، ۵ تمرین مشابه).
- `POST /api/v1/diagnostics/recommendation/:id/complete`: علامت‌گذاری تکمیل تسک جبرانی و ارزیابی مجدد آمادگی دانش‌آموز.

### ۳.۷. سیستم پیام‌رسان و چت بلادرنگ (Telegram-like Chat APIs)
- `GET /api/v1/chat/rooms`: لیست چت‌های خصوصی، گروه‌های درسی دوره، کانال‌های اطلاعیه و تیکت‌های پشتیبانی.
- `GET /api/v1/chat/rooms/:roomId/messages`: دریافت تاریخچه پیام‌ها با پشتیبانی از صفحه‌بندی (Pagination).
- `POST /api/v1/chat/rooms/:roomId/messages`: ارسال پیام جدید (متن، عکس، ویدیو، صوت، داکیومنت) و انتشار بلادرنگ از طریق WebSocket / SSE.
- `POST /api/v1/chat/upload`: آپلود امن فایل‌های چندرسانه‌ای در MinIO / S3 Storage.
- `GET /api/v1/chat/support/active-ticket`: دریافت وضعیت چت پشتیبان درسی و اتصال به مربی اختصاصی.

### ۳.۸. لایه گیمیفیکیشن و پیشرفت (Gamification & Pet APIs)
- `GET /api/v1/gamification/summary`: وضعیت امتیازات، XP جاری، تراز Level، تعداد روزهای استمرار (Streak)، تعداد محافظ Streak (Freeze) و دستاوردها.
- `GET /api/v1/gamification/skill-tree/:courseId`: درخت مهارت بصری کاربر (Skill Tree) با وضعیت شاخه‌های بازشده بر اساس دروس و Boss Battles.
- `GET /api/v1/gamification/leaderboard`: جدول رتبه‌بندی دانش‌آموزان بر اساس XP هفتگی، ماهانه و Streak.
- `GET /api/v1/gamification/pet`: دریافت وضعیت پت کاربر، نژاد، مرحله رشد (Egg/Baby/Teen/Master)، روحیه (Mood) و آیتم‌های تزئینی.
- `POST /api/v1/gamification/pet/interact`: تعامل با پت (غذا دادن، نوازش، تغییر پوسته) با استفاده از XP به دست آمده.

---

## ۴. ماژول هوش مصنوعی و پایپ‌لاین جبرانی (AI Remedial Pipeline)

یکی از بخش‌های کلیدی «جهت»، تحلیل هوشمند نمرات آزمون و ارائه پیشنهادات جبرانی دقیق است.

```mermaid
flowchart TD
    Submit[دانش‌آموز آزمون را سابمیت می‌کند] --> Evaluator[تصحیح آزمون و استخراج سؤالات نادرست]
    Evaluator --> Taxonomy[تطبیق سؤال با سرفصل و SkillCategory]
    Taxonomy --> PromptBuild[تولید ساختار Prompt تشخیصی با داده‌های درسی]
    PromptBuild --> AI[فراخوانی مدل LLM با Vercel AI SDK & OpenRouter]
    AI --> StructuredOutput[استخراج JSON ساختاریافته شامل علت ضعف و راهکار]
    StructuredOutput --> Matcher[تطبیق راهکار با منابع سیستم: تایم‌استمپ ویدیو، کتاب، تمرین]
    Matcher --> DB[(ذخیره در جدول WeaknessDiagnosis و Recommendations)]
    DB --> Client[ارسال نوتیفیکیشن و کارت‌های جبرانی به اپلیکیشن موبایل/وب]
```

### ساختار خروجی ساختاریافته هوش مصنوعی (Structured Output Schema):
```json
{
  "diagnosedWeakness": "جمع و تفریق اعداد جبری منفی و اولویت علامت‌ها",
  "skillSlug": "algebra-negative-numbers",
  "severity": "HIGH",
  "conceptualMistake": "دانش‌آموز در ضرب علامت منفی در پرانتز قواعد مثبت/منفی را اشتباه اعمال کرده است.",
  "recommendedActions": [
    {
      "actionType": "WATCH_VIDEO_CLIP",
      "lessonTitle": "معادلات جبری پایه",
      "lessonId": "lesson_cm123xyz",
      "startSec": 750,
      "endSec": 1080,
      "displayTimestamp": "12:30 تا 18:00",
      "reason": "توضیح مفهومی حل مثال ۲ در خصوص اعمال علامت منفی"
    },
    {
      "actionType": "READ_BOOK_PAGE",
      "bookTitle": "کتاب کار ریاضی جهت",
      "pageNumber": 45,
      "reason": "مطالعه جدول خلاصه قواعد تعیین علامت"
    },
    {
      "actionType": "SOLVE_EXERCISE",
      "exerciseCount": 5,
      "targetSkillId": "skill_neg_numbers",
      "reason": "تثبیت یادگیری با ۵ تمرین فوری قبل از آزمون مجدد"
    }
  ]
}
```

---

## ۵. برنامه‌ریزی و چک‌لیست تسک‌های اجرایی سرور و وب (Web Tasks Checklist)

### 🗄️ فاز ۱: زیرساخت دیتابیس و مدل‌های پریزما (Database & Core Schema)
- [ ] بازبینی و به‌روزرسانی `prisma/schema.prisma` با افزودن مدل‌های:
  - `Enrollment`, `Roadmap`, `RoadmapNode`, `UserRoadmap`, `UserNodeProgress`
  - `VideoChapter`, `InVideoQuiz`, `UserInVideoAnswer`, `VideoTimestampComment`
  - `Exam`, `ExamQuestion`, `ExamSubmission`, `QuestionAnswer`, `SkillCategory`, `NodeSkillTag`
  - `WeaknessDiagnosis`, `RemedialResource`, `RemedialRecommendation`
  - `ChatRoom`, `ChatRoomMember`, `ChatMessage`
  - `UserGamification`, `XpLog`, `Achievement`, `UserAchievement`, `UserPet`
- [ ] ایجاد مایگریشن پریزما (`npx prisma migrate dev --name add_jahat_roadmap_gamification_chat`).
- [ ] به‌روزرسانی اسکریپت `prisma/seed.ts` جهت ایجاد داده‌های اولیه دمو (دوره‌ها، نقشه راه تستی، گره‌های Duolingo، انواع آزمون‌ها و سؤالات، دستاوردهای گیمیفیکیشن، پت پیش‌فرض).

### 🛣️ فاز ۲: موتور نقشه راه و دسترسی دوره‌ها (Roadmap & Enrollment Engine)
- [ ] پیاده‌سازی سرویس `src/lib/services/enrollment-service.ts`:
  - ایجاد دسترسی خودکار پس از پرداخت موفق زرین‌پال.
  - کپی و اتصال یک نسخه شخصی `UserRoadmap` و مقداردهی اولیه وضعیت گره‌ها (`LOCKED` / `AVAILABLE`).
- [ ] پیاده‌سازی مسیر API نقشه راه `src/app/api/v1/roadmap/[courseId]/route.ts`:
  - برگرداندن ساختار درختی گراف آموزشی همراه با وضعیت هر گره، ستاره‌ها، نمره و قفل‌ها.
- [ ] پیاده‌سازی مسیر API جزئیات گره `src/app/api/v1/roadmap/node/[nodeId]/route.ts`.
- [ ] پیاده‌سازی موتور اتمام مرحله `src/app/api/v1/roadmap/node/[nodeId]/complete/route.ts`:
  - اعتبارسنجی تکمیل پیش‌نیازها.
  - محاسبه ستاره‌ها و تخصیص امتیاز XP در جدول گیمیفیکیشن.
  - باز کردن خودکار گره‌های وابسته بعدی در Roadmap.

### 🎬 فاز ۳: پلیر تعاملی ویدیو و سرویس‌های محتوا (Interactive Video Services)
- [ ] پیاده‌سازی مدیریت بخش‌های ویدیو `src/app/api/v1/lessons/[lessonId]/chapters/route.ts`.
- [ ] پیاده‌سازی سیستم کوییزهای درون ویدیو `src/app/api/v1/lessons/[lessonId]/in-video-quiz/route.ts`:
  - بازگرداندن کوییزها به ازای تایم‌استمپ ثانیه‌ای.
  - ثبت پاسخ کلاینت، محاسبه صحت پاسخ و واریز فوری XP.
- [ ] پیاده‌سازی سیستم کامنت و پرسش متصل به تایم‌استمپ `src/app/api/v1/lessons/[lessonId]/comments/route.ts`:
  - امکان ارسال سؤال برای مربی روی ثانیه مشخص ویدیو.
  - امکان پاسخ مربی/پشتیبان و ارسال نوتیفیکیشن به دانش‌آموز.

### 📝 فاز ۴: آزمون‌ها، پاسخ‌برگ تصویری و Boss Battle (Exam Engine)
- [ ] پیاده‌سازی ایجاد و مدیریت آزمون‌ها در پنل ادمین وب (`/admin/exams`).
- [ ] پیاده‌سازی API شروع و سابمیت آزمون `src/app/api/v1/exams/[examId]/submit/route.ts`:
  - تصحیح خودکار سؤالات تستی و چندگزینه‌ای.
  - ذخیره امن لینک عکس‌های آپلود شده پاسخ تشریحی (Paper Upload) در S3/MinIO.
- [ ] پیاده‌سازی مکانیک نبرد غول مرحله آخر (Boss Battle Engine):
  - محاسبه ضربات وارد شده به غول (Boss Damage) بر اساس تعداد پاسخ‌های صحیح دانش‌آموز.
  - تعیین شکست Boss و اهدای نشان اختصاصی و XP ویژه.
- [ ] ایجاد اینترفیس تصحیح برگه توسط مربی در پنل وب (`/admin/exams/grading`).

### 🤖 فاز ۵: موتور هوش مصنوعی تحلیل ضعف و پیشنهاد جبرانی (AI Diagnostic Engine)
- [ ] پیاده‌سازی پایپ‌لاین تشخیص ضعف هوشمند `src/lib/ai/diagnostic-agent.ts`:
  - تحلیل الگوهای غلط در کارنامه دانش‌آموز بر اساس مدل‌های شناختی.
  - فراخوانی Vercel AI SDK با خروجی ساختاریافته (Structured Output).
- [ ] اتصال خروجی هوش مصنوعی به منابع درسی موجود در پایگاه داده (برش ویدیو از ثانیه A تا B، تمرین‌های هدفمند و صفحات جزوه).
- [ ] پیاده‌سازی API دریافت و تکمیل پیشنهادات جبرانی `src/app/api/v1/diagnostics/route.ts`.

### 💬 فاز ۶: زیرساخت چت و ارتباطات تلگرام‌گونه (Telegram-like Chat Hub)
- [ ] راه‌اندازی روم‌های چت در دیتابیس (کانال‌های اطلاعیه، گروه‌های دوره، چت خصوصی با مربی و پشتیبان).
- [ ] پیاده‌سازی API دریافت و ارسال پیام با پشتیبانی از انواع مدیا (Text, Image, Video, Audio, Doc).
- [ ] پیاده‌سازی لایه رویدادهای بلادرنگ (Real-time Broadcast) با استفاده از Server-Sent Events (SSE) / WebSocket.
- [ ] ایجاد سیستم تیکتینگ و اتصال پشتیبان در پنل مدیریت وب (`/admin/support`).

### 🏆 فاز ۷: موتور گیمیفیکیشن، درخت مهارت و پت (Gamification & Pet Core)
- [ ] پیاده‌سازی سرویس متمرکز `src/lib/services/gamification-service.ts`:
  - متد `awardXp(userId, amount, reason)` به همراه لاگ تاریخچه.
  - متد `updateDailyStreak(userId)` برای محاسبه روزهای متوالی و اعمال Freeze در صورت غیبت مجاز.
  - متد `checkAndUnlockAchievements(userId)`.
- [ ] پیاده‌سازی تولید ساختار درختی مهارت‌ها `src/app/api/v1/gamification/skill-tree/[courseId]/route.ts`.
- [ ] پیاده‌سازی Leaderboard سراسری و دوره‌ای بر اساس پارامترهای XP و آزمون‌ها.
- [ ] پیاده‌سازی سیستم مدیریت پت (Pet Lifecycle & Mood Engine) و API تعامل با پت.

---

## ۶. یکپارچه‌سازی وب و کلاینت‌ها (Client-Server Contract)

- **استاندارد فرمت پاسخ:** تمام پاسخ‌ها با فرمت استاندارد `{ success: boolean, data?: any, error?: { code: string, message: string } }` برگردانده می‌شوند.
- **پشتیبانی کامل از زبان فارسی و تقویم شمسی:** تاریخ‌ها و اعلان‌ها با در نظر گرفتن مبدا زمانی ایران و فرمت شمسی (Jalali) آماده‌سازی می‌شوند.
- **کنترل خطا و Rate Limiting:** اعمال لایه محافظ در برابر درخواست‌های مکرر در مسیرهای آزمون و هوش مصنوعی.
