# 🌐 Jahat Web & Server Implementation Plan (`web.md`)

سند جامع معماری، طراحی دیتابیس، APIها، زیرسیستم هوش مصنوعی، ارتباطات بلادرنگ (چت و پشتیبانی)، گیمیفیکیشن و فهرست تسک‌های اجرایی برای سرور و وب‌سایت اصلی «جهت» (Next.js App Router, Prisma ORM, PostgreSQL).

---

## ۱. مرور معماری و اهداف سرور (Architecture Overview)

پروژه وب‌سایت و سرور «جهت» بر پایه **Next.js (App Router)**، **Prisma ORM**، پایگاه داده **PostgreSQL** و **AI SDK / OpenRouter** توسعه یافته است. در این معماری، سرور علاوه بر ارائه پنل وب عمومی و پنل مدیریت، به عنوان **Core Backend & REST/SSE/WebSocket API Server** برای اپلیکیشن موبایل فلاتر عمل می‌کند.

### اهداف اصلی سرور:
1. **زیرسیستم اختصاصی آپلود مستقیم و پردازش هوشمند ویدیو (S3 Presigned + FFmpeg HLS AES-128):** پشتیبانی از بارگذاری مستقیم فایل‌های حجیم و چند گیگابایتی به فضای ابری S3 (تک‌فایلی و قطعه‌ای چندبخشی)، انکودینگ خودکار پس‌زمینه با BullMQ و FFmpeg به رزولوشن‌های تطبیقی (1080p, 720p, 480p, 360p) و رمزنگاری ایمن سگمنت‌های HLS با کلید ۱۶ بایتی AES-128.
2. **مدیریت خرید و ثبت‌نام دوره‌ها (Enrollment & Purchases):** فعال‌سازی خودکار دوره و تولید Roadmap اولیه پس از تراکنش موفق.
3. **موتور نقشه راه آموزشی (Duolingo-style Roadmap Engine):** ایجاد ساختار سلسله‌مراتبی Course ➔ Roadmap ➔ Chapter ➔ Lesson ➔ Steps/Activities با مدیریت وضعیت قفل بودن، وابستگی‌ها و پیشرفت دانش‌آموز.
4. **پلتفرم تعاملی ویدیو (Interactive Video Management):** مدیریت بخش‌بندی ویدیو (Video Chapters/Timestamps)، کوییزهای درون ویدیو (In-Video Quizzes) و کامنت‌های متصل به تایم‌استمپ.
5. **موتور آزمون و ارزیابی (Exam, Mini-Exam & Boss Battle Engine):** تعریف انواع آزمون، ثبت پاسخ‌های تستی و آپلود پاسخ‌برگ دست‌نویس تشریحی، تصحیح خودکار و ثبت کارنامه.
6. **موتور تشخیصی ضعف و تحلیل هوش مصنوعی (AI Remedial Diagnostics & Recommendations):** تحلیل خطاهای دانش‌آموز بر اساس تگ‌های مهارتی، شناسایی ضعف‌های آموزشی و تولید پیشنهادات جبرانی دقیق (ویدیو، تمرین، فصل، تایم‌استمپ).
7. **زیرسیستم ارتباطی و چت بلادرنگ (Telegram-like Chat Backend):** پشتیبانی از چت خصوصی، گروه‌های آموزشی دوره، کانال‌های اطلاع‌رسانی، چت پشتیبانی و تیکتینگ همراه با آپلود انواع مدیا (متن، عکس، صوت، ویدیو، فایل).
8. **موتور گیمیفیکیشن متمرکز (Gamification Core):** محاسبه و پاداش XP، محاسبه Streak روزانه با احتساب Freeze، اهدای بج‌ها و Achievementها، نگهداری درخت مهارت (Skill Tree)، جدول رتبه‌بندی (Leaderboards) و وضعیت موجودیت مجازی (Pet State).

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
│ Video & Media   │ │  Course/Roadmap │ │   Exam & Boss Battle   │ │  Chat & Messaging   │
│ Transcoder (HLS)│ │     Engine      │ │  & AI Remedial Engine  │ │    & Support Hub    │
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

برای پوشش کامل قابلیت‌ها، مدل‌های زیر در `prisma/schema.prisma` پیاده‌سازی شده‌اند:

```prisma
// ==========================================
// 1. Video Ingestion & Encryption Architecture
// ==========================================

enum VideoStatus {
  DRAFT
  UPLOADING
  QUEUED
  PROCESSING
  READY
  FAILED
}

model MediaAsset {
  id               String        @id @default(cuid())
  title            String?
  originalFilename String        @map("original_filename")
  rawS3Key         String?       @map("raw_s3_key") // Temporary upload path
  hlsMasterUrl     String?       @map("hls_master_url") // Production .m3u8 playlist path
  thumbnailUrl     String?       @map("thumbnail_url") // Generated poster image
  storyboardVttUrl String?       @map("storyboard_vtt_url") // Scrubber preview VTT
  durationSec      Int           @default(0) @map("duration_sec")
  fileSize         BigInt        @default(0) @map("file_size")
  resolutions      String[]      @default([]) // ["360p", "480p", "720p", "1080p"]
  status           VideoStatus   @default(DRAFT)
  encodingProgress Int           @default(0) @map("encoding_progress") // 0 to 100%
  errorMessage     String?       @map("error_message")
  encryptionKey    MediaKey?
  lesson           CourseLesson? @relation(fields: [lessonId], references: [id], onDelete: SetNull)
  lessonId         String?       @unique @map("lesson_id")
  createdAt        DateTime      @default(now()) @map("created_at")
  updatedAt        DateTime      @updatedAt @map("updated_at")

  @@index([status])
}

model MediaKey {
  id        String     @id @default(cuid())
  assetId   String     @unique @map("asset_id")
  rawKeyHex String     @map("raw_key_hex") // 16-byte hex AES-128 key
  asset     MediaAsset @relation(fields: [assetId], references: [id], onDelete: Cascade)
  createdAt DateTime   @default(now()) @map("created_at")
}

// ==========================================
// 2. Course Enrollment & Roadmap Architecture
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
// 3. Interactive Video Player Elements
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
  xpEarned     Int          @default(0)
  quiz         InVideoQuiz  @relation(fields: [quizId], references: [id], onDelete: Cascade)
  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt    DateTime     @default(now())

  @@unique([userId, quizId])
}

model VideoComment {
  id           String        @id @default(cuid())
  lessonId     String
  userId       String
  timestampSec Int           // Bound video moment
  content      String
  parentId     String?
  parent       VideoComment? @relation("VideoCommentReplies", fields: [parentId], references: [id], onDelete: Cascade)
  replies      VideoComment[]@relation("VideoCommentReplies")
  user         User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  lesson       CourseLesson  @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt

  @@index([lessonId, timestampSec])
}

// ==========================================
// 4. Exams, Boss Battles & AI Diagnostics
// ==========================================

enum ExamType {
  MINI_EXAM
  CHAPTER_EXAM
  BOSS_BATTLE
  FINAL_EXAM
}

model Exam {
  id             String           @id @default(cuid())
  courseId       String
  title          String
  description    String?
  type           ExamType         @default(MINI_EXAM)
  durationMin    Int              @default(30)
  passScore      Float            @default(50.0)
  xpReward       Int              @default(100)
  bossName       String?          // e.g. "غول معادلات درجه دوم"
  bossAvatar     String?
  bossMaxHp      Int?             @default(500)
  difficulty     Float            @default(1.0)
  course         Course           @relation(fields: [courseId], references: [id], onDelete: Cascade)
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

model WeaknessDiagnosis {
  id                 String             @id @default(cuid())
  submissionId       String
  skillCategoryId    String
  severity           String             @default("MEDIUM") // LOW, MEDIUM, HIGH, CRITICAL
  conceptualMistake  String
  aiExplanation      String
  submission         ExamSubmission     @relation(fields: [submissionId], references: [id], onDelete: Cascade)
  skillCategory      SkillCategory      @relation(fields: [skillCategoryId], references: [id], onDelete: Cascade)
  recommendations    RemedialAction[]
  createdAt          DateTime           @default(now())

  @@index([submissionId, skillCategoryId])
}

model RemedialResource {
  id                 String           @id @default(cuid())
  skillCategoryId    String
  title              String
  type               String           // VIDEO_CLIP, BOOK_PAGE, PRACTICE_QUIZ
  contentUrl         String?          // e.g. Lesson URL with start & end seconds
  startSecond        Int?
  endSecond          Int?
  pageNumber         Int?
  skillCategory      SkillCategory    @relation(fields: [skillCategoryId], references: [id], onDelete: Cascade)
  remedialActions    RemedialAction[]
  createdAt          DateTime         @default(now())
}

model RemedialAction {
  id                 String            @id @default(cuid())
  diagnosisId        String
  resourceId         String
  isCompleted        Boolean           @default(false)
  completedAt        DateTime?
  diagnosis          WeaknessDiagnosis @relation(fields: [diagnosisId], references: [id], onDelete: Cascade)
  resource           RemedialResource  @relation(fields: [resourceId], references: [id], onDelete: Cascade)
  createdAt          DateTime          @default(now())
}

// ==========================================
// 5. Telegram-like Realtime Chat & Channels
// ==========================================

enum ChatRoomType {
  DIRECT
  COURSE_GROUP
  COURSE_CHANNEL
  SUPPORT_TICKET
}

model ChatRoom {
  id             String        @id @default(cuid())
  type           ChatRoomType  @default(DIRECT)
  title          String?
  avatar         String?
  courseId       String?
  isPinned       Boolean       @default(false)
  supportUserId  String?       // Assigned support agent / instructor
  course         Course?       @relation(fields: [courseId], references: [id], onDelete: SetNull)
  members        ChatMember[]
  messages       ChatMessage[]
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
}

model ChatMember {
  id             String    @id @default(cuid())
  roomId         String
  userId         String
  role           String    @default("MEMBER") // OWNER, ADMIN, MEMBER
  unreadCount    Int       @default(0)
  lastReadAt     DateTime  @default(now())
  room           ChatRoom  @relation(fields: [roomId], references: [id], onDelete: Cascade)
  user           User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([roomId, userId])
}

model ChatMessage {
  id             String    @id @default(cuid())
  roomId         String
  senderId       String
  content        String
  mediaType      String?   // IMAGE, VIDEO, AUDIO, VOICE, DOCUMENT
  mediaUrl       String?
  replyToId      String?
  isPinned       Boolean   @default(false)
  room           ChatRoom  @relation(fields: [roomId], references: [id], onDelete: Cascade)
  sender         User      @relation(fields: [senderId], references: [id], onDelete: Cascade)
  replyTo        ChatMessage? @relation("MessageReplies", fields: [replyToId], references: [id], onDelete: SetNull)
  replies        ChatMessage[]@relation("MessageReplies")
  createdAt      DateTime  @default(now())

  @@index([roomId, createdAt])
}

// ==========================================
// 6. Gamification, Streak & Pet Engine
// ==========================================

model UserGamification {
  id             String           @id @default(cuid())
  userId         String           @unique
  xp             Int              @default(0)
  level          Int              @default(1)
  streakDays     Int              @default(0)
  lastActiveDate DateTime         @default(now())
  streakFreezes  Int              @default(2) // Shield against missing a day
  user           User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  pet            UserPet?
  achievements   UserAchievement[]
  history        XpHistory[]
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt
}

model XpHistory {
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

### ۳.۱. پایپ‌لاین آپلود و انکودینگ هوشمند ویدیو (Media & Transcoding APIs)
- `POST /api/v1/media/upload-url`: دریافت لینک موقت امضاشده S3 برای آپلود مستقیم تک‌فایلی (`single`) یا چندبخشی چندگیگابایتی (`init-multipart`, `get-part-url`, `complete-multipart`, `abort-multipart`).
- `POST /api/v1/media/encode`: ارسال ویدیوی آپلودشده به صف انکودینگ پس‌زمینه BullMQ جهت تبدیل به کیفیت‌های 1080p, 720p, 480p, 360p و رمزنگاری HLS AES-128.
- `GET /api/v1/media/encode?assetId=...`: استعلام و پولینگ زنده درصد پیشرفت انکودینگ ویدیو (`encodingProgress`).
- `GET /api/v1/media/key?assetId=...`: تحویل امن کلید ۱۶ بایتی رمزنگاری به پلیر کلاینت (با اعتبارسنجی سشن کاربر یا پیش‌نمایش رایگان جلسه).
- `GET /api/v1/media/playlist?lesson=...&session=...`: تولید پلی‌لیست مستر HLS رمزنگاری‌شده متناسب با سشن دستگاه.

### ۳.۲. مسیرهای احراز هویت و کاربر (Auth & Profile)
- `POST /api/v1/auth/otp/send`: ارسال کد یکبار مصرف به شماره موبایل کاربر.
- `POST /api/v1/auth/otp/verify`: اعتبارسنجی OTP و صدور JWT Token / Session.
- `GET /api/v1/user/profile`: دریافت مشخصات دانش‌آموز، دوره‌های فعال، تراز گیمیفیکیشن و وضعیت پت.
- `PUT /api/v1/user/profile`: ویرایش نام، آواتار و اطلاعات پایه دانش‌آموز.

### ۳.۳. مسیرهای خرید و فعال‌سازی دوره (Commerce & Enrollment)
- `POST /api/v1/orders/create`: ثبت سفارش خرید دوره یا پکیج آموزشی.
- `POST /api/v1/payment/verify`: اعتبارسنجی تراکنش درگاه پرداخت (زرین‌پال)، ایجاد رکورد `Enrollment` و انتصاب خودکار `UserRoadmap` متناسب با پایه و دوره کاربر.
- `GET /api/v1/courses/my-courses`: لیست دوره‌های ثبت‌نام‌شده کاربر به همراه میزان پیشرفت کلی.

### ۳.۴. موتور نقشه راه و آموزش (Roadmap & Learning Engine)
- `GET /api/v1/roadmap/:courseId`: دریافت نقشه راه دوره، لیست گره‌ها (Nodes) و وضعیت قفل یا باز بودن هر گره برای کاربر (Duolingo-style tree).
- `GET /api/v1/roadmap/node/:nodeId`: دریافت جزئیات گره، محتوای ویدیو/درس/تسک، کوییزها و تمرینات مرتبط.
- `POST /api/v1/roadmap/node/:nodeId/complete`: ثبت اتمام مرحله، محاسبه نمره/ستاره، اهدای XP و باز کردن گره‌های بعدی نقشه راه.

### ۳.۵. پلیر تعاملی ویدیو (Interactive Video Player APIs)
- `GET /api/v1/lessons/:lessonId/player-data`: دریافت اطلاعات استریم ویدیو، لیست سرفصل‌ها (Video Chapters) با تایم‌استمپ، کوییزهای درون ویدیو (In-Video Quizzes) و اجازه Skip.
- `POST /api/v1/lessons/:lessonId/in-video-quiz/answer`: ارسال پاسخ کوییز متوقف‌کننده ویدیو، ارزیابی بلادرنگ پاسخ و اعطای XP لحظه‌ای.
- `GET /api/v1/lessons/:lessonId/comments`: دریافت کامنت‌ها و پرسش‌های درسی متصل به تایم‌استمپ خاص با امکان پاسخ مربی.
- `POST /api/v1/lessons/:lessonId/comments`: ثبت پرسش درسی روی ویدیو در یک زمان خاص (Timestamp-bound comment).

### ۳.۶. آزمون‌ها، آزمون‌های کوچک و Boss Battle (Exam & Evaluation)
- `GET /api/v1/exams/:examId`: دریافت آزمون، مدت زمان، نوع (Mini Exam, Boss Battle, Final Exam) و سؤالات.
- `POST /api/v1/exams/:examId/start`: آغاز زمان‌بندی آزمون و ثبت سشن پاسخ‌دهی.
- `POST /api/v1/exams/:examId/submit`: ثبت پاسخ‌های تستی، پاسخ‌های کوتاه و آپلود عکس برگه‌های دست‌نویس تشریحی.
- `GET /api/v1/exams/submissions/:submissionId`: دریافت کارنامه آزمون، درصد موفقیت، وضعیت شکست دادن Boss و گزارش نقاط قوت و ضعف.

### ۳.۷. موتور تحلیل ضعف و پیشنهادات هوش مصنوعی (AI Remedial Engine)
- `POST /api/v1/diagnostics/analyze-submission/:submissionId`: فراخوانی پایپ‌لاین تحلیل هوش مصنوعی روی پاسخ‌های نادرست، استخراج خطاهای مفهومی و تولید جدول ضعف‌ها (`WeaknessDiagnosis`).
- `GET /api/v1/diagnostics/recommendations/:submissionId`: دریافت لیست منابع جبرانی شخصی‌سازی‌شده تولید شده توسط AI (برش ویدیو از دقیقه X تا Y، صفحات کتاب، ۵ تمرین مشابه).
- `POST /api/v1/diagnostics/recommendation/:id/complete`: علامت‌گذاری تکمیل تسک جبرانی و ارزیابی مجدد آمادگی دانش‌آموز.

### ۳.۸. سیستم پیام‌رسان و چت بلادرنگ (Telegram-like Chat APIs)
- `GET /api/v1/chat/rooms`: لیست چت‌های خصوصی، گروه‌های درسی دوره، کانال‌های اطلاعیه و تیکت‌های پشتیبانی.
- `GET /api/v1/chat/rooms/:roomId/messages`: دریافت تاریخچه پیام‌ها با پشتیبانی از صفحه‌بندی (Pagination).
- `POST /api/v1/chat/rooms/:roomId/messages`: ارسال پیام جدید (متن، عکس، ویدیو، صوت، داکیومنت) و انتشار بلادرنگ از طریق WebSocket / SSE.
- `POST /api/v1/chat/upload`: آپلود امن فایل‌های چندرسانه‌ای در MinIO / S3 Storage.
- `GET /api/v1/chat/support/active-ticket`: دریافت وضعیت چت پشتیبان درسی و اتصال به مربی اختصاصی.

### ۳.۹. لایه گیمیفیکیشن و پیشرفت (Gamification & Pet APIs)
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
    Matcher[تطبیق راهکار با منابع سیستم: تایم‌استمپ ویدیو، کتاب، تمرین]
    StructuredOutput --> Matcher
    Matcher --> DB[(ذخیره در جدول WeaknessDiagnosis و Recommendations)]
    DB --> Client[ارسال نوتیفیکیشن و کارت‌های جبرانی به اپلیکیشن موبایل/وب]
```

---

## ۵. چک‌لیست تسک‌های اجرایی سرور و وب (Server Tasks Checklist)

### 🎬 فاز ۱: زیرسیستم آپلود و انکودینگ HLS ویدیو (Video Ingestion & Transcoder)
- [x] مدل‌های `MediaAsset`، `MediaKey` و ارتقای `CourseLesson` در پریزما.
- [x] توسعه رووت آپلود چندبخشی مستقیم S3 در `/api/v1/media/upload-url`.
- [x] پیاده‌سازی ورکر پردازش و ترنسکودر ویدیو با **BullMQ** و **FFmpeg** در `src/lib/services/video-transcoder.ts`.
- [x] رمزنگاری سگمنت‌های HLS با کلید ۱۶ بایتی AES-128 و تولید پلی‌لیست‌های مستر چندکیفیتی (1080p, 720p, 480p, 360p).
- [x] رووت‌های توزیع کلید استریم (`/api/v1/media/key`) و پایش وضعیت انکودینگ (`/api/v1/media/encode`).

### 🗺️ فاز ۲: موتور نقشه راه آموزشی (Duolingo-style Roadmap Engine)
- [ ] پیاده‌سازی سرویس ایجاد نقشه راه پیش‌فرض پس از خرید دوره.
- [ ] توسعه رووت‌های دریافت ساختار درختی نقشه راه (`GET /api/v1/roadmap/:courseId`).
- [ ] سیستم ارزیابی شروط بازگشایی گره‌ها و ثبت پیشرفت (`POST /api/v1/roadmap/node/:nodeId/complete`).

### 🎥 فاز ۳: پلیر ویدیوی تعاملی و ثبت پاسخ‌ها (Interactive Video)
- [ ] توسعه API دریافت متادیتای پلیر تعاملی (سرفصل‌ها، کوئیزهای متوقف‌کننده، کامنت‌های تایم‌استمپ‌دار).
- [ ] ذخیره و اعتبارسنجی پاسخ‌های کوئیز درون ویدیو و اهدای لحظه‌ای XP.
- [ ] سیستم ثبت و پاسخ به کامنت‌های متصل به تایم‌استمپ روی ویدیو.

### 📝 فاز ۴: آزمون‌ها، Boss Battle و تصحیح برگه (Exam & Battle Engine)
- [ ] توسعه سیستم مدیریت آزمون‌ها و فرمول محاسبه آسیب (Damage) به نوار سلامت Boss.
- [ ] سیستم دریافت پاسخ‌های تشریحی به همراه آپلود عکس برگه دست‌نویس دانش‌آموز به S3.
- [ ] اتصال به موتور محاسبه کارنامه و ارسال خودکار نتایج به پایپ‌لاین هوش مصنوعی.

### 🤖 فاز ۵: پایپ‌لاین هوش مصنوعی و تحلیل ضعف (AI Remedial Engine)
- [ ] پیاده‌سازی سرویس تحلیل ضعف با Vercel AI SDK و Structured Outputs.
- [ ] تطبیق هوشمند علت خطای دانش‌آموز با برش‌های ویدیویی (تایم‌استمپ‌ها) و تمرین‌های جبرانی.
- [ ] ارسال تسک‌های جبرانی به داشبورد و اپلیکیشن موبایل دانش‌آموز.

### 💬 فاز ۶: پیام‌رسان و چت بلادرنگ (Telegram-like Chat Backend)
- [ ] راه‌اندازی وب‌سوکت یا SSE برای انتقال بلادرنگ پیام‌های چت، گروه‌ها و کانال‌ها.
- [ ] سیستم آپلود فایل‌های رسانه‌ای (عکس، وویس، ویدیو، جزوات) در فضای ابری.
- [ ] ماژول تیکتینگ پشتیبانی درسی و اتصال به مربی اختصاصی.

### 🏆 فاز ۷: موتور گیمیفیکیشن، استریک و پت (Gamification Core)
- [ ] محاسبه و ثبت پاداش‌های XP و لول‌آپ کاربر.
- [ ] الگوریتم محاسبه Streak روزانه با احتساب محافظت Freeze در صورت عدم فعالیت یک‌روزه.
- [ ] پایش جدول امتیازات و رتبه‌بندی (Leaderboard) هفتگی و ماهانه.
- [ ] استیت ماشین موجودیت مجازی (پت): مراحل رشد، روحیه و لباس‌های بازشده.
