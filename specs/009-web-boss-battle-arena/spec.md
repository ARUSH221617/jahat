# Feature Specification: Web Boss Battle Arena

**Feature ID:** `009-web-boss-battle-arena`  
**Parent Spec:** [jahat-web-user-area-spec.md](../008-jahat-web-user-area-spec/jahat-web-user-area-spec.md)  
**Target App:** `apps/web` (`apps/web/src/app/(student)/learn`)  
**Flutter Reference:** `apps/jahat_app/lib/pages/exam/boss_battle_screen.dart`

## 1. Problem & Goal
Currently, `/learn/exam/boss/:examId` in [page.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/%5B%5B...parts%5D%5D/page.tsx) renders the exact same `<Exam id={sub} />` form used for regular exams. In the Flutter app, boss battles use a dedicated `arena` experience with a Boss HP bar, student HP/shield indicator, combo counter, clear timer, and compact Hodhod companion dock while keeping questions legible and calm.

## 2. User Flow
1. Student selects a `BOSS_BATTLE` node from the roadmap or `/learn/exams`.
2. Preview screen displays battle rules, question count, duration, pass score, and a tactile `شروع نبرد` button (using existing `begin` server action).
3. Active Arena renders:
   - Boss header card with boss title, segmented HP bar (`aria-valuenow` / `aria-valuemax`), and remaining time (`dir="ltr"`).
   - Student status strip with visual shield/HP pips, combo pill (`x1`, `x2`, ...), and current question progress (`پرسش X از Y`).
   - Compact Hodhod companion badge (`hodhod-pointing.svg` / calm arena posture).
   - Clean, high-contrast question surface (supporting MCQ, text, and existing `<Paper />` upload) isolated from arena decoration.
   - Next/Previous question navigation plus explicit `ثبت و پایان نبرد` submit button reusing the existing `draft`, `leave`, and `finish` server actions.
4. Submit redirects to `/learn/exam/result/:submissionId`.

## 3. Requirements & Guardrails
- **Server-authoritative grading:** Do NOT compute authoritative exam scores, XP, or pass/fail in the browser. Re-use `begin`, `draft`, `leave`, and `finish` from `exam-actions.ts`.
- **Visual Arena mood:** Scope styles strictly under `.student.arena .boss-arena`. Use violet/crimson atmospheric energy for the header/frame while keeping the question card calm and WCAG AA readable.
- **No bare spinners:** Buttons show bounded inline loading states; submissions show Persian status text.
- **Accessibility & RTL:** `dir="rtl"` container, `dir="ltr"` for timers and numeric progress/math (`<bdi>`), minimum `48×48 CSS px` interactive targets, `prefers-reduced-motion` and `[data-motion="reduce"]` respected.
- **Zero-regression:** Normal `/learn/exam/:examId` exams remain unchanged.
