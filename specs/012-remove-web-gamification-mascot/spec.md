# Feature Specification: Remove Mascot & Gamification Pages from Web Portal

**Feature ID:** `012-remove-web-gamification-mascot`  
**Status:** Ready for implementation  
**Target App:** `apps/web` (`apps/web/src/app/(student)/learn`)  
**Supersedes:** [010-web-gamification-pet-flow](../010-web-gamification-pet-flow/spec.md) (deferred from production web portal)

## 1. Decision & Goal
For the current production release of the Jahat web portal, remove the dedicated mascot/pet sanctuary page and the `/learn/gamification*` routes so students only see active, streamlined learning destinations on the web.

The Flutter app (`apps/jahat_app`) and all `server/core-api` gamification/pet APIs remain untouched so native clients and shared backend progress/stats stay fully functional.

## 2. Scope

### In Scope (Remove / Decommission on Web)
1. **Routes returning `404` (`notFound()`):**
   - `/learn/gamification`
   - `/learn/gamification/pet`
   - `/learn/gamification/leaderboard`
2. **UI & Navigation:**
   - Remove `جهت‌یار` (`gamification`) from primary navigation in [shell.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/shell.tsx).
   - Remove `لیگ‌ها` (`gamification/leaderboard`) from secondary `ابزارهای یادگیری` menu in [shell.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/shell.tsx).
   - Update mobile bottom nav grid from 5 columns to 4 columns in [student.css](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/student.css) (`نقشه راه`, `خانه`, `گفتگو`, `پروفایل`).
   - Convert Home/Profile HUD pills in [library.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/library.tsx) from links pointing to `/learn/gamification*` into non-navigating static display pills (no dead links).
3. **Dead Code Cleanup:**
   - Delete `apps/web/src/app/(student)/learn/pet-stage.tsx`.
   - Remove `Game` export from `apps/web/src/app/(student)/learn/account.tsx`.
   - Remove `care` server action from `apps/web/src/app/(student)/learn/actions.ts`.
   - Remove unused pet/leaderboard/gamification styles from `apps/web/src/app/(student)/learn/account.css`.

### Out of Scope (Preserve)
- `server/core-api` endpoints (`gamification/profile`, `gamification/pet`, `gamification/pet/interact`, `gamification/leaderboard`).
- `apps/jahat_app` (Flutter app mascot, sanctuary, and leaderboard remain unchanged).
- Database schema (`PetState`, `LearningClaim`, etc.) — no destructive migration.
- `data.ts` `game()` helper (still used to display XP/Level, Gems, and Streak in the Home/Profile HUD).
- `rewards.tsx` daily/weekly quests card on Home (unless separately requested to hide).
- Existing Hodhod static brand visuals inside Home/Roadmap/Boss Arena.

## 3. Acceptance Criteria
- Navigating to `/learn/gamification`, `/learn/gamification/pet`, or `/learn/gamification/leaderboard` returns HTTP `404`.
- Primary navigation shows 4 balanced items (`نقشه راه`, `خانه`, `گفتگو`, `پروفایل`) on both desktop rail and mobile bottom bar with no empty grid slot or overflow.
- Secondary `ابزارهای یادگیری` menu no longer lists `لیگ‌ها`.
- Zero internal `<Link href="/learn/gamification...">` references remain anywhere in `apps/web/src`.
- `npx.cmd tsc --noEmit` in `apps/web` passes with exit code `0`.
- Home HUD still displays real server-derived Level/XP, Gems, and Streak without broken links.
