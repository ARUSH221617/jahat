# Tasks: Remove Mascot & Gamification Pages from Web Portal

- [x] T001 Delete `apps/web/src/app/(student)/learn/pet-stage.tsx`.
- [x] T002 Remove `Game` import and `gamification*` route cases from `apps/web/src/app/(student)/learn/[[...parts]]/page.tsx`.
- [x] T003 Remove `gamification` (`جهت‌یار`) and `gamification/leaderboard` (`لیگ‌ها`) from `apps/web/src/app/(student)/learn/shell.tsx` and update `.student-primary` grid to `repeat(4, minmax(0, 1fr))` in `apps/web/src/app/(student)/learn/student.css`.
- [x] T004 Convert `Hud()` pills in `apps/web/src/app/(student)/learn/library.tsx` to non-navigating static display items (removing all links to `/learn/gamification*`) and remove link hover affordance in `world.css` if present.
- [x] T005 Remove `Game`, `PetStage`, and unused pet/leaderboard imports from `apps/web/src/app/(student)/learn/account.tsx` and unused pet/league rules from `apps/web/src/app/(student)/learn/account.css`.
- [x] T006 Remove unused `care` server action from `apps/web/src/app/(student)/learn/actions.ts`.
- [x] T007 Verify zero remaining `/learn/gamification` links in `apps/web/src` and run `npx.cmd tsc --noEmit` in `apps/web`.
