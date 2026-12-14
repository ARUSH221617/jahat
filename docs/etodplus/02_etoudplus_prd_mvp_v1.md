# EtoudPlus Clone — Product Requirements Document (PRD): MVP v1.0 (Teacher & Student Core)

**Release:** MVP v1.0 — Teacher (`T-Bot`) + Student (`S-Bot`) Classroom Platform  
**Scope Strategy:** Build the highest-value daily teaching & learning loop first; defer Principal (`M-Bot`), Parent (`P-Bot`), RFID Gate Hardware, Bulk SMS, and Accounting to v1.5/v2.0  
**Platform:** Responsive Web App & Installable PWA (RTL Persian-First, Jalali Calendar Native)  
**Date:** December 11, 2026  

---

## 1. MVP Scope & MoSCoW Prioritization

To launch fast with high visual and engineering polish, MVP v1.0 strictly separates **Build Now (Teacher + Student Core)** from **Defer to v1.5+**:

| Priority | Modules Included / Deferred | Rationale |
| :--- | :--- | :--- |
| **MUST HAVE (MVP v1.0)** | Unified Auth & Saved Accounts; Teacher SMS OTP Signup; 30-Day **ClassShare** Student Invite Links; **T-Bot** (Classes, AI Lesson Plans/Booklets/Assignments/Exams, Voice & Manual Grades/Attendance/Discipline, Submission Inbox); **S-Bot** (Smart Chat AI Tutor, Live Classes & 72h Replays, Assignments, Smart Booklets, Interactive Grades/Attendance/Discipline/Strengths Cards, Dark-Mode Class Group Room); **MediaSoup Live Class** (Audio + Chat + AI Whiteboard + Polls + Quiz); Self-Serve Trial & Pro Checkout | Delivers 100% of the daily classroom loop and enables bottom-up viral teacher → student acquisition |
| **SHOULD HAVE (MVP v1.0 Polish)** | Zero-Signup Interactive Demo (Teacher, Student & Client-Side Live Class Demo); Installable PWA; Persian Voice-to-Text input in T-Bot & S-Bot; Published Persian ToS & Privacy Policy | Removes signup friction and fixes EtoudPlus's trust/mobile gaps |
| **DEFERRED (v1.5)** | **M-Bot** (Principal School Dashboard & Excel Bulk Import); **P-Bot** (Parent Portal & Shared Family Toggle); Adaptive Face-to-Face Live Video; Per-Student Individualized AI Content; AI Paper Exam OCR Grading | Institutional B2B features layered on once teacher-student product-market fit is validated |
| **DEFERRED (v2.0+)** | RFID/NFC Gate Hardware (`ورود و خروج`); Organizational Bulk SMS; Online Tuition & Canteen Wallet; Native iOS/Android App Stores; S-Bot Gamification (`بازی`) | High operational/regulatory overhead; not required for MVP classroom adoption |

---

## 2. Visual Design System (Cloned & Upgraded from Figcraft UI)

MVP v1.0 reproduces and polishes the three visual surfaces documented in `EtoudPlus_UI_Organized.figcraft`:

1. **Auth Card Surface (`Login 01–02`):** Soft ice-gray background, centered elevated white card, top-left live status badge (`• متصل`), dark navy icon emblem, **Saved Accounts** one-click switcher (`حساب‌های ذخیره‌شده`), 4-char CAPTCHA with refresh, dark navy primary CTA (`ورود به پنل`), and warm amber recovery CTA (`نمی‌توانم وارد شوم`).
2. **S-Bot & T-Bot Light Conversational Workspace (`SBot 01–09`):**
   - Right-hand RTL sidebar: Dark emerald header (Bot identity + User Name + Grade/Subject), **3 live KPI mini-cards** (Student: `معدل`, `تکلیف مانده`, `انضباط`; Teacher: `کلاس‌های فعال`, `پاسخ‌های بررسی‌نشده`, `کلاس زنده بعدی`), clean vertical nav, bottom account switcher (`جابه‌جایی`) and logout (`خروج از حساب`).
   - Top bar: Online status pill (`• آنلاین`), Jalali date (`۱۸ آذر ۱۴۰۵، چهارشنبه`), quick icons (Groups, Messages, Menu).
   - Main stage: Conversational generative UI feed (structured tables, donut/bar charts, KPI tiles, AI narrative, deduplicated follow-up chips) + bottom composer with Persian Voice-to-Text mic button and quick-action pills.
3. **Dark-Mode Class Group Room (`SBot 10–11`):** High-contrast dark slate room (`#0D1117`) with live timer, server status pill (`• سرور`), floating push-to-talk mic button, 6 emoji reactions (👍 ❤️ 😂 👏 🎉 😮), file/emoji chat composer, and bottom bar (`شرکت‌کنندگان`, `وایت‌برد`, `واکنش`).

---

## 3. Functional Requirements — MVP v1.0

### Module 1: Authentication, Onboarding & ClassShare (P0)
- **FR-1.1 (Teacher Self-Signup):** Form collecting First Name, Last Name, Mobile Number, National ID (optional/encrypted), and CAPTCHA → 5-digit SMS OTP verification (with 60s resend cooldown) → instant free **T-Bot** access. Support referral codes (`?ref=<code>`) for teacher-to-teacher invites.
- **FR-1.2 (ClassShare Invite Engine):** From T-Bot, a teacher creates a Class (Title, Grade/Track, Subject) and generates a unique **ClassShare link** (default 30-day expiry, revocable anytime).
- **FR-1.3 (Student Onboarding via ClassShare):** Student opens the ClassShare URL → enters Full Name, National ID (or Student ID), Mobile Number → verifies 5-digit SMS OTP → automatically enrolled in the teacher's class and routed to **S-Bot**. *(No open uninvited student signup in MVP to prevent orphan accounts.)*
- **FR-1.4 (Unified Login & Saved Accounts):** Single login page for Teachers and Students supporting Mobile/National ID + Password (or quick SMS OTP login—**never** defaulting password to plaintext National ID without forcing a change), Saved Account cards in local storage for one-tap switching, and working SMS OTP password recovery behind `"نمی‌توانم وارد شوم"`.
- **FR-1.5 (Zero-Signup Demo Mode):** Client-side mock sandboxes for T-Bot, S-Bot, and Live Class Demo (`ریاضی — معادلات درجه دوم`) so visitors can test the UI before signing up.

### Module 2: T-Bot — Teacher Workspace (P0)
- **FR-2.1 (Class & Roster Management):** Create/edit classes and subjects; view enrolled students; copy/regenerate ClassShare links; manually add/remove students.
- **FR-2.2 (AI Content Studio — Human-in-the-Loop):**
  - **Lesson Plans (`طرح درس`):** Generate structured Persian lesson plans by grade, textbook chapter, and session duration; edit in rich markdown before saving.
  - **Smart Booklets (`جزوه هوشمند`):** Generate structured study notes/summaries with embedded review questions and publish to a class.
  - **Assignments (`تکالیف`):** Create multimedia homework (text, PDF/image attachment, due date in Jalali calendar, max score) manually or via AI draft.
  - **Online Exams (`آزمون`):** Create timed multiple-choice and short-answer exams (manual or AI-generated) with auto-grading for MCQs and answer-key release controls.
- **FR-2.3 (Voice & Manual Classroom Logging):**
  - **Attendance (`حضور و غیاب`):** Mark Present (`حاضر`), Absent (`غایب`), Tardy (`تأخیر`), or Excused (`غیبت موجه`) per class session via one-tap roster or Persian voice command (e.g., *"علی رضایی غایب، سارا محمدی تأخیر"* → AI parses into confirmation table → Teacher confirms).
  - **Grades (`نمرات`):** Enter numeric (0–20) or descriptive grades per exam/assignment/oral quiz via table or Persian voice dictation.
  - **Discipline & Behavior (`انضباطی`):** Log positive commendations (`مثبت`) or negative warnings (`منفی`) with points and short context notes.
  - **Class Report (`گزارش کلاسی`):** Log topics covered per session (auto-draftable from lesson plan or voice note).
- **FR-2.4 (Submission Inbox & Grading):** View all pending student homework/exam submissions (text, image, file, audio); assign score + written/voice feedback; automatically update student's S-Bot status card to Green (`نظر معلم`) and recalculate GPA.

### Module 3: S-Bot — Student Workspace (P0)
*Directly implementing the core S-Bot screens from `EtoudPlus_UI_Organized.figcraft` (omitting hardware gate `ورود و خروج` and full `بازی` until v2.0).*
- **FR-3.1 (Smart Chat & AI Tutor — Screen 03):** Conversational Persian AI tutor aware of the student's enrolled classes, grades, assignments, and booklets. Includes Persian Speech-to-Text mic button and quick-action pills (`کلاس آنلاین`, `تکالیف`, `آزمون`, `نمرات`, `حضور و غیاب`, `گزارش کلاسی`, `جزوه هوشمند`, `انضباطی`).
- **FR-3.2 (Online Classes & Video Archive — Screen 06):** Displays active/upcoming live classes with status badges (**Green** = Live, **Yellow** = Waiting, **Gray** = Ended) and a grid of recorded sessions (`کلاس‌های ذخیره‌شده`) with `"مشاهده محتوا ←"` (72-hour replay + session AI Q&A) and `"گزارش عملکرد من"`.
- **FR-3.3 (Assignments — Screen 08):** Color-coded status cards (**Yellow** = New, **Red** = Overdue, **Blue** = Submitted, **Green** = Teacher Feedback) with multi-format submission composer (text, photo/image, PDF/file, voice note).
- **FR-3.4 (Smart Booklets — Screen 09):** Interactive booklet reader with color-coded progress states (**Red** = Unopened, **Blue** = Reading, **Green** = Answered / Teacher Note).
- **FR-3.5 (Generative Academic & Behavioral Cards — Screens 11, 16, 18, 20):** Clicking sidebar items injects a clean prompt bubble and renders SQL-backed interactive cards inside the chat stream:
  - **Grades (`نمرات`):** GPA header, scrollable grades table (Title, Score, Jalali Date, Source), and 4 deep-analysis chips (`روند نمرات با نمودار`, `ضعیف‌ترین درس کدام است؟`, `مقایسه با میانگین کلاس`, `ارتباط نمرات و انضباط`).
  - **Attendance (`حضور و غیاب`):** 5 KPI tiles (Attendance %, Present, Absent, Tardy, Excused), Present/Absent donut chart, monthly Jalali bar chart, recent daily log table, circular progress gauge, AI insights & actionable recommendations.
  - **Discipline (`انضباطی`):** Positive/negative counts & discipline score, graceful empty-state guidance when no events exist, and follow-up prompt chips.
  - **Strengths & Weaknesses (`نقاط قوت و ضعف من`):** Behavioral/academic distribution bar chart, AI synthesis of strengths/gaps, and study-plan chips. *(Strict deduplication rule: render each suggestion block exactly once—fixing the bug observed in Figcraft Screen 20.)*
- **FR-3.6 (Class Reports — `گزارش کلاسی`):** Chronological feed of teacher-logged session summaries per subject.

### Module 4: Live Online Classroom — MVP Core (P0)
- **FR-4.1 (MediaSoup WebRTC SFU):** Teacher starts a live class from T-Bot; enrolled students see a live Green join button in S-Bot.
- **FR-4.2 (Pro Base Media & Interaction):** Teacher live audio (with optional low-bitrate video toggle), student raise-hand / teacher-granted mic, real-time class chat (text, emoji, file attachment, voice note), collaborative **Whiteboard** (with AI diagram/formula helper), **Live Polls**, **In-Class Quick Quiz**, **Participants roster**, and student **Note-Taking (`نوت‌برداری`)**.
- **FR-4.3 (Recording & 72h Replay):** Server-side recording (audio + whiteboard/screen canvas) stored for 72 hours, playable inside S-Bot alongside an AI session summary/Q&A bot.

### Module 5: Dark-Mode Class Group Room (P1)
- **FR-5.1 (`گروه‌های مدرسه` — Screens 22–23):** Modal listing the student's active class group(s) (`گروه کلاس من`). Selecting a room opens the Dark-Mode collaboration space with live timer, server connection pill (`• سرور`), floating push-to-talk mic (moderated by teacher), 6 live reactions (👍 ❤️ 😂 👏 🎉 😮), text/file/emoji chat, shared whiteboard, and participant list.

### Module 6: Trial & Pro Subscription Checkout (P0)
- **FR-6.1:** 14-day free trial countdown per class; transparent self-serve upgrade flow calculating `Active Students × Monthly Price + 10% VAT` via certified Iranian payment gateway (Zarinpal / Shaparak PSP) with instant receipt and invoice history.

---

## 4. Recommended Lean Tech Stack & Core Data Model (Clone Blueprint)

To build MVP v1.0 cleanly and fast without legacy PHP debt:

| Layer | Recommended Stack | Purpose |
| :--- | :--- | :--- |
| **Frontend (Web + PWA)** | Next.js (App Router, React 19, TypeScript) + Tailwind CSS (RTL logical properties) + Recharts/Chart.js + Vazirmatn font + Jalali (`date-fns-jalali` / `dayjs`) | Unified fast RTL UI for Auth, T-Bot, S-Bot, and Dark-Mode Group Rooms |
| **Backend & Real-Time** | Node.js (NestJS or Next.js API + dedicated WebSocket server using Socket.io) + PostgreSQL + Prisma ORM + Redis | Strict RBAC, real-time chat/group rooms, session presence (`• متصل`), job queues |
| **Live Classroom SFU** | **MediaSoup** (Node.js WebRTC SFU) + FFmpeg recording pipeline + S3-compatible object storage (e.g., ArvanCloud Object Storage) | Low-latency domestic audio/whiteboard/video + 72-hour replay archiving |
| **AI & Voice Layer** | LLM API with structured JSON tool-calling (for generative UI cards & HITL content drafts) + Persian Speech-to-Text (Whisper / domestic Persian ASR) | S-Bot tutor, T-Bot content generator, voice attendance & grading |
| **SMS & Payments** | Kavenegar / Melipayamak (5-digit OTP) + Zarinpal / Shaparak PSP | Fast Iranian OTP delivery and 10% VAT subscription checkout |

### Core MVP Database Entities (Prisma Schema Outline)
- `User` (`id`, `role: TEACHER | STUDENT | ADMIN`, `fullName`, `mobile`, `nationalIdHash`, `passwordHash`)
- `Classroom` (`id`, `teacherId`, `title`, `grade`, `subject`, `inviteCode`, `inviteExpiresAt`)
- `Enrollment` (`id`, `classroomId`, `studentId`, `status`, `joinedAt`)
- `Assignment` & `AssignmentSubmission` (`content`, `fileUrl`, `audioUrl`, `status: NEW | OVERDUE | SUBMITTED | GRADED`, `score`, `teacherFeedback`)
- `SmartBooklet` & `BookletProgress` (`status: UNOPENED | READING | ANSWERED`)
- `Exam`, `ExamQuestion`, `ExamAttempt` (`timedDuration`, `autoScore`, `finalScore`)
- `AttendanceRecord` (`classroomId`, `studentId`, `jalaliDate`, `status: PRESENT | ABSENT | TARDY | EXCUSED`)
- `GradeRecord` (`classroomId`, `studentId`, `title`, `score`, `maxScore`, `descriptiveNote`, `source`, `jalaliDate`)
- `DisciplineRecord` (`classroomId`, `studentId`, `type: POSITIVE | NEGATIVE`, `points`, `reason`)
- `LiveSession` (`classroomId`, `status: WAITING | LIVE | ENDED`, `mediasoupRoomId`, `replayUrl`, `expiresAt`)
- `ChatThread` & `ChatMessage` (`role`, `text`, `structuredCardJson`, `followUpChipsJson`)

---

## 5. Non-Functional Requirements & MVP Release Gates

1. **Performance:** S-Bot SQL-backed generative cards (Grades, Attendance, Discipline) render in ≤ 1.2s; AI streaming first token ≤ 2.0s; MediaSoup audio stable at ≥ 256 kbps.
2. **Security:** Mandatory SMS OTP verification; bcrypt/argon2 password hashing; strict tenant/class isolation (students can only read their own records and enrolled classes); rate-limited OTP and CAPTCHA endpoints.
3. **Zero UI Regressions:** All S-Bot cards render cleanly on 360px mobile and 1366px desktop viewports in RTL Persian with zero duplicated suggestion blocks and graceful empty states when no homework/booklets/discipline records exist.
4. **Release Gate:** A teacher can sign up via OTP, create a class, generate an AI assignment + live class, invite 5 test students via ClassShare, log attendance/grades by voice, and verify that all 5 students see updated KPIs, charts, replays, and dark-mode class chat in real time.
