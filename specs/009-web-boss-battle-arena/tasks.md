# Tasks: Web Boss Battle Arena

- [x] T001 Create `apps/web/src/app/(student)/learn/boss-arena.css` with arena-mood RPG framing, segmented boss HP meter, shield/combo pills, Hodhod dock, clean question card, light/dark support, and reduced-motion rules.
- [x] T002 Create `apps/web/src/app/(student)/learn/boss-arena-client.tsx` implementing question-by-question navigation, `draft` autosave, `leave` exit guard, LTR countdown timer, honest boss energy progress meter, and `finish` submission redirect.
- [x] T003 Create `apps/web/src/app/(student)/learn/boss-arena.tsx` server component mirroring `Exam` eligibility/active-attempt queries and rendering preview or `<BossArenaClient />`.
- [x] T004 Update `apps/web/src/app/(student)/learn/[[...parts]]/page.tsx` to render `<BossArena id={sub} />` for `exam/boss/:examId`.
- [x] T005 Run TypeScript check (`npx tsc --noEmit` in `apps/web`) and verify zero errors across touched files.
