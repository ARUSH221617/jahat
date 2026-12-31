# Implementation Plan: Remove Mascot & Gamification Pages from Web Portal

**Spec:** [spec.md](./spec.md)

## File Changes
| Action | File | Change Summary |
| :--- | :--- | :--- |
| **Delete** | `apps/web/src/app/(student)/learn/pet-stage.tsx` | Remove interactive mascot/pet sanctuary client component. |
| **Edit** | `apps/web/src/app/(student)/learn/[[...parts]]/page.tsx` | Remove `Game` import and switch cases for `gamification`, `gamification/pet`, `gamification/leaderboard`. |
| **Edit** | `apps/web/src/app/(student)/learn/shell.tsx` | Remove `gamification` from `main`, remove `gamification/leaderboard` from `more`, remove `"gamification"` from `mood` check, and clean up unused icon imports (`Feather`, `Trophy`). |
| **Edit** | `apps/web/src/app/(student)/learn/student.css` | Update `.student .student-primary` mobile grid from `repeat(5, minmax(0, 1fr))` to `repeat(4, minmax(0, 1fr))`. |
| **Edit** | `apps/web/src/app/(student)/learn/library.tsx` | Change `Hud()` items from `<Link href="/learn/gamification...">` to static `<div className="learning-hud-item">` pills and replace the fallback retry link with `null` or plain status text. |
| **Edit** | `apps/web/src/app/(student)/learn/account.tsx` | Remove `Game`, `PetStage` import, `care` import, and unused icon/helper imports (`BatteryCharging`, `Heart`, `Utensils`, `HandHeart`, `Trophy`, `Star`, `Rewards`, `aura`, `core`, `game`, `number`). |
| **Edit** | `apps/web/src/app/(student)/learn/account.css` | Remove unused `.learn-pet-*`, `.learn-stat-meter`, `.learn-level-meter`, `.learn-earned-badges`, `.learn-league`, and `.learn-period-tabs` rules. Keep `.account-tools` / hero / HUD spacing intact. |
| **Edit** | `apps/web/src/app/(student)/learn/actions.ts` | Remove unused `care` server action and check if `core` import is still used (`complete()` still uses `core`). |
| **Edit** | `apps/web/src/app/(student)/learn/world.css` | Optional minor polish: ensure static `.learning-hud-item` pills do not show pointer cursor/hover lift if they are no longer clickable links. |

## Verification Plan
1. Search `apps/web/src` for any remaining `/learn/gamification` or `/pet` or `PetStage` or `care` references.
2. Run `npx.cmd tsc --noEmit` in `apps/web`.
3. Confirm no `server/core-api` or `apps/jahat_app` files were modified.
