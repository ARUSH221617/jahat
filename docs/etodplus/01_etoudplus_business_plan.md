# EtoudPlus Clone — Teacher & Student-First Business Plan

**Project:** Next-Gen AI Classroom & Smart School Platform (Clone & Upgrade of EtoudPlus / اتدپلاس)  
**MVP Focus:** Teacher (T-Bot) + Student (S-Bot) Bottom-Up Product-Led Growth (PLG)  
**Benchmark Reference:** EtoudPlus (`etoudplus.ir` by Liyan AI Data Processors)  
**Date:** December 11, 2026  

---

## 1. Executive Summary

This business plan outlines the strategy to build and launch a modern, high-craft **clone and structural upgrade of EtoudPlus (اتدپلاس)** tailored to the Iranian K–12 education market. Rather than attempting to ship a heavy, four-role institutional ERP and physical hardware operation on Day 1, our launch follows a **bottom-up Product-Led Growth (PLG) strategy**:

- **Phase 1 (MVP v1.0 — Teacher + Student First):** Win independent teachers and private tutors first with a **permanently free, ultra-fast T-Bot workspace** (AI lesson plans, smart booklets, assignments, exams, Persian voice grading/attendance, and MediaSoup live classes). Teachers pull their own students into **S-Bot** via 30-day **ClassShare** invite links—creating a zero-CAC viral acquisition loop.
- **Phase 2 (v1.5 — Parent & Principal Expansion):** Once teacher-student density is established in a school, unlock **P-Bot (Parents)** and **M-Bot (Principals)** to convert bottom-up classroom usage into high-ticket institutional school contracts.
- **Phase 3 (v2.0+ — Hardware IoT, FinTech & Mobile):** Layer on physical RFID/NFC attendance terminals, organizational SMS, online tuition/canteen wallets, native mobile apps, and S-Bot educational games (`بازی`) to maximize Average Revenue Per School (ARPS) and lock in retention.

---

## 2. Market Opportunity & Competitor Weaknesses We Exploit

### 2.1 Why the Iranian K–12 Market Is Ready
1. **National Platform Bottlenecks:** Free national platforms (such as **Shad**, serving ~16 million students) suffer from peak-load congestion during school closures (air pollution, weather, holidays), pushing private schools, top teachers, and families to pay for reliable virtual classroom alternatives.
2. **Teacher Burnout:** K–12 teachers spend hours on repetitive lesson prep, attendance sheets, numeric/descriptive grading, and exam creation. A fast, Persian voice-enabled AI assistant directly saves 5–10 hours per week.
3. **Fragmented Student Experience:** Students currently bounce between Telegram/Shad groups, PDF booklets, separate exam links, and paper grade slips. Combining all daily academic life into one **S-Bot generative chat workspace** dramatically increases daily engagement.

### 2.2 Benchmark Analysis: Where EtoudPlus Succeeds vs. Where Our Clone Wins

| Dimension | EtoudPlus (`etoudplus.ir`) Benchmark | Our Clone's Competitive Advantage (Day 1) |
| :--- | :--- | :--- |
| **Product Model** | 4-role AI bots (M/T/S/P-Bot) + MediaSoup live classes + RFID hardware | Start lean with **T-Bot + S-Bot** (80% of daily engagement, 30% of build complexity), then expand to P-Bot/M-Bot |
| **UX & Polish** | Strong S-Bot generative chat concept, but suffers from `guard(parent)` token bugs, VPN connectivity warnings, and duplicated AI suggestion blocks | Modern React/Next.js RTL architecture, zero token leaks, clean deduplicated generative UI cards, domestic CDN resilience |
| **Mobile Experience** | Legacy *Etoud Madares* app unpublished on CafeBazaar; web-only with no clear download path | Installable **PWA from Day 1** (MVP v1.0) with offline booklet reading, followed by native Android/iOS apps (v2.0) |
| **Pricing & Legal Trust** | Conflicting "billable user" copy on `plans.php`, legacy `pricing-tables.php` (10K Toman) still live, missing ToS/Privacy Policy/Refund terms, Shopli demo routes leaking onto domain | Crystal-clear pricing, published Persian ToS & Minor Privacy Policy, transparent self-serve Shaparak checkout from Day 1 |
| **Security** | 5 infostealer-exposed credentials logged on `/Admin/login` (Hudson Rock) | Passwordless SMS OTP / mandatory 2FA for teachers & admins, strict RBAC, zero default National-ID-as-password vulnerabilities |

---

## 3. Product & Go-To-Market Strategy (Bottom-Up PLG)

### 3.1 The Teacher → Student → School Flywheel

1. **Attract Teachers (Free Forever):** Independent teachers and private tutors register in < 60 seconds via mobile OTP. They immediately get AI lesson plans, smart booklets, automated exam/assignment creation, Persian voice grading, and a live classroom—at **zero cost**.
2. **Pull Students via ClassShare:** Each teacher creates a class and shares a 30-day **ClassShare invite link** in their existing Telegram/Shad class group. Students join in 30 seconds and get **S-Bot** (AI tutor, live class, replays, homework, interactive grade & attendance charts, and dark-mode class group rooms).
3. **Monetize Classroom & Family Seats:** After a 14-day free trial per class, students (or their parents/school) subscribe on a per-student monthly plan, while the teacher remains free.
4. **Land the School (v1.5):** When 3+ teachers in the same school actively use our T-Bot/S-Bot, our sales team approaches the principal with live usage proof and upgrades the school to **M-Bot + P-Bot + Pro Plus**.

---

## 4. Revenue Model & Pricing Strategy

We mirror EtoudPlus's validated market price anchors while removing pricing ambiguity. **Core Rule:** *Teachers and school staff are always free. 1 Billable User = 1 Active Student (including paired Parent access in v1.5+).* All paid plans include **10% VAT** clearly itemized at checkout.

| Plan Tier | Target Launch | Base Monthly Price (per Student) | Final Price (incl. 10% VAT) | Included Scope |
| :--- | :--- | :--- | :--- | :--- |
| **Free Trial (14 Days)** | MVP v1.0 | 0 Toman (No bank card) | 0 Toman | Full T-Bot + S-Bot evaluation for 1–2 active classes |
| **Pro (Classroom Base)** | MVP v1.0 | 295,000 Toman *(or introductory launch tier `[TBD]`)* | 324,500 Toman | Full T-Bot & S-Bot, MediaSoup audio/chat/AI-whiteboard live classes, 72h replays, class-level AI content, voice/manual grading & attendance, dark-mode class groups |
| **Pro Plus ★ (AI + School)** | v1.5 | 495,000 Toman | 544,500 Toman | All Pro features + adaptive face-to-face live video, per-student personalized AI homework/exams, AI paper exam OCR grading, P-Bot & M-Bot dashboards, extended archives |
| **Hardware & SMS Add-Ons** | v2.0 | Terminal: 13.9M Toman · Card: 290K · Gate SMS: 190K/yr | + Applicable VAT | Exclusive to Pro Plus School contracts (multi-gate RFID terminals, smart student cards, instant entry/exit SMS) |

### Illustrative Revenue Scenarios (MVP Classroom Scale vs. v1.5 School Scale)

Because exact hosting, LLM API token, and MediaSoup bandwidth costs depend on your chosen providers (`[TBD — Internal Cost Inputs]`), the table below models gross monthly/academic-year (9-month) SaaS revenue at benchmark tariffs (excluding VAT):

| Cohort Scenario | Active Paying Students | Plan Tier | Monthly Gross Revenue | 9-Month Academic Year Revenue |
| :--- | :--- | :--- | :--- | :--- |
| **MVP Pilot (5 Independent Teachers × 30 students)** | 150 | Pro Base (295K) | 44,250,000 Toman | 398,250,000 Toman |
| **Growth Cohort (25 Teachers / 3 Small Schools)** | 750 | Pro Base (295K) | 221,250,000 Toman | 1,991,250,000 Toman |
| **v1.5 School Scale (5 Schools × 300 students)** | 1,500 | Pro Plus (495K) | 742,500,000 Toman | 6,682,500,000 Toman |

### Key Cost Controls for a Lean Clone
- **SQL-First Generative UI:** Render S-Bot grades tables, attendance donut/bar charts, and KPI cards directly from PostgreSQL queries—invoking LLMs only for narrative insights, tutoring Q&A, and content drafting. This keeps AI inference cost per student low while delivering sub-second UI speed.
- **MediaSoup Cost Efficiency:** Default MVP live classes to **audio + interactive whiteboard + chat** (low bandwidth/CPU), unlocking adaptive speaker-only video in Pro Plus where ARPU is 68% higher.

---

## 5. Phased Execution Roadmap

| Phase | Target Window | Core Deliverables | Success Metric (Target) |
| :--- | :--- | :--- | :--- |
| **Phase 1: MVP v1.0 (Teacher + Student)** | Months 1–3 | Auth + Saved Accounts, T-Bot, S-Bot (all core Figcraft screens), ClassShare links, MediaSoup Live Class (Audio/Whiteboard/Chat), Dark-Mode Class Groups, Shaparak Checkout, PWA | 10–20 active pilot teachers; ≥ 300 weekly active students; < 1% auth/session errors |
| **Phase 2: v1.5 (Parent + Principal + Pro Plus)** | Months 4–7 | P-Bot Parent Portal, M-Bot School Dashboard, Adaptive Live Video, Per-Student AI Personalization, AI Paper Exam OCR Grading | First 5–10 paying institutional schools converted from bottom-up teacher usage |
| **Phase 3: v2.0 (IoT Hardware, FinTech & Mobile)** | Months 8–12 | RFID Gate Terminals & Smart Cards, Organizational SMS, Online Tuition & Canteen Wallet, Native Android/iOS Apps, S-Bot `بازی` Gamification | 2x ARPS on Pro Plus schools; native app push replacing ≥ 50% of non-urgent SMS |
| **Phase 4: v3.0 (Ecosystem & District Scale)** | Months 13–18 | Multi-School/District BI, 48–72h Predictive Early-Warning AI, Regional Reseller Portal, Third-Party Curriculum Marketplace | Multi-campus school chains & partner-driven regional expansion |
