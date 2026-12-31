# Feature Specification: Full Flutter-Parity Exams in Web Portal

**Feature ID:** `014-web-exam-flutter-parity`  
**Status:** Ready for implementation  
**Target App:** `apps/web` (`apps/web/src/app/(student)/learn`)  
**Backend Authority:** `server/core-api/src/modules/exams/exams.routes.ts`  
**Flutter Reference:** `apps/jahat_app/lib/pages/exams.dart`, `exam/exam_preview_page.dart`, `exam/exam_page.dart`, `exam/exam_result_page.dart`, `exam/exam_result_report_page.dart`

## 1. Problem & Goal
Web exams currently live in [exams.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/exams.tsx), [timer.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/timer.tsx), and [exam-actions.ts](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/exam-actions.ts). Compared with the Flutter app, web exams are missing:
- Search, course filter, Jalali date, and per-exam status/grade badges on `/learn/exams`.
- Sticky preview bar and accessible start-confirmation modal before activating the timer.
- Question-by-question focused runner (`پرسش X از Y`) with expandable timer, question navigator palette (answered / unanswered / current), and inline exit count indicator (`خروج X از ۳`).
- Reliable exit-event queue & retry when returning online (matching Flutter's `syncExamExits()`).
- Accessible confirmation modal on submit (instead of native `window.confirm()`) showing exact unanswered count.
- Clear score breakdown (correct / wrong / unanswered / exit penalty) and retake/remedial CTAs on `/learn/exam/result/:submissionId`.

**Goal:** Align the standard web exam experience (`/learn/exams`, `/learn/exam/:examId`, `/learn/exam/result/:submissionId`) with Flutter's exact logic and UX while keeping all scoring, timers, attempt limits, and exit penalties strictly server-authoritative.

## 2. Backend Capabilities (Existing `core-api`)
From [exams.routes.ts](file:///d:/arush/jahat/server/core-api/src/modules/exams/exams.routes.ts):
- `GET /api/v1/exams` & `GET /api/v1/exams/:id`
- `POST /api/v1/exams/:id/start`
- `POST /api/v1/exams/:id/submit`
- `POST /api/v1/exams/submissions/:id/exits`
- `GET /api/v1/exams/submissions` & `GET /api/v1/exams/submissions/:id`

No new unauthenticated or client-trusted scoring endpoints are introduced.

## 3. Complete Web Exam User Flow

### 3.1 Exams Directory (`/learn/exams`)
- **Search & Course Filter:** Live search by exam title and course selector dropdown for enrolled courses.
- **Exam Card Metadata:** Title, course label, question count, duration (or `بدون محدودیت زمان`), exam type badge (`آزمون` / `نبرد غول`), Jalali date (when scheduled), and latest submission status badge (`قبول` + score, `نیاز به تمرین` + score, `در انتظار تصحیح`, `در حال انجام`, or `شروع نشده`).
- **Action Routing:** `BOSS_BATTLE` routes to `/learn/exam/boss/:examId`; standard exams route to `/learn/exam/:examId`; completed submissions link to `/learn/exam/result/:submissionId`.

### 3.2 Exam Preview (`/learn/exam/:examId` — before attempt starts)
- Displays title, description, fact tiles (`تعداد پرسش‌ها`, `مدت آزمون`, `حد نصاب قبولی`), and concise rules including the 4th-exit zero-score policy.
- If an active in-progress submission exists, resume it automatically (never start a duplicate session).
- Bottom sticky action bar showing duration pill + `شروع آزمون` button.
- Clicking `شروع آزمون` opens an accessible confirmation dialog (`role="dialog"`) before invoking `begin(examId)` and starting the server-authoritative timer.

### 3.3 Active Exam Runner (`/learn/exam/:examId` — active attempt)
- **Focused Question-by-Question Mode:** Displays one question at a time (`پرسش X از Y`) with `قبلی` / `بعدی` controls and a compact question navigator grid showing `پاسخ داده‌شده`, `بدون پاسخ`, and `فعلی`.
- **Keep All Inputs Mounted:** Preserve `FormData` state and active `<Paper />` uploads (`data-paper="busy"`) when switching between questions.
- **Timer & Server Reconciliation:**
  - Expandable countdown pill (`dir="ltr"`, `fa-IR` digits) showing remaining time and warning styling under 2 minutes.
  - On timeout, automatically finalize via `finish(id, true, formData)` respecting server `wait` reconciliation.
- **Exit Guard Parity (Matches Flutter):**
  - On `visibilitychange` (hidden), record exit event with stable `eventId` via `leave(id)` and enqueue failed events in memory/`sessionStorage` (scoped to `submissionId`) to retry automatically on `online` / foreground resume (`syncExamExits`).
  - Display live server-synced exit counter (`خروج X از ۳` — warning banner when ≥ 1, urgent when 3).
  - Warn via `beforeunload` while the attempt is active.
- **Draft Autosave:** Debounced autosave via `draft(id, questionId, value)` with clear Persian save status (`در حال ذخیره…`, `پاسخ ذخیره شد`, `ذخیره نشد — اتصال را بررسی کن`).
- **Accessible Submit Dialog:** Clicking `ثبت نهایی آزمون` opens an in-app confirmation modal listing answered vs unanswered question counts (blocking while a paper upload is still in progress).

### 3.4 Exam Result Report (`/learn/exam/result/:submissionId`)
- Summary card showing:
  - Status badge (`قبول` / `نیاز به تمرین` / `در انتظار تصحیح` / `صفر به دلیل خروج`).
  - Percentage score (`٪`) and raw points.
  - Breakdown counts: `پاسخ درست`, `پاسخ نادرست`, `بدون پاسخ`.
  - Clear distinction between AI draft feedback and finalized instructor grades.
- Action bar: `رفع اشکال این آزمون` (`/learn/remedial/:submissionId`), `بازگشت به نقشه راه` (`/learn/roadmap/:courseId`), and `فهرست آزمون‌ها`.
- Question-by-question review list with LTR isolation (`<bdi>`) for math/options and one-click `افزودن به لایتنر` for wrong answers (preserving existing deduplication).

## 4. Security, Accessibility & Guardrails
- **Zero client-side grading or answer leakage:** Never send `correctAnswer` or grading keys during an active attempt.
- **Idempotency:** `eventId` deduplication on exits, `submissionId` idempotency on submit, and no duplicate active sessions.
- **Exit-penalty honesty:** Clearly show when `exitPenaltyApplied` is true on result screen.
- **RTL/LTR & WCAG AA:** `dir="rtl"` shell, `dir="ltr"` timers and math (`<bdi>`), `48×48 CSS px` minimum tap targets, focus trap & `Escape` dismissal on dialogs, `prefers-reduced-motion` and `[data-motion="reduce"]` respected, and zero bare spinners.
- **No overlap with Boss Arena (`009`):** Leave `boss-arena*.tsx/css` untouched; reuse shared `exam-actions.ts`.

## 5. Acceptance Criteria
- `/learn/exams` supports search, course filter, and displays accurate latest status/score badges from real DB submissions.
- Starting an exam requires explicit confirmation via an accessible dialog and creates exactly one active attempt.
- Active runner navigates question-by-question while preserving drafts and paper uploads across questions.
- Tab exits increment and persist the server-authoritative exit count, retry offline failures on reconnect, and show accurate `خروج X از ۳` warnings.
- Submitting with timeout or manual confirmation redirects cleanly to `/learn/exam/result/:submissionId` with correct/wrong/unanswered breakdown.
- `npx.cmd tsc --noEmit` in `apps/web` passes with exit code `0`.
