# Tasks: Web Home HUD & Roadmap Flow Alignment

- [x] T001 Create `apps/web/src/app/(student)/learn/roadmap-view.tsx` client component with:
  - Toggle between `نقشه مسیر` (visual alternating stepping-stone path grouped by chapters) and `فهرست گام‌ها` (accessible list).
  - Contextual node sheet/panel (side panel on desktop, bottom modal sheet on mobile) showing node details, unlock hints, earned stars, XP reward, and action link.
  - Escape-key dismissal and auto-focus to the active step button.
- [x] T002 Update `apps/web/src/app/(student)/learn/library.tsx`:
  - Update `Hud()` so XP/Level, Gems, and Streak are 3 distinct `<Link>` pills inside `<nav className="learning-hud">`.
  - Add `رفع اشکال` (`/learn/remedial`) tile to the Home `.learning-tools` grid.
  - Render `<RoadmapView />` inside `Road()` with precomputed serializable node props (`href`, `lockHint`, `activityLabel`, `statusLabel`, `isBoss`, `isActive`).
- [x] T003 Update `apps/web/src/app/(student)/learn/world.css` for individual HUD pills, visual stepping-stone path, boss hex/violet state, view toggle, and responsive node sheet (light/dark + reduced motion + 48px targets).
- [x] T004 Run TypeScript check (`npx tsc --noEmit` in `apps/web`) and verify zero errors.
