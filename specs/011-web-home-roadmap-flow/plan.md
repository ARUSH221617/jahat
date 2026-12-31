# Implementation Plan: Web Home HUD & Roadmap Flow Alignment

**Spec:** [spec.md](./spec.md)

## File Ownership (Zero Overlap)
- **Create:** `apps/web/src/app/(student)/learn/roadmap-view.tsx` (Client component rendering the visual stepping-stone path + list-view toggle + contextual node sheet/panel with Escape-key dismissal and focus management)
- **Edit:** `apps/web/src/app/(student)/learn/library.tsx`:
  - Split `Hud()` into 3 individual `<Link>` pills (XP → `/learn/gamification`, Gems → `/learn/gamification/leaderboard`, Streak → `/learn/gamification/pet`)
  - Add `رفع اشکال` (`/learn/remedial`) to Home `.learning-tools` grid
  - Prepare serializable node data inside `Road()` and delegate rendering to `<RoadmapView />`
- **Edit:** `apps/web/src/app/(student)/learn/world.css` (Add styles for individual HUD pills, 4-column balanced tools grid, stepping-stone S-curve path, boss crown/violet marker, view toggle, and contextual node sheet/drawer)

## Architecture Notes
- Do NOT edit `[[...parts]]/page.tsx`, `account.tsx`, `account.css`, `boss-arena.*`, or `exams.tsx`.
- In `Hud()`, replace the outer `<Link className="learning-hud">` with `<nav className="learning-hud" aria-label="وضعیت پیشرفت">` containing the 3 individual `<Link className="learning-hud-item">` items so nested links are never created.
- In `RoadmapView`, preserve semantic `<ol>`/`<li>` markup, keyboard navigation, and `aria-current="step"` on the active node.
