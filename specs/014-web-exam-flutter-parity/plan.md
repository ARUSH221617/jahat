# Implementation Plan: Full Flutter-Parity Exams in Web Portal

**Spec:** [spec.md](./spec.md)

## File Ownership & Changes
- **Create:** `apps/web/src/app/(student)/learn/exams-list-client.tsx` (Search input, course filter dropdown, filtered exam cards with latest submission badges & Jalali date)
- **Create:** `apps/web/src/app/(student)/learn/exam-preview-confirm.tsx` (Sticky bottom preview action bar + accessible start-confirmation modal calling `begin(examId)` with inline pending text)
- **Edit:** `apps/web/src/app/(student)/learn/exam-actions.ts`:
  - Update `leave(id, eventId?: string)` to accept a caller-generated `eventId` (default `crypto.randomUUID()`) for safe offline retry deduplication and return `{ exitCount?: number; zeroed?: boolean }`.
  - Keep `begin`, `draft`, and `finish` server-authoritative and backward-compatible with `boss-arena-client.tsx`.
- **Edit:** `apps/web/src/app/(student)/learn/exams.tsx`:
  - Load latest submission per exam + course titles for `/learn/exams` and render `<ExamsListClient />`.
  - Upgrade preview screen to render `<ExamPreviewConfirm />`.
  - Load active attempt's current `exitCount` (if exposed on `examSubmission`) and pass it to `<Timer />`.
- **Edit:** `apps/web/src/app/(student)/learn/timer.tsx`:
  - Question-by-question navigation (`پرسش X از Y`, `قبلی`/`بعدی`, navigator palette showing answered/unanswered/current) while keeping all question nodes mounted (`hidden`).
  - Expandable countdown pill with urgent `< 2m` visual state.
  - Persistent exit-event retry queue (`sessionStorage` scoped by `submissionId`) with `online` / `visibilitychange` sync (`syncExamExits`) and live `خروج X از ۳` badge.
  - In-app accessible submit confirmation dialog (`role="dialog"`) replacing native `window.confirm()`, displaying answered/unanswered counts and blocking while paper upload is busy.
- **Edit:** `apps/web/src/app/(student)/learn/study.tsx` (`Results` breakdown header):
  - Compute and render `پاسخ درست`, `پاسخ نادرست`, `بدون پاسخ`, and explicit `exitPenaltyApplied` badge when viewing a finalized submission (`/learn/exam/result/:submissionId`).
- **Edit:** `apps/web/src/app/(student)/learn/exam.css`:
  - Styles for exam list filters/badges, sticky preview bar, confirmation dialogs, question navigator palette, expandable timer pill, exit warning counter, and result breakdown pills (light/dark + reduced motion + 48px targets).

## Compatibility Check
- Ensure `exam-actions.ts` remains 100% compatible with `boss-arena-client.tsx` (`leave(id)` still works with 1 argument!).
- Zero changes to `server/core-api` or `apps/jahat_app`.
