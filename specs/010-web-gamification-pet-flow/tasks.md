# Tasks: Web Gamification & Pet Sanctuary Flow

- [x] T001 Create `apps/web/src/app/(student)/learn/pet-stage.tsx` client component with interactive Hodhod care actions (`FEED`, `PLAY`, `SLEEP`, `RENAME`) invoking the existing `care` server action with natural Persian reaction messages, visual pulse/guard feedback on tap, and link to `/chat`.
- [x] T002 Update `apps/web/src/app/(student)/learn/account.tsx`:
  - Upgrade `page === "pet"` to render `<PetStage />` with mini progress bars for energy/happiness/hunger/bond.
  - Upgrade `page === "leaderboard"` to accept optional `period?: string` (validated against `all_time | weekly | monthly`, defaulting to `all_time`) and render accessible link-based period tabs (`?period=all_time`, `?period=weekly`, `?period=monthly`).
- [x] T003 Update `apps/web/src/app/(student)/learn/account.css` for `.learn-pet-stage`, `.learn-pet-bubble`, `.learn-stat-meter`, and `.learn-period-tabs` (light/dark + reduced motion + 48px targets).
- [x] T004 Run TypeScript check (`npx tsc --noEmit` in `apps/web`) and verify zero errors.
