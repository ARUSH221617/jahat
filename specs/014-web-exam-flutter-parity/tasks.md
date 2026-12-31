# Tasks: Full Flutter-Parity Exams in Web Portal

- [x] T001 Update `leave` in `apps/web/src/app/(student)/learn/exam-actions.ts` to accept optional `eventId` for idempotent retry while remaining backward-compatible with `boss-arena-client.tsx`.
- [x] T002 Create `apps/web/src/app/(student)/learn/exams-list-client.tsx` with title search, course filter, Jalali date display, and per-exam status/score badges.
- [x] T003 Create `apps/web/src/app/(student)/learn/exam-preview-confirm.tsx` with sticky bottom start bar and accessible confirmation dialog before invoking `begin`.
- [x] T004 Upgrade `apps/web/src/app/(student)/learn/exams.tsx` to supply course/status data to `<ExamsListClient />`, render `<ExamPreviewConfirm />`, and pass initial `exitCount` into `<Timer />`.
- [x] T005 Upgrade `apps/web/src/app/(student)/learn/timer.tsx` with question-by-question navigation palette (keeping all inputs mounted), expandable timer pill, offline-resilient exit sync (`syncExamExits`), live `خروج X از ۳` counter, and accessible submit confirmation dialog.
- [x] T006 Add correct / wrong / unanswered breakdown and `exitPenaltyApplied` banner to `Results` in `apps/web/src/app/(student)/learn/study.tsx`.
- [x] T007 Update `apps/web/src/app/(student)/learn/exam.css` for all new exam list, preview, runner, dialog, and result styles (light/dark, RTL/LTR, 48px targets, reduced motion).
- [ ] T008 Verify `npx.cmd tsc --noEmit` in `apps/web` passes with exit code `0` (all exam files pass with 0 errors; unrelated chat files currently have 4 TS errors: `chat.tsx`, `composer.tsx`, `api/learn/chat/rooms/route.ts`).
