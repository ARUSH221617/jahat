# EtoudPlus Clone — Product Requirements Document (PRD): Roadmap Versions (v1.5, v2.0 & v3.0)

**Product:** Next-Gen AI Classroom & Smart School Platform (EtoudPlus Clone)  
**Prerequisite:** MVP v1.0 (Teacher `T-Bot` + Student `S-Bot` + MediaSoup Live Class + Dark-Mode Class Groups)  
**Date:** December 11, 2026  

---

## 1. Post-MVP Expansion Architecture

Once MVP v1.0 validates daily teacher-student retention and bottom-up ClassShare growth, the product expands upward into full school contracts, physical hardware, FinTech, and native mobile apps:

| Version | Release Theme | What Unlocks | Commercial Impact |
| :--- | :--- | :--- | :--- |
| **v1.5** | **Parent (`P-Bot`), Principal (`M-Bot`) & Pro Plus AI** | Full 4-role institutional platform + Pro Plus tier (495K Toman/student/mo) | Converts bottom-up teacher usage into high-value B2B school contracts |
| **v2.0** | **IoT Attendance Hardware, FinTech, Native Mobile & `بازی`** | RFID Gate Terminals, Smart Cards, Bulk SMS, Tuition/Canteen Wallets, iOS/Android Apps, Gamification | Doubles ARPS via hardware/SMS bundles and maximizes institutional switching costs |
| **v3.0** | **Multi-School District BI, Predictive AI & Marketplace** | School Chains, 48–72h Early-Warning AI, Reseller Portal, Publisher Marketplace | Scales nationally across educational holdings and partner channels |

---

## 2. Version 1.5 — Parent (`P-Bot`), Principal (`M-Bot`) & Pro Plus AI Suite

**Target Window:** Months 4–7 post-MVP  
**Goal:** Add the two institutional roles intentionally deferred from MVP v1.0, plus all high-margin **Pro Plus ★** AI features.

### 2.1 Parent Portal (`P-Bot`) & Shared Family Access (P0)
- **FR-1.5.1 (Parent Pairing):** Link parent mobile number(s) to their child's student profile (still billed as **1 Student + Parent user**). Support independent parent login OR the shared family credential toggle (`پنل اولیا` vs. `پنل دانش‌آموز`).
- **FR-1.5.2 (Real-Time Family Transparency):** Parents view live grades, attendance rates, discipline records, class reports, and teacher messages inside P-Bot—closing the 48–72 hour intervention gap.
- **FR-1.5.3 (P-Bot Pro Plus Guided Study):** Parents can launch AI-generated home revision quizzes tailored to their child's weakest subjects.

### 2.2 Principal & School Operations Center (`M-Bot`) (P0)
- **FR-1.5.4 (School Signup & AI/Excel Onboarding):** Principal registers via `SchoolRegister`, gets a 14-day school trial, and imports grades, classes, teachers, and students via **M-Bot conversational setup** or **Excel bulk upload with AI schema validation**.
- **FR-1.5.5 (Live School Command Dashboard):** Real-time today's Present/Absent totals across all classes, teacher attendance completion status, grade-drop alerts, discipline summaries, and cross-class/teacher benchmarking.
- **FR-1.5.6 (Exports, Messaging & Session Scheduler):** One-click **Excel/PDF analytical report exports**, targeted in-app parent messaging (individual/grade/class/school with AI drafting), and consultation session scheduling (`consult-sessions-admin`).

### 2.3 Pro Plus AI & Adaptive Video Upgrades (P0)
- **FR-1.5.7 (Adaptive Face-to-Face Live Video):** Upgrade MediaSoup SFU to support HD teacher/student video with **dynamic active-speaker visibility** (camera displays when speaking, smoothly fades during silence to save domestic bandwidth) plus extended session archives and M-Bot live class analytics reports.
- **FR-1.5.8 (Per-Student Individualized AI Content):** Upgrade T-Bot so teachers can generate differentiated assignments, exams, and smart booklets tailored to each student's `نقاط قوت و ضعف من` profile (Remedial / Standard / Advanced tracks) with batch teacher approval.
- **FR-1.5.9 (AI Paper Exam Grading — OCR + Vision):** Teachers scan/photograph paper exams (MCQ bubbles and handwritten Persian short answers); vision-LLM pipeline grades against rubric, flags uncertain handwriting for teacher review, and posts confirmed scores straight to the gradebook.

---

## 3. Version 2.0 — IoT Hardware, FinTech, Native Mobile & `بازی` Gamification

**Target Window:** Months 8–12 post-MVP  
**Goal:** Add high-stickiness school hardware, monetizable financial workflows, official mobile apps, and student gamification.

### 3.1 Physical RFID/NFC Gate Hardware & Organizational SMS (P0 — Pro Plus School Only)
- **FR-2.0.1 (Multi-Gate Hardware Ingestion):** MQTT/Webhook ingestion pipeline connecting entrance RFID/NFC card readers (13.9M Toman/unit) to M-Bot with automatic multi-gate duplicate-tap deduplication and offline buffering.
- **FR-2.0.2 (Smart Student Cards & Dual-Layer Attendance):** Bind issued Smart Cards (290K Toman/card) to student profiles; unlock the `ورود و خروج` (10-day gate log) tab inside S-Bot/P-Bot and side-by-side gate vs. classroom attendance reconciliation inside M-Bot.
- **FR-2.0.3 (Instant Gate & Organizational SMS):** Send automated Entry/Exit SMS within ≤ 30 seconds of a gate tap (190K Toman/student/academic year) plus AI-drafted bulk school SMS campaigns with delivery and reply tracking.

### 3.2 Native Mobile Apps (Android & iOS) (P0)
- **FR-2.0.4 (Official Store Launch):** Ship cross-platform native apps (Flutter / React Native) for **Student/Parent** and **Teacher/Principal** on CafeBazaar, Myket, direct APK, and iOS.
- **FR-2.0.5 (Smart Push + SMS Fallback):** Instant push notifications for live class start, new assignments, grades, and gate taps—falling back to SMS only for critical alerts or offline parents.

### 3.3 Online Tuition & Smart Card Canteen FinTech (P1)
- **FR-2.0.6 (Online Tuition & Installments):** School fee schedules, Jalali installment due dates, sibling discounts, online Shaparak payments in P-Bot, automated receipts, and exportable accounting ledgers.
- **FR-2.0.7 (Smart Card Canteen Wallet):** Parent-funded digital wallet tied to the student's entrance Smart Card with daily spending caps, item restrictions, and tablet/NFC canteen POS checkout.

### 3.4 S-Bot Educational Gamification (`بازی`) & Exam Integrity (P1)
- **FR-2.0.8 (`بازی` Micro-Games):** Activate the `بازی` quick-action chip in S-Bot with curriculum-aligned timed trivia, flash-challenges, study streaks, and teacher-controlled opt-in class leaderboards.
- **FR-2.0.9 (Proctored Exam Mode & Question Bank):** Question/option randomization, tab-switch alerts, and a reusable Persian curriculum Question Bank tagged by textbook chapter.

---

## 4. Version 3.0 — Multi-School Enterprise, Predictive AI & Ecosystem

**Target Window:** Months 13–18 post-MVP  
**Goal:** Scale from single schools to multi-campus educational holdings and a nationwide partner ecosystem.

### 4.1 48–72 Hour Predictive Early-Warning AI (P0)
- **FR-3.0.1:** Correlate gate tardiness, classroom absences, homework velocity, grade slopes, and discipline logs to flag at-risk students early and auto-draft counselor + parent + student remedial action plans for human approval.

### 4.2 Multi-School / District Command Center (P0)
- **FR-3.0.2:** Unified executive portal for school chains (مجتمع‌های آموزشی) managing 2–50+ campuses with cross-campus benchmarking, consolidated licensing, and shared teacher pools.

### 4.3 Reseller Partner Portal & Publisher Marketplace (P1–P2)
- **FR-3.0.3 (Partner CRM):** Self-serve portal for regional sales/installation agents to manage school leads, hardware dispatches, and recurring commissions.
- **FR-3.0.4 (Content Marketplace & Open API):** Revenue-share marketplace for Iranian Konkoor/Olympiad/textbook publishers inside S-Bot/T-Bot, plus REST/Webhook APIs and Ministry of Education (SIDA-compatible) export formats.
