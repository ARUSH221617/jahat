# EtoudPlus Clone — End-to-End User Flows & UI Screen Mapping (Teacher & Student MVP First)

**Product:** Next-Gen AI Classroom & Smart School Platform (EtoudPlus Clone)  
**MVP Focus:** Teacher (`T-Bot`) + Student (`S-Bot`) + Live Class + Dark-Mode Class Groups  
**Source Inputs:** `EtoudPlus_UI_Organized.figcraft` (23 UI Screens) + Business Logic & User Flow Audits  
**Date:** December 11, 2026  

---

## 1. MVP v1.0 Master Entry & Routing Flow (Teacher + Student First)

In MVP v1.0, the platform streamlines entry around **Teachers** (free bottom-up signup) and **Students** (controlled onboarding via Teacher ClassShare links), while **Principals (`M-Bot`)** and **Parents (`P-Bot`)** unlock cleanly in **v1.5**.

```mermaid
flowchart TD
    A["Visitor lands on Landing Page (Screen 01)"] --> B{"User Intent?"}
    B -->|Explore without Signup| C["Zero-Signup Demo Hub (T-Bot, S-Bot, Live Class Demo)"]
    B -->|Teacher Signup — Free| D1["Teacher Registration + 5-Digit SMS OTP"]
    B -->|Student with Invite Link| D2["Open Teacher ClassShare Link (30-Day TTL)"]
    B -->|Existing User Login| E["Unified Login Page (Login Screens 01-02)"]

    D1 --> T["T-Bot Workspace (Create Classes, AI Content, Live Class, Grades)"]
    T -->|Generate Invite URL| D2
    D2 --> OTP_S["Student Name + National ID + Mobile + SMS OTP"] --> S["S-Bot Workspace (SBot Screens 01-11)"]

    E --> AUTH["Saved Account One-Tap OR Mobile/National ID + Password/OTP + CAPTCHA"]
    AUTH -->|Role: Teacher| T
    AUTH -->|Role: Student| S
    AUTH -->|v1.5 Expansion: Principal / Parent| V15["M-Bot / P-Bot (Unlocked in v1.5)"]
```

---

## 2. Flow 1 (MVP v1.0): Teacher Signup & Daily Teaching Cycle (`T-Bot`)

### 2.1 Teacher Onboarding & ClassShare Loop
1. Teacher clicks **"شروع رایگان معلم"** → enters First Name, Last Name, Mobile Number, CAPTCHA (optional referral code `?ref=`).
2. Completes 5-digit SMS OTP → enters **T-Bot** immediately (free forever).
3. Creates first Class (Title, Grade/Track, Subject) → clicks **"دریافت لینک دعوت دانش‌آموزان"** → copies 30-day **ClassShare** link and posts it in their class Telegram/Shad group.

### 2.2 Daily 4-Stage Teacher Loop (`T-Bot`)

```mermaid
flowchart LR
    T1["1. Pre-Class AI Prep: Draft Lesson Plan, Smart Booklet, Assignment & Exam"] --> T2["Human-in-the-Loop Review: Teacher Edits & Publishes to Class"]
    T2 --> T3["2. Live / In-Person Class: Launch MediaSoup Live Class (Audio, Chat, AI Whiteboard, Polls, Quiz)"]
    T3 --> T4["3. Voice / Manual Logging: Mark Attendance, Numeric/Descriptive Grades, Discipline & Class Report"]
    T4 --> T5["4. Submission Inbox: Review Student Text/Photo/File/Voice Homework & Post Feedback"]
```

---

## 3. Flow 2 (MVP v1.0): Unified Authentication & Saved Accounts

*Mapped directly to Figcraft Login Screens `01 · Login — Empty Form` and `02 · Login — Saved Account`.*

```mermaid
flowchart TD
    L1["Open /login"] --> L2["Verify Live Server Connection Badge (• متصل)"]
    L2 --> L3{"Saved Local Account Found?"}
    L3 -->|Yes — Login Screen 02| L4["Show Saved Account Card (Name + Role/Grade)"]
    L4 -->|Tap Card| L5["Resume Verified Session -> Open T-Bot or S-Bot"]
    L4 -->|Switch Account| L6["Clear Active Token & Show Empty Form (Login Screen 01)"]
    L3 -->|No — Login Screen 01| L6
    L6 --> L7["Enter Mobile/National ID + Password (or OTP) + 4-Char CAPTCHA"]
    L7 --> L8["Click 'ورود به پنل'"]
    L8 --> L9{"Auth Success?"}
    L9 -->|Error| L10["Show Clear Error + 'نمی‌توانم وارد شوم' (Self-Serve SMS OTP Reset)"]
    L9 -->|Success| L5
```

**In-App Switching:** Bottom of the RTL sidebar includes **`جابه‌جایی`** (Switch Account) and **`خروج از حساب`** (Logout).

---

## 4. Flow 3 (MVP v1.0): Student Daily Learning & Generative AI Flow (`S-Bot`)

*Mapped directly to Figcraft S-Bot Screens 01–09 (excluding hardware gate `ورود و خروج` until v2.0).*

```mermaid
flowchart TD
    S0["S-Bot Home: Smart Chat (Screen 03)"] --> KPI["Top Sidebar KPIs: GPA (معدل) | Pending Homework | Discipline"]
    S0 --> ACT{"Student Action"}

    ACT -->|Type or Voice Mic| CHAT["AI Tutor Streams Persian Answer + Follow-Up Chips"]
    ACT -->|'کلاس آنلاین' (Screen 06)| LIVE["Live Status (Green=Live, Yellow=Waiting, Gray=Ended) + Recorded Video Grid"]
    LIVE --> REPLAY["Watch 72h Replay + Session AI Q&A + 'گزارش عملکرد من'"]

    ACT -->|'تکالیف' (Screen 08)| HW["Status Cards: Yellow=New, Red=Overdue, Blue=Submitted, Green=Feedback"]
    HW --> SUB["Submit Text / Photo / File / Voice Answer"]

    ACT -->|'جزوه هوشمند' (Screen 09)| BK["Booklet Reader: Red=Unopened, Blue=Reading, Green=Answered"]

    ACT -->|'نمرات' (Screen 11)| GRD["SQL-Backed Grades Table Card + 4 Deep-Analysis Chips"]
    ACT -->|'حضور و غیاب' (Screen 16)| ATT["Attendance Analytics Card: 5 KPIs + Donut + Monthly Bar + AI Advice"]
    ACT -->|'انضباطی' (Screen 18)| DIS["Behavioral Events Card + Empty-State Guidance + Suggestions"]
    ACT -->|'نقاط قوت و ضعف من' (Screen 20)| SW["Strengths & Weaknesses Chart + Deduplicated Study Plan Chips"]
    ACT -->|'گروه‌های مدرسه' (Screen 22)| GRP["Select Class Group Modal -> Enter Dark Mode Room (Screen 23)"]
```

**UX Upgrade over Benchmark:** Every analytical sidebar click injects a user bubble into Smart Chat and renders a fast SQL-backed card with **deduplicated** follow-up chips (`ادامه تحلیل` and `تحلیل عمیق‌تر`), eliminating the repeated suggestion block bug observed in EtoudPlus Screen 20.

---

## 5. Flow 4 (MVP v1.0): Live Classroom & Dark-Mode Class Group Rooms

### 5.1 MediaSoup Live Online Classroom (`06 · Live Class` & `10 · Live Class Demo`)
1. Teacher starts a live class in T-Bot → enrolled students immediately see a **Green (Live)** join card in S-Bot (`کلاس آنلاین`).
2. Student joins in browser (no plugin, no VPN needed):
   - **MVP v1.0:** Live teacher audio, student raise-hand/mic permission, real-time chat (text, emoji, file attachment, voice note), AI-assisted **Whiteboard**, **Live Polls**, **In-Class Quiz**, **Participants**, and **Note-Taking (`نوت‌برداری`)**.
   - **v1.5 Upgrade:** Adds adaptive active-speaker face-to-face video.
3. Session ends → recording automatically appears in **Recorded Video Archive** (`کلاس‌های ذخیره‌شده`) with 72-hour replay, session AI chatbot, and `گزارش عملکرد من`.

### 5.2 Dark-Mode Class Group Room (`10 · SBot — School Groups` & `11 · School Group Room (Dark)`)
1. Student or Teacher clicks **`گروه‌های مدرسه`** in sidebar → modal lists **`گروه کلاس من`** (and `گروه دانش‌آموزان مدرسه` in v1.5+).
2. Clicks **`ورود به گروه`** → enters Dark-Mode room with live session timer, server status pill (`• سرور`), floating push-to-talk mic, 6 live reactions (👍 ❤️ 😂 👏 🎉 😮), file/emoji composer, and footer tools (`شرکت‌کنندگان`, `وایت‌برد`, `واکنش`).

---

## 6. Flow 5 (MVP v1.0): Self-Serve Trial-to-Paid Classroom Checkout

```mermaid
flowchart LR
    U1["14-Day Free Class Trial"] --> U2["Click Upgrade / Plans Page (Screen 05)"]
    U2 --> U3["Confirm Active Student Count (Teacher = Free)"]
    U3 --> U4["Calculate Pro Base (295K × Students) + 10% VAT"]
    U4 --> U5["Accept Published ToS & Refund Policy"]
    U5 --> U6["Pay via Shaparak / Zarinpal Gateway -> Instant Activation & Invoice"]
```

---

## 7. Deferred Flows (Post-MVP v1.5 & v2.0)

### 7.1 Flow 6 (v1.5): Principal (`M-Bot`) & Parent (`P-Bot`) Onboarding
- **Principal:** Registers via `SchoolRegister` → imports full school roster via M-Bot AI chat or Excel upload → monitors live school-wide attendance/grades, cross-class comparisons, and exports PDF/Excel reports.
- **Parent:** Pairs with student account (included in 1 billable student seat) → switches between `پنل اولیا (P-Bot)` and `پنل دانش‌آموز (S-Bot)` → tracks grades/attendance/discipline and launches Pro Plus guided home quizzes.

### 7.2 Flow 7 (v2.0): Physical RFID Gate Attendance, Bulk SMS & Tuition/Canteen
- Student taps Smart Card at entrance terminal → multi-gate deduplication → instant Entry/Exit SMS to parent → live sync to S-Bot `ورود و خروج` (Screen 14) and M-Bot dual-layer attendance dashboard.
- Parent pays tuition installments and tops up student's Smart Card canteen wallet inside P-Bot / Native Mobile App.

---

## 8. Complete 23-Screen Figcraft UI Build Priority Matrix

| # | Figcraft Section | Screen Label | Build Phase | MVP v1.0 Action |
| :--- | :--- | :--- | :--- | :--- |
| 01 | Website & Marketing | `01 · Home (Landing)` | **MVP v1.0** | Build teacher + student-focused landing & demo launcher |
| 02 | Website & Marketing | `02 · Plans & Pricing` | **MVP v1.0** | Build clean pricing (fix billable-user copy conflict) + Shaparak checkout |
| 03 | Website & Marketing | `03 · For Students` | **MVP v1.0** | Build student value page + ClassShare join instructions |
| 04 | Website & Marketing | `04 · School Addons (M-Bot)` | v1.5 | Defer M-Bot showcase (optional "Coming Soon for Schools" waitlist) |
| 05 | Website & Marketing | `05 · School Attendance` | v2.0 | Defer RFID hardware & gate SMS marketing page |
| 06 | Website & Marketing | `06 · Live Class` | **MVP v1.0** | Build MediaSoup live classroom feature page |
| 07 | Website & Marketing | `07 · Articles` | v1.5 | Optional SEO blog (can start with lightweight MDX posts) |
| 08 | Website & Marketing | `08 · Explore Videos` | v1.5 | Optional tutorial videos once MVP UI is recorded |
| 09 | Website & Marketing | `09 · Contact Us` | **MVP v1.0** | Build clean contact/support + ToS/Privacy links |
| 10 | Website & Marketing | `10 · Live Class Demo` | **MVP v1.0** | Build client-side simulated live class demo |
| 11 | Authentication | `01 · Login — Empty Form` | **MVP v1.0** | Build core unified login + SMS OTP recovery |
| 12 | Authentication | `02 · Login — Saved Account` | **MVP v1.0** | Build one-tap Saved Accounts switcher |
| 13 | Student Panel (SBot) | `01 · SBot — Smart Chat` | **MVP v1.0** | **Core MVP** — AI Tutor + Voice Mic + Quick Chips |
| 14 | Student Panel (SBot) | `02 · SBot — Online Classes` | **MVP v1.0** | **Core MVP** — Live join cards + 72h Video Archive |
| 15 | Student Panel (SBot) | `03 · SBot — Assignments` | **MVP v1.0** | **Core MVP** — 4-state cards + multimedia submission |
| 16 | Student Panel (SBot) | `04 · SBot — Smart Booklets` | **MVP v1.0** | **Core MVP** — 3-state interactive booklet reader |
| 17 | Student Panel (SBot) | `05 · SBot — Grades Table` | **MVP v1.0** | **Core MVP** — SQL-backed grades table + 4 analysis chips |
| 18 | Student Panel (SBot) | `06 · SBot — Grades & Attendance Chat` | **MVP v1.0** *(partial)* | Build Grades chat in v1.0; defer `ورود و خروج` gate log to v2.0 |
| 19 | Student Panel (SBot) | `07 · SBot — Full Academic Report` | **MVP v1.0** | **Core MVP** — Attendance KPIs, Donut/Bar charts & AI advice |
| 20 | Student Panel (SBot) | `08 · SBot — Discipline & Behavior` | **MVP v1.0** | **Core MVP** — Teacher-logged behavioral events card |
| 21 | Student Panel (SBot) | `09 · SBot — Strengths & Weaknesses` | **MVP v1.0** | **Core MVP** — Analytics card (fix duplicated suggestion bug) |
| 22 | Student Panel (SBot) | `10 · SBot — School Groups` | **MVP v1.0** | **Core MVP** — Class Group selector modal |
| 23 | Student Panel (SBot) | `11 · School Group Room (Dark)` | **MVP v1.0** | **Core MVP** — Dark-mode class collaboration room |
