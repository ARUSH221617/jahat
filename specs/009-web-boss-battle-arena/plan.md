# Implementation Plan: Web Boss Battle Arena

**Spec:** [spec.md](./spec.md)

## File Ownership (Zero Overlap)
- **Create:** `apps/web/src/app/(student)/learn/boss-arena.tsx` (Server component loading exam/active submission/questions + reusing `begin`, `draft`, `leave`, `finish`)
- **Create:** `apps/web/src/app/(student)/learn/boss-arena-client.tsx` (Client interactive question-by-question Arena wrapper with progress bar, boss HP visual indicator, combo preview, timer, tab-exit tracking matching `timer.tsx`, and form submission via `finish`)
- **Create:** `apps/web/src/app/(student)/learn/boss-arena.css` (Scoped under `.student.arena` and `.boss-arena-*`)
- **Edit:** `apps/web/src/app/(student)/learn/[[...parts]]/page.tsx` (Route `exam/boss/:examId` to `<BossArena id={sub} />` instead of `<Exam id={sub} />`)

## Architecture Notes
- Do NOT touch `exams.tsx`, `timer.tsx`, `exam-actions.ts`, `library.tsx`, or `account.tsx`.
- For visual Boss HP bar & answered progress during the active battle: derive progress from **answered questions vs total questions** (honestly labeled as `پیشرفت نبرد` / remaining boss energy) so we never fabricate server-verified hit/damage or leak correct answers to the browser before submission!
- Support paper upload via existing `<Paper />` component.
- Handle tab exits (`visibilitychange`) identically to `timer.tsx` by calling `leave(submissionId)` and showing warning notice.
